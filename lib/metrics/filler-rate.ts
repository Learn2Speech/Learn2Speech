// Filler words a minute: the one place this is worked out, so the results cards, Progress, goals, drills,
// redo comparison, share card and printed reports always agree.
//
// Rules, and why:
// - Minutes are the speaking span: from the first word's start to the last word's end, so silence before you
//   start and after you finish doesn't make the rate look lower. Pauses in the middle still count, because they
//   are part of the speech. New recordings save this as metrics.speakingMs (lib/metrics/calculateMetrics.ts);
//   recordings made before it existed use their full length, so each recording gets the same number everywhere.
// - Shown to one decimal ("2.4 a minute").
// - Under 30 seconds the rate swings too much (2 fillers in 20 seconds would read as 6 a minute), so:
//   no rate is shown, only the count, and a personal goal isn't judged. For the rating and for comparisons, a
//   short take counts as 30 seconds long, so one or two fillers can't make it look like the worst label.
// - Bands: up to 2 a minute is "Few fillers", up to 5 "Some fillers", more is "Lots of fillers".
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { TranscriptWord } from "@/lib/transcription/types";
import type { Rating } from "@/lib/metrics/describe";

export const MIN_RATE_MS = 30_000;
export const FILLERS_GOOD = 2, FILLERS_HIGH = 5;

// first word's start to last word's end; 0 with no words
export function speakingSpanMs(words: TranscriptWord[]): number {
  if (words.length === 0) return 0;
  return Math.max(0, words[words.length - 1].end - words[0].start);
}

// The minutes a recording's rates are worked out over, in ms: the saved speaking span, never more than the
// recording's length; the length itself for recordings saved before the span was.
export function rateMs(metrics: Pick<SpeechMetrics, "speakingMs">, durationMs: number): number {
  const span = metrics.speakingMs;
  if (typeof span === "number" && span > 0) return durationMs > 0 ? Math.min(span, durationMs) : span;
  return Math.max(0, durationMs);
}

export const roundRate = (n: number) => Math.round(n * 10) / 10;
export const formatRate = (n: number) => roundRate(n).toFixed(1).replace(/\.0$/, "");

// The rate to show, rounded to one decimal, or null when the take is too short to show one.
export function fillersPerMinute(count: number, ms: number): number | null {
  if (ms < MIN_RATE_MS) return null;
  return roundRate(count / (ms / 60_000));
}

// The rate to rate and compare with: a short take counts as 30 seconds. Not rounded. Null with no length.
export function fillerScore(count: number, ms: number): number | null {
  if (ms <= 0) return null;
  return count / (Math.max(ms, MIN_RATE_MS) / 60_000);
}

export function describeFillerRate(count: number, ms: number): Rating {
  const score = fillerScore(count, ms);
  if (score === null) return { label: "Too short to rate", tone: "okay" };
  if (score <= FILLERS_GOOD) return { label: "Few fillers", tone: "good" };
  if (score <= FILLERS_HIGH) return { label: "Some fillers", tone: "okay" };
  return { label: "Lots of fillers", tone: "bad" };
}

// "2.4 a minute", or "in 0:20" when too short for a rate
export function fillerRateText(count: number, ms: number): string {
  const rate = fillersPerMinute(count, ms);
  if (rate !== null) return `${formatRate(rate)} a minute`;
  const s = Math.round(ms / 1000);
  return `in ${s} second${s === 1 ? "" : "s"}`;
}
