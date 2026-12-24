"use client";
// The coach's voice. Two kinds (lib/qa/voices.ts):
// - Natural voices: MP3 clips from /api/qa/voice (AssemblyAI text-to-speech), played through one <audio> element.
//   Clips are fetched whole and kept for the visit (and by the browser for a day), so the next question can be
//   loaded while you read the feedback and plays at once. If a clip can't be had (limit reached, not set up, offline),
//   the coach says the same words with the device's voice instead, and stays on it for the rest of the visit.
// - Device voices: the browser's own speech (speechSynthesis), only voices that run on the device (localService).
//   Online ones, such as Chrome's "Google" voices, send the text to another company, so they're never used.
// speak() resolves when the speaking ends (or is stopped), so the session never opens the microphone while it talks.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { setSetting, useSetting } from "@/components/settings/use-setting";
import { DEFAULT_VOICE, DEVICE_VOICE, isNaturalVoice, NATURAL_VOICES, SAMPLE_TEXT } from "@/lib/qa/voices";

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;
const localEnglish = () => (supported() ? speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith("en")) : []);

function deviceVoice(choice: string): SpeechSynthesisVoice | null {
  const local = localEnglish();
  if (choice.startsWith("device:")) {
    const named = local.find((v) => v.name === choice.slice(7));
    if (named) return named;
  }
  // a US or UK voice first, then any English; voices marked default by the system win a tie
  const rank = (v: SpeechSynthesisVoice) => (/^en[-_](us|gb)/i.test(v.lang) ? 0 : 1) * 2 + (v.default ? 0 : 1);
  return [...local].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

function subscribeVoices(listener: () => void) {
  if (!supported()) return () => {};
  speechSynthesis.addEventListener("voiceschanged", listener);
  return () => speechSynthesis.removeEventListener("voiceschanged", listener);
}
// the names of the on-device English voices, as one string so the store's value is stable between renders
const deviceNames = () => localEnglish().map((v) => `${v.name}\t${v.lang}`).join("\n");

// a tiny silent WAV, played from the first press so iPhone lets the <audio> element play later without one
function silentWav(): string {
  const samples = 800, buffer = new ArrayBuffer(44 + samples), v = new DataView(buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + samples, true); text(8, "WAVE"); text(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, "data"); v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

// a short stable tag for the words, so a clip whose words changed (the coach was asked again) isn't the cached one
function tag(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

// One <audio> element for the page, made on first use (iPhone lets an element play only after it has played once
// from a press, so the same one is reused for every clip)
let shared: HTMLAudioElement | null = null;
const element = () => (shared ??= new Audio());
function playOn(objectUrl: string, onEnd: () => void) {
  const el = element();
  el.onended = onEnd; el.onerror = onEnd; el.onpause = onEnd;
  el.src = objectUrl;
  el.play().catch(onEnd);
}
function clearHandlers() {
  if (shared) shared.onended = shared.onerror = shared.onpause = null;
}
function playSilence() {
  const el = element();
  const silence = silentWav();
  el.src = silence;
  void el.play().catch(() => {}).finally(() => URL.revokeObjectURL(silence));
}

export type Clip = { text: string; src?: string }; // src: /api/qa/voice?what=... without the voice (added here)

export function useCoachVoice() {
  const names = useSyncExternalStore(subscribeVoices, deviceNames, () => "");
  const devices = names ? names.split("\n").map((l) => { const [name, lang] = l.split("\t"); return { name, lang }; }) : [];
  const on = useSetting("qa_voice") !== "off";
  const saved = useSetting("qa_voice_id");
  const choice = saved ?? DEFAULT_VOICE;
  const [naturalDown, setNaturalDown] = useState<string | null>(null); // why natural voices stopped for this visit
  const natural = isNaturalVoice(choice) && !naturalDown;
  const [speaking, setSpeaking] = useState(false);
  const clips = useRef(new Map<string, Promise<string | null>>()); // url -> object URL of the clip (null: couldn't get it)
  const finish = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    if (supported()) speechSynthesis.cancel();
    shared?.pause();
    finish.current?.();
  }, []);

  const urlFor = useCallback((src: string, text: string, voiceId = choice) => `${src}&v=${encodeURIComponent(voiceId)}&k=${tag(text)}`, [choice]);

  // fetch a clip once; failures say why, so the coach can move to the device voice for the rest of the visit
  const load = useCallback((url: string) => {
    let p = clips.current.get(url);
    if (!p) {
      p = fetch(url).then(async (r) => {
        if (r.ok) return URL.createObjectURL(await r.blob());
        if (r.status === 429 || r.status === 503) {
          const body = await r.json().catch(() => ({})) as { error?: string };
          setNaturalDown(body.error ?? "Natural voices aren't available right now, so the coach is using your device's voice.");
        }
        return null;
      }).catch(() => null);
      clips.current.set(url, p);
      void p.then((u) => { if (!u) clips.current.delete(url); }); // a failure can be tried again later
    }
    return p;
  }, []);

  const sayOnDevice = useCallback((text: string, voiceChoice: string, resolve: () => void) => {
    const v = supported() ? deviceVoice(voiceChoice) : null;
    if (!v) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = v.lang;
    u.rate = 1.02;
    let done = false;
    const end = () => { if (done) return; done = true; finish.current = null; setSpeaking(false); clearTimeout(guard); resolve(); };
    // some browsers never fire "end" (or stop part-way): give up after a generous time for the length
    const guard = setTimeout(end, 4000 + text.split(" ").length * 600);
    u.onend = end;
    u.onerror = end;
    finish.current = end;
    setSpeaking(true);
    speechSynthesis.speak(u);
  }, []);

  const playClip = useCallback((objectUrl: string, resolve: () => void) => {
    let done = false;
    const end = () => {
      if (done) return;
      done = true; finish.current = null; setSpeaking(false);
      clearHandlers();
      resolve();
    };
    finish.current = end;
    setSpeaking(true);
    playOn(objectUrl, end);
  }, []);

  // say something; with a natural voice and a clip address, the clip, otherwise the device's voice
  const speak = useCallback((clip: Clip, voiceChoice = choice, force = false) => new Promise<void>((resolve) => {
    if ((!on && !force) || !clip.text) return resolve();
    stop();
    if (isNaturalVoice(voiceChoice) && !naturalDown && clip.src) {
      const url = urlFor(clip.src, clip.text, voiceChoice);
      let cancelled = false;
      finish.current = () => { cancelled = true; finish.current = null; setSpeaking(false); resolve(); };
      setSpeaking(true); // the coach looks like it's about to talk while the clip arrives
      void load(url).then((objectUrl) => {
        if (cancelled) return;
        if (objectUrl) playClip(objectUrl, resolve);
        else sayOnDevice(clip.text, DEVICE_VOICE, resolve);
      });
      return;
    }
    sayOnDevice(clip.text, voiceChoice, resolve);
  }), [on, choice, naturalDown, stop, urlFor, load, playClip, sayOnDevice]);

  // start loading a clip that will be needed soon (the next question), so it plays without a wait
  const prefetch = useCallback((clip: Clip) => {
    if (on && natural && clip.src) void load(urlFor(clip.src, clip.text));
  }, [on, natural, load, urlFor]);

  // iPhone Safari only plays sound after a press: from the press that starts the round, play silence once
  const unlock = useCallback((force = false) => {
    if (!on && !force) return;
    if (supported()) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); }
    playSilence();
  }, [on]);

  // stop talking and free the clips when the page goes away
  useEffect(() => {
    const kept = clips.current;
    return () => {
      if (supported()) speechSynthesis.cancel();
      shared?.pause();
      for (const p of kept.values()) void p.then((u) => { if (u) URL.revokeObjectURL(u); });
    };
  }, []);

  return {
    on,
    setOn: (value: boolean) => { if (!value) stop(); setSetting("qa_voice", value ? "on" : "off"); },
    choice,
    choose: (id: string) => { stop(); setNaturalDown(null); setSetting("qa_voice_id", id); },
    natural,                    // a natural voice is in use right now
    notice: naturalDown,        // why natural voices stopped for this visit, if they did
    devices,                    // the on-device English voices
    available: natural || devices.length > 0, // the coach can talk at all
    speaking,
    speak,
    prefetch,
    stop,
    unlock,
    // a voice preview, from the voice panel (a press, so it may play straight away)
    preview: (id: string) => {
      unlock(true);
      return speak({ text: SAMPLE_TEXT, src: "/api/qa/voice?what=sample" }, id, true);
    },
    voices: NATURAL_VOICES,
  };
}
export type CoachVoice = ReturnType<typeof useCoachVoice>;
