"use client";
// Records one spoken answer. The microphone opens during the 3-second ready beat (prepare), so recording starts the
// moment the beat ends, and closes as soon as the answer stops: it's never open while the coach talks.
// Recorded at a fixed low bitrate (speech needs little), so 90 seconds is about 0.4 MB. It also listens for any
// sound at all: an answer with none is never sent (no paid call), and the level drives the coach's glow.
import { useCallback, useEffect, useRef } from "react";
import { micProblem } from "@/components/record/mic-permission";
import { holdSounds } from "@/components/ui-sounds";

const FORMATS = [
  { mime: "audio/webm;codecs=opus", type: "audio/webm" },
  { mime: "audio/webm", type: "audio/webm" },
  { mime: "audio/mp4", type: "audio/mp4" }, // Safari
];
const BITRATE = 32_000;
const HEARD_LEVEL = 0.06; // loudness (0 to 1) that counts as "something was said"
const HEARD_FRAMES = 8; // ...for this many frames, so one click or bump doesn't count

export type Recorded = { blob: Blob; ms: number; heard: boolean };

export function useAnswerRecorder(onLevel: (level: number) => void) {
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const audio = useRef<{ ctx: AudioContext; frame: number } | null>(null);
  const heardFrames = useRef(0);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const levelRef = useRef(onLevel);
  useEffect(() => { levelRef.current = onLevel; }, [onLevel]);

  const close = useCallback(() => {
    if (audio.current) { cancelAnimationFrame(audio.current.frame); void audio.current.ctx.close().catch(() => {}); audio.current = null; }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    recorder.current = null;
    holdSounds(false);
    levelRef.current(0);
  }, []);

  // Opens the microphone. Returns an error message to show, or null when ready.
  const prepare = useCallback(async (): Promise<string | null> => {
    if (stream.current) return null;
    const format = typeof MediaRecorder === "undefined" ? undefined : FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime));
    if (!navigator.mediaDevices || !format) return "This browser can't record audio. Try the latest Chrome, Safari, Edge or Firefox.";
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      return micProblem(err);
    }
    stream.current = s;
    try {
      recorder.current = new MediaRecorder(s, { mimeType: format.mime, audioBitsPerSecond: BITRATE });
    } catch {
      close();
      return "This browser can't record audio. Try the latest Chrome, Safari, Edge or Firefox.";
    }
    (recorder.current as MediaRecorder & { plainType?: string }).plainType = format.type;
    // loudness, for the glow and the "did we hear anything" check
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        if (recorder.current?.state === "recording" && peak > HEARD_LEVEL) heardFrames.current++;
        levelRef.current(Math.min(1, peak * 2.5));
        if (audio.current) audio.current.frame = requestAnimationFrame(tick);
      };
      audio.current = { ctx, frame: requestAnimationFrame(tick) };
    } catch {
      heardFrames.current = HEARD_FRAMES; // no way to listen: don't block sending
    }
    return null;
  }, [close]);

  const start = useCallback(() => {
    const r = recorder.current;
    if (!r || r.state !== "inactive") return false;
    heardFrames.current = audio.current ? 0 : HEARD_FRAMES;
    chunks.current = [];
    r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
    holdSounds(true); // the app's own sounds would end up in the recording
    r.start(1000);
    startedAt.current = performance.now();
    return true;
  }, []);

  const stop = useCallback(() => new Promise<Recorded | null>((resolve) => {
    const r = recorder.current as (MediaRecorder & { plainType?: string }) | null;
    if (!r || r.state === "inactive") { close(); return resolve(null); }
    r.onstop = () => {
      const ms = Math.round(performance.now() - startedAt.current);
      const heard = heardFrames.current >= HEARD_FRAMES;
      const type = r.plainType ?? "audio/webm";
      close();
      resolve({ blob: new Blob(chunks.current, { type }), ms, heard });
    };
    r.stop();
  }), [close]);

  // leaving the page (or the session) never leaves the microphone on
  useEffect(() => () => { if (recorder.current?.state === "recording") recorder.current.stop(); close(); }, [close]);

  return { prepare, start, stop, cancel: close };
}
