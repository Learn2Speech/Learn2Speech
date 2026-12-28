"use client";
// The results page player: loads a short-lived signed link for this recording (app/api/recordings/[id]/audio),
// plays from any word, and reports which word is being said so the transcript can light it up.
//
// Care points:
// - Links expire after 15 minutes. While paused, an old link is swapped for a new one in the background; if it
//   fails while playing, a new link is fetched once and playback carries on from the same spot.
// - Browser-made WebM files often say their length is "Infinity", which breaks seeking. Jumping to the far end
//   once makes the browser work out the real length, then it jumps back.
// - Some seeks still snap to the start on files like that; when a seek lands far from where it was asked to,
//   seekNote says so instead of silently playing the wrong part.
// - The current word is checked every animation frame while playing (timeupdate only fires about 4 times a
//   second, too slow for fast speech), but onWord only runs when the word changes.
// - playFrom can stop by itself (untilSeconds) to play just one word ("Hear it" on unclear words) or one of the
//   10-second moments. Any other press (Play, the slider, another word) clears that stop. A moment also passes its
//   span, so the transcript and timeline can light it up while it plays; if the seek for it lands in the wrong
//   place it is stopped, never played under the wrong label.
// - A press that lands while the file's length is still being worked out is carried out once it is known.
import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptWord } from "@/lib/transcription/types";
import { wordAt } from "@/lib/transcript-tools";

export type AudioStatus = "off" | "loading" | "ready" | "unsupported" | "missing" | "error";
const REFRESH_AFTER_MS = 12 * 60_000; // the link lasts 15 minutes

// a stretch of the recording being played: which one, its word positions and its times
export type PlayingSpan = { id: string; first: number; last: number; startMs: number; endMs: number };

export function useRecordingAudio(recordingId: string | undefined, words: TranscriptWord[], fallbackSeconds: number, onWord: (index: number) => void) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState<AudioStatus>(recordingId ? "loading" : "off");
  const [formatLabel, setFormatLabel] = useState("");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(fallbackSeconds);
  const [seekNote, setSeekNote] = useState(false);
  const fetchedAt = useRef(0);
  const retried = useRef(false);
  const onWordRef = useRef(onWord);
  const lastWord = useRef(-2);
  const lastGood = useRef(0); // the last position seen while the link worked (a failing source resets to 0)
  const isPlaying = useRef(false); // read by the error handler, which may run after the element paused itself
  const stopAt = useRef<number | null>(null); // seconds: pause here (playing one word), checked every frame
  const asked = useRef<number | null>(null); // seconds: the last place a press asked to play from
  const fixingLength = useRef(false);
  const [span, setSpan] = useState<PlayingSpan | null>(null);
  const spanRef = useRef<PlayingSpan | null>(null);
  const showSpan = useCallback((next: PlayingSpan | null) => { spanRef.current = next; setSpan(next); }, []);
  useEffect(() => { onWordRef.current = onWord; });

  const report = useCallback((seconds: number) => {
    if (seconds > 0) lastGood.current = seconds;
    const i = wordAt(words, seconds * 1000);
    if (i !== lastWord.current) { lastWord.current = i; onWordRef.current(i); }
    setTime((t) => (Math.floor(t) === Math.floor(seconds) ? t : seconds));
  }, [words]);

  // Gets a fresh link. keepAt / resume: carry on from the same spot after a link expired.
  const load = useCallback(async (keepAt = 0, resume = false) => {
    const audio = audioRef.current;
    if (!recordingId || !audio) return;
    try {
      const res = await fetch(`/api/recordings/${recordingId}/audio`, { cache: "no-store" });
      if (res.status === 404) return setStatus("missing");
      if (!res.ok) return setStatus("error");
      const { url, mime, label } = (await res.json()) as { url: string; mime: string; label: string };
      if (!mime || !audio.canPlayType(mime)) { setFormatLabel(label); return setStatus("unsupported"); }
      fetchedAt.current = Date.now();
      audio.src = url;
      if (keepAt > 0 || resume) {
        audio.addEventListener("loadedmetadata", () => {
          if (keepAt > 0) audio.currentTime = keepAt;
          if (resume) audio.play().catch(() => { /* the browser wants a new press: the Play button is there */ });
        }, { once: true });
      }
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [recordingId]);

  // the first link, right after the page appears (from a callback: the states only change once the reply is in)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void load(); });
    return () => { cancelled = true; };
  }, [load]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !recordingId) return;
    let frame = 0;
    fixingLength.current = false;
    const reachedStop = () => {
      if (stopAt.current === null || fixingLength.current || audio.currentTime < stopAt.current) return false;
      stopAt.current = null;
      audio.pause();
      return true;
    };
    const tick = () => {
      if (reachedStop()) return;
      report(audio.currentTime); frame = requestAnimationFrame(tick);
    };
    const onPlay = () => { isPlaying.current = true; setPlaying(true); cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };
    const onStop = () => { isPlaying.current = false; setPlaying(false); showSpan(null); cancelAnimationFrame(frame); report(audio.currentTime); };
    const onLength = () => {
      if (audio.duration === Infinity && !fixingLength.current) {
        fixingLength.current = true;
        audio.currentTime = 1e101; // makes the browser read to the end and learn the real length
        return;
      }
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        // back to the start, or to where a press asked for while we were busy
        if (fixingLength.current) { fixingLength.current = false; audio.currentTime = !audio.paused && asked.current !== null ? asked.current : 0; }
      }
    };
    const onSeeked = () => { if (!fixingLength.current) report(audio.currentTime); };
    // animation frames pause in background tabs; timeupdate (about 4 a second) keeps the highlight going there,
    // and stops a single word or moment on time
    const onTime = () => { if (!fixingLength.current && !reachedStop()) report(audio.currentTime); };
    const onReady = () => { retried.current = false; };
    const onError = () => {
      if (!audio.getAttribute("src")) return;
      // most likely an expired link: one fresh try from the same spot, then give up with a message
      if (retried.current) return setStatus("error");
      retried.current = true;
      void load(Math.max(audio.currentTime, lastGood.current), isPlaying.current);
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onStop);
    audio.addEventListener("ended", onStop);
    audio.addEventListener("loadedmetadata", onLength);
    audio.addEventListener("durationchange", onLength);
    audio.addEventListener("seeked", onSeeked);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("canplay", onReady);
    audio.addEventListener("error", onError);
    // swap an old link for a new one while nothing is playing, so pressing play later just works
    const refresh = setInterval(() => {
      if (audio.paused && fetchedAt.current && Date.now() - fetchedAt.current > REFRESH_AFTER_MS) void load(audio.currentTime, false);
    }, 60_000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(refresh);
      audio.pause();
      for (const [name, fn] of [["play", onPlay], ["pause", onStop], ["ended", onStop],
        ["loadedmetadata", onLength], ["durationchange", onLength], ["seeked", onSeeked], ["timeupdate", onTime], ["canplay", onReady], ["error", onError]] as const) {
        audio.removeEventListener(name, fn);
      }
    };
  }, [recordingId, load, report, showSpan]);

  // Jump to a moment and play. Runs straight from the click, so phones allow the sound.
  const playFrom = useCallback((seconds: number, untilSeconds?: number, playing: PlayingSpan | null = null) => {
    const audio = audioRef.current;
    if (!audio || status !== "ready") return;
    const target = Math.max(0, seconds);
    stopAt.current = untilSeconds !== undefined && untilSeconds > target ? untilSeconds : null;
    asked.current = target;
    showSpan(playing);
    audio.currentTime = target;
    audio.addEventListener("seeked", () => {
      // landed far from where it was asked to: the file can't be searched properly in this browser.
      // (asked, not target: a second quick press moves on before the first one's seek is reported)
      const wanted = asked.current;
      if (fixingLength.current || wanted === null || wanted <= 2 || Math.abs(audio.currentTime - wanted) <= 1.5) return;
      setSeekNote(true);
      if (spanRef.current) audio.pause();
    }, { once: true });
    audio.play().catch(() => showSpan(null)); // blocked or interrupted: the buttons still work
  }, [status, showSpan]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || status !== "ready") return;
    stopAt.current = null;
    asked.current = null;
    showSpan(null);
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }, [status, showSpan]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || status !== "ready") return;
    stopAt.current = null;
    asked.current = seconds;
    showSpan(null);
    audio.currentTime = seconds;
    report(seconds);
  }, [status, report, showSpan]);

  const retry = useCallback(() => { retried.current = false; setStatus("loading"); void load(); }, [load]);

  return { audioRef, status, formatLabel, playing, time, duration, seekNote, span, playFrom, toggle, seekTo, retry };
}
