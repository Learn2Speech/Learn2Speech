// Longest clean stretch: the longest run of speech with no filler word and no long pause. Shown in the results
// page's "Where it happened" bubble, marked on the timeline (components/results/speech-timeline.tsx), and on the
// printed report. Code only, the same answer every time.
//
// How it's found:
// - Interruptions are time intervals: a filler runs from its word's start to that word's end (taken from the
//   transcript; FillerHit only saves the start), a long pause from where it starts for as long as it lasts.
// - They're sorted and overlapping ones merged, then the biggest gap is found, counting the stretch before the first
//   interruption and after the last.
// - The edges are the first word's start and the last word's end, not 0:00 and the end of the file: silence before
//   you start isn't clean speech. (The same span the filler rate uses, lib/metrics/filler-rate.ts.)
// - A take with no interruptions at all is one stretch, the whole speech: it gets its own message.
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { TranscriptWord } from "@/lib/transcription/types";

export type CleanStretch = {
  startMs: number;
  endMs: number;
  ms: number;
  words: number;           // words spoken in it
  firstWords: string;      // how it starts, so the speaker can find it ("So the main reason…")
  whole: boolean;          // no filler and no long pause anywhere
  noFillers: boolean;      // no filler words at all (there may still be long pauses)
  headline: string;        // the answer in one sentence
  detail: string;          // where it was
};

const FALLBACK_FILLER_MS = 300; // a filler with no matching word in the transcript (shouldn't happen)
const MIN_SPAN_MS = 5_000;      // under 5 seconds of speech there's nothing to say

export function spokenLength(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60), rest = s % 60;
  const mins = `${m} minute${m === 1 ? "" : "s"}`;
  return rest ? `${mins} ${rest} second${rest === 1 ? "" : "s"}` : mins;
}
const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function longestCleanStretch(metrics: Pick<SpeechMetrics, "fillers" | "pauses">, words: TranscriptWord[]): CleanStretch | null {
  if (words.length === 0) return null;
  const spanStart = words[0].start, spanEnd = words[words.length - 1].end;
  if (spanEnd - spanStart < MIN_SPAN_MS) return null;

  const endOf = new Map(words.map((w) => [w.start, w.end]));
  const intervals = [
    ...metrics.fillers.map((f) => [f.startMs, Math.max(f.startMs, endOf.get(f.startMs) ?? f.startMs + FALLBACK_FILLER_MS)]),
    ...metrics.pauses.map((p) => [p.startMs, p.startMs + p.durationMs]),
  ]
    .map(([a, b]) => [Math.max(spanStart, a), Math.min(spanEnd, b)])
    .filter(([a, b]) => b >= a)
    .sort((x, y) => x[0] - y[0]);
  const merged: number[][] = [];
  for (const [a, b] of intervals) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }

  // the gaps between interruptions, including before the first and after the last
  let best = { startMs: spanStart, endMs: merged.length ? merged[0][0] : spanEnd };
  let cursor = merged.length ? merged[0][1] : spanEnd;
  for (let i = 1; i <= merged.length; i++) {
    const next = i < merged.length ? merged[i][0] : spanEnd;
    if (next - cursor > best.endMs - best.startMs) best = { startMs: cursor, endMs: next };
    if (i < merged.length) cursor = Math.max(cursor, merged[i][1]);
  }

  const ms = best.endMs - best.startMs;
  const inside = words.filter((w) => w.start >= best.startMs && w.end <= best.endMs);
  const picked = inside.slice(0, 6).map((w) => w.text);
  const firstWords = picked.length ? `${picked.join(" ").replace(/[.,;:]$/, "")}${inside.length > 6 ? "…" : ""}` : "";
  const whole = merged.length === 0;
  const noFillers = metrics.fillers.length === 0;

  const headline = whole
    ? `Clean all the way through: no filler words or long pauses in ${spokenLength(ms)}.`
    : `Your longest stretch with no filler or long pause was ${spokenLength(ms)}.`;
  const detail = whole
    ? "Every word, start to finish."
    : [
      `From ${clock(best.startMs)} to ${clock(best.endMs)}${firstWords ? `, starting \u201c${firstWords}\u201d` : ""}.`,
      noFillers ? "No filler words at all; only long pauses broke it up." : "",
    ].filter(Boolean).join(" ");
  return { ...best, ms, words: inside.length, firstWords, whole, noFillers, headline, detail };
}
