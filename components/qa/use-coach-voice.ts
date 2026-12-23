"use client";
// The coach's voice: the browser's own speech (speechSynthesis), using only voices that run on the device
// (localService). Online voices, such as Chrome's "Google" ones, send the text to another company, so they're never
// used; with no on-device English voice the coach's words show as text only. Muting is a setting (qa_voice).
// speak() resolves when the speaking ends (or is stopped), so the session never opens the microphone while it talks.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { setSetting, useSetting } from "@/components/settings/use-setting";

function pickVoice(): SpeechSynthesisVoice | null {
  const local = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith("en"));
  // a US or UK voice first, then any English; voices marked default by the system win a tie
  const rank = (v: SpeechSynthesisVoice) => (/^en[-_](us|gb)/i.test(v.lang) ? 0 : 1) * 2 + (v.default ? 0 : 1);
  return local.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;

function subscribeVoices(listener: () => void) {
  if (!supported()) return () => {};
  speechSynthesis.addEventListener("voiceschanged", listener);
  return () => speechSynthesis.removeEventListener("voiceschanged", listener);
}

export function useCoachVoice() {
  const voiceName = useSyncExternalStore(subscribeVoices, () => (supported() ? pickVoice()?.name ?? null : null), () => null);
  const on = useSetting("qa_voice") !== "off";
  const [speaking, setSpeaking] = useState(false);
  const finish = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    if (supported()) speechSynthesis.cancel();
    finish.current?.();
  }, []);

  const speak = useCallback((text: string) => new Promise<void>((resolve) => {
    if (!supported() || !on || !text) return resolve();
    const voice = pickVoice();
    if (!voice) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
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
  }), [on]);

  // iPhone Safari only lets a page speak after a press: say nothing once, from the press that starts the round
  const unlock = useCallback(() => {
    if (!supported() || !on) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    speechSynthesis.speak(u);
  }, [on]);

  // stop talking when the page goes away
  useEffect(() => () => { if (supported()) speechSynthesis.cancel(); }, []);

  return {
    available: Boolean(voiceName), // an on-device English voice exists
    on,
    setOn: (value: boolean) => { if (!value) stop(); setSetting("qa_voice", value ? "on" : "off"); },
    speaking,
    speak,
    stop,
    unlock,
  };
}
