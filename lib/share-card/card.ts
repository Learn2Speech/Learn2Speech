// The shareable result card (components/results/share-card.tsx): what goes on it. Pure, so tests can check it.
//
// Privacy: only the three headline numbers, the length, the date and a positive line. Never the transcript or
// audio. The recording's name and topic only when the person ticks a box for each (topics can be personal).
// Honesty without shaming: the numbers are always the real ones, but only good ratings get a label ("Good
// pace"); a weak rating gets no label at all, and the top line is always something true and positive: an
// improvement since the last take, what went well, or "practice run done".
import type { SpeechMetrics } from "@/lib/metrics/types";
import { describeFillers, describePace, describePauses } from "@/lib/metrics/describe";
import { DEFAULT_PACE, type PaceRange } from "@/lib/topic/speech-types";
import { fillerScore, rateMs } from "@/lib/metrics/filler-rate";

export type CardStat = { value: string; unit: string; note: string | null };
export type CardContent = { headline: string; stats: CardStat[]; length: string };
export type Compare = { metrics: SpeechMetrics; durationMs: number } | null;

const perMinute = (n: number, ms: number) => (ms > 0 ? n / (ms / 60_000) : 0);
const offPace = (wpm: number, r: PaceRange) => (wpm < r.low ? r.low - wpm : wpm > r.high ? wpm - r.high : 0);
// the same "real change" rule as the Progress page: a set amount and at least 10%
const dropped = (before: number, now: number, amount: number) => before - now >= amount && before - now >= before * 0.1;
const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function cardContent(metrics: SpeechMetrics, durationMs: number, pace: PaceRange = DEFAULT_PACE, previous: Compare = null): CardContent {
  const wpm = metrics.wordsPerMinute;
  const fillers = metrics.fillerCount, pauses = metrics.pauses.length;
  const paceGood = wpm > 0 && describePace(wpm, pace).tone === "good";
  const fillersGood = durationMs > 0 && describeFillers(fillers, rateMs(metrics, durationMs)).tone === "good";
  const pausesGood = durationMs > 0 && describePauses(pauses, durationMs).tone === "good";

  const stats: CardStat[] = [
    { value: wpm ? String(wpm) : "–", unit: "words a minute", note: paceGood ? "Good pace" : null },
    { value: String(fillers), unit: fillers === 1 ? "filler word" : "filler words", note: fillersGood ? "Few fillers" : null },
    { value: String(pauses), unit: pauses === 1 ? "long pause" : "long pauses", note: pausesGood ? "Steady flow" : null },
  ];

  // 1. better than the last take (per minute, so a longer take isn't punished)
  const better: string[] = [];
  if (previous && previous.durationMs > 0 && durationMs > 0) {
    const fillerBefore = fillerScore(previous.metrics.fillerCount, rateMs(previous.metrics, previous.durationMs)) ?? 0;
    const fillerNow = fillerScore(fillers, rateMs(metrics, durationMs)) ?? 0;
    if (dropped(fillerBefore, fillerNow, 0.3)) better.push("filler words");
    if (wpm && previous.metrics.wordsPerMinute && offPace(previous.metrics.wordsPerMinute, pace) - offPace(wpm, pace) >= 5) better.push("pace");
    if (dropped(perMinute(previous.metrics.pauses.length, previous.durationMs), perMinute(pauses, durationMs), 0.5)) better.push("long pauses");
  }
  let headline: string;
  if (better.length === 1) headline = better[0] === "pace" ? "Closer to a comfortable pace than last time" : `Fewer ${better[0]} than last time`;
  else if (better.length > 1) headline = `Better than last time on ${better.slice(0, -1).join(", ")} and ${better.at(-1)}`;
  // 2. what went well
  else if (paceGood && fillersGood && pausesGood) headline = "Pace, filler words and pauses all on target";
  else if (fillersGood) headline = fillers === 0 ? "Not a single filler word" : "Hardly any filler words";
  else if (paceGood) headline = "A good, steady pace";
  else if (pausesGood) headline = "A smooth flow, with few long pauses";
  // 3. nothing to celebrate in the numbers: the practice itself
  else headline = "Another practice run done. Every run makes the next one easier";

  return { headline, stats, length: durationMs > 0 ? clock(durationMs) : "" };
}

export const CARD_SIZES = {
  square: { width: 1080, height: 1080, label: "Square" },   // feeds and messages
  story: { width: 1080, height: 1920, label: "Story" },     // Instagram / Snapchat / TikTok stories
} as const;
export type CardSize = keyof typeof CARD_SIZES;

// The app's colours (app/globals.css), written out because a canvas can't read CSS variables reliably
export const CARD_THEMES = {
  light: { background: "#F3F5F4", ink: "#0E1314", muted: "#556062", rule: "#D8DEDC", mark: "#1B8591", orange: "#C4521C" },
  dark: { background: "#0C0F10", ink: "#E4EAE9", muted: "#8B979A", rule: "#1F272A", mark: "#4FB3BC", orange: "#E8793F" },
} as const;
export type CardTheme = keyof typeof CARD_THEMES;

// "debate-prep-result.png"; letters, digits and dashes only
export function cardFileName(name: string | null): string {
  const base = (name ?? "").toLowerCase().replace(/\.[a-z0-9]{2,5}$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  return `${base || "learn2speech"}-result.png`;
}
