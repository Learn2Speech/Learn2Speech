// Practice drills: one or two short exercises picked by code from a take's own numbers, shown after the
// coach's feedback (components/results/practice-drills.tsx). No AI: the same take always gets the same drill.
//
// How a drill is picked:
// - Four rules: pace off target (fast or slow), filler words, long pauses, uneven pace.
// - A rule only fires when the matching card on the results page also says it's off ("A bit fast", "Some
//   fillers", "Some long pauses"; lib/metrics/describe.ts), so a drill never disagrees with the numbers above it.
//   Uneven pace uses the "Pace across the take" line (lib/metrics/pace-consistency.ts), with its numbers
//   spelled out in the drill.
// - Each rule measures its gap on one scale: 0 = just past "good", 1 = where the card turns to its worst label.
//   The biggest gap wins. A second drill only shows when its gap is at least SECOND_DRILL_GAP, and never a
//   second pace drill (fast/slow and uneven are both about pace).
// - Each mode gets its own wording: free practice re-says a part of the take, script mode re-reads a part of
//   the script, impromptu draws a new topic (there's nothing to re-read).
// - Poems and dramatic readings skip the uneven-pace and pause drills: changing pace and pausing are the point.
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { TranscriptWord } from "@/lib/transcription/types";
import type { ScriptSection } from "@/lib/script/types";
import { describeFillers, describePace, describePauses, PACE_MARGIN } from "@/lib/metrics/describe";
import { DEFAULT_PACE, type PaceRange, type SpeechType } from "@/lib/topic/speech-types";
import { paceConsistency, STEADY_MAX, UNEVEN_MIN } from "@/lib/metrics/pace-consistency";
import { FILLERS_GOOD, FILLERS_HIGH as FILLERS_BAD, fillerRateText, fillerScore, rateMs } from "@/lib/metrics/filler-rate";

export type DrillKind = "fast" | "slow" | "fillers" | "pauses" | "uneven";
export type DrillMode = "practice" | "script" | "impromptu";
export type Drill = {
  kind: DrillKind;
  title: string;    // "Slow it down"
  measured: string; // the numbers from this take, and the aim
  exercise: string; // what to do
  seconds: number;  // how long the exercise takes
};

export type DrillInput = {
  metrics: SpeechMetrics;
  words: TranscriptWord[];
  durationMs: number;
  mode: DrillMode;
  pace?: PaceRange;            // the target for a typed topic's kind of speech; else DEFAULT_PACE (same as the pace card)
  speechType?: SpeechType;
  sections?: ScriptSection[];  // script mode: the script's parts, each with the pace it was read at
};

export const MIN_DRILL_MS = 15_000; // the same minimum as the streak and Progress page: shorter takes are too short to measure
export const SECOND_DRILL_GAP = 0.5;
const PAUSES_GOOD = 4, PAUSES_BAD = 8;   // per minute, as in describePauses
const WINDOW_MS = 20_000;

// --- measuring ---------------------------------------------------------------------------------------------

export type Stretch = { startMs: number; firstWord: number; wpm: number };

// The speaking pace in each 20-second stretch. Silences over a second are left out of the time, so a stretch
// with a long pause doesn't look "slow" (the pause drill covers those). Stretches with under 10 seconds of
// speaking or under 15 words are skipped as too small to judge.
export function stretches(words: TranscriptWord[]): Stretch[] {
  const out: Stretch[] = [];
  if (words.length === 0) return out;
  let i = 0;
  for (let start = words[0].start; i < words.length; start += WINDOW_MS) {
    const first = i;
    let speaking = 0;
    while (i < words.length && words[i].start < start + WINDOW_MS) {
      const next = words[i + 1];
      const gap = next && next.start < start + WINDOW_MS ? next.start - words[i].end : 0;
      speaking += words[i].end - words[i].start + (gap > 0 && gap <= 1000 ? gap : 0);
      i++;
    }
    const count = i - first;
    if (count >= 15 && speaking >= 10_000) out.push({ startMs: words[first].start, firstWord: first, wpm: Math.round(count / (speaking / 60_000)) });
  }
  return out;
}

// The 30 seconds with the most of something (filler starts, pause starts): the time it begins.
function busiest(times: number[]): number | null {
  if (times.length === 0) return null;
  const sorted = [...times].sort((a, b) => a - b);
  let bestStart = sorted[0], bestCount = 0;
  for (let a = 0, b = 0; a < sorted.length; a++) {
    while (b < sorted.length && sorted[b] < sorted[a] + 30_000) b++;
    if (b - a > bestCount) { bestCount = b - a; bestStart = sorted[a]; }
  }
  return bestStart;
}

// "So the main reason we…": the start of the sentence that contains `ms` (up to 12 words back), so the
// speaker can find the part. Quote marks are added by the caller.
export function quoteAt(words: TranscriptWord[], ms: number): string {
  if (words.length === 0) return "";
  let i = words.findIndex((w) => w.end > ms);
  if (i < 0) i = words.length - 1;
  for (let back = 0; back < 12 && i > 0 && !/[.!?]["”')]*$/.test(words[i - 1].text); back++) i--;
  const picked = words.slice(i, i + 6).map((w) => w.text);
  const end = picked.findIndex((t) => /[.!?]["”')]*$/.test(t)); // a short sentence: quote it whole
  if (end >= 0) return picked.slice(0, end + 1).join(" ");
  const text = picked.join(" ").replace(/[,;:]$/, "");
  return i + 6 >= words.length ? text : `${text}…`;
}

const round5 = (n: number) => Math.round(n / 5) * 5;
const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toString();
const sectionQuote = (label: string) => label.replace(/[.,;:…]+$/, "") + "…";
const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// --- picking -----------------------------------------------------------------------------------------------

type Candidate = { kind: DrillKind; gap: number; make: () => Drill };

export function pickDrills(input: DrillInput): Drill[] {
  const { metrics, words, durationMs, mode, sections = [] } = input;
  const range = input.pace ?? DEFAULT_PACE;
  const wpm = metrics.wordsPerMinute;
  if (!wpm || durationMs < MIN_DRILL_MS || words.length === 0) return [];
  const minutes = durationMs / 60_000;
  const aim = round5((range.low + range.high) / 2);
  const expressive = input.speechType === "dramatic";
  const measured = sections.filter((s) => s.wpm !== null && s.words >= 15) as (ScriptSection & { wpm: number })[];
  const list = stretches(words);
  const candidates: Candidate[] = [];

  // the part to point at in free practice / script mode
  const fastest = list.length ? list.reduce((a, b) => (b.wpm > a.wpm ? b : a)) : null;
  const slowest = list.length ? list.reduce((a, b) => (b.wpm < a.wpm ? b : a)) : null;
  const partFast = mode === "script" && measured.length
    ? sectionQuote(measured.reduce((a, b) => (b.wpm > a.wpm ? b : a)).label)
    : fastest ? quoteAt(words, fastest.startMs) : quoteAt(words, 0);
  const partSlow = mode === "script" && measured.length
    ? sectionQuote(measured.reduce((a, b) => (b.wpm < a.wpm ? b : a)).label)
    : slowest ? quoteAt(words, slowest.startMs) : quoteAt(words, 0);

  // 1. pace off target
  const paceTone = describePace(wpm, range).tone;
  if (paceTone !== "good" && wpm > range.high) {
    candidates.push({ kind: "fast", gap: (wpm - range.high) / PACE_MARGIN, make: () => ({
      kind: "fast", title: "Slow it down", seconds: 30,
      measured: `You averaged ${wpm} words a minute. Aim for about ${aim}.`,
      exercise: mode === "impromptu"
        ? "Draw a new topic and answer it in 30 seconds. Stop for one beat after each sentence, and take a breath before each new point."
        : mode === "script"
          ? `Re-read the part starting “${partFast}” for 30 seconds at a steady pace. Pause for one beat at every period.`
          : `Say it again from “${partFast}” for 30 seconds. Pause for one beat at every period, and let your key words land.`,
    }) });
  }
  if (paceTone !== "good" && wpm < range.low) {
    candidates.push({ kind: "slow", gap: (range.low - wpm) / PACE_MARGIN, make: () => ({
      kind: "slow", title: "Pick up the pace", seconds: 30,
      measured: `You averaged ${wpm} words a minute. Aim for about ${aim}.`,
      exercise: mode === "impromptu"
        ? "Draw a new topic and talk for 30 seconds. Know your first sentence before you start, then keep each sentence moving to its end."
        : mode === "script"
          ? `Read the part starting “${partSlow}” aloud twice, 30 seconds each. The second time, keep each sentence moving to its end without stopping in the middle.`
          : `Say it again from “${partSlow}” for 30 seconds. Keep each sentence moving to its end without stopping in the middle.`,
    }) });
  }

  // 2. filler words
  const fillerMs = rateMs(metrics, durationMs);
  const fpm = fillerScore(metrics.fillerCount, fillerMs) ?? 0;
  if (describeFillers(metrics.fillerCount, fillerMs).tone !== "good") {
    const at = busiest(metrics.fillers.map((f) => f.startMs));
    const part = at === null ? quoteAt(words, 0) : quoteAt(words, at);
    candidates.push({ kind: "fillers", gap: (fpm - FILLERS_GOOD) / (FILLERS_BAD - FILLERS_GOOD), make: () => ({
      kind: "fillers", title: "Swap fillers for pauses", seconds: 30,
      measured: `You said ${metrics.fillerCount} filler ${metrics.fillerCount === 1 ? "word" : "words"}${fillerRateText(metrics.fillerCount, fillerMs).startsWith("in ") ? " " : ", about "}${fillerRateText(metrics.fillerCount, fillerMs)}. Aim for ${FILLERS_GOOD} or fewer a minute.`,
      exercise: mode === "impromptu"
        ? "Draw a new topic and speak for 30 seconds. When you feel an “um” coming, close your mouth and pause instead. A short silence sounds more sure than a filler."
        : mode === "script"
          ? `Read the part starting “${part}” three times; that's where your fillers were closest together. When you feel an “um” coming, pause silently instead.`
          : `Say it again from “${part}” for 30 seconds; that's where your fillers were closest together. When you feel an “um” coming, pause silently instead.`,
    }) });
  }

  // 3. long pauses (not for poems and dramatic readings, where pauses are part of the delivery)
  const ppm = metrics.pauses.length / minutes;
  if (!expressive && describePauses(metrics.pauses.length, durationMs).tone !== "good") {
    const at = busiest(metrics.pauses.map((p) => p.startMs));
    const part = at === null ? quoteAt(words, 0) : quoteAt(words, at);
    candidates.push({ kind: "pauses", gap: (ppm - PAUSES_GOOD) / (PAUSES_BAD - PAUSES_GOOD), make: () => ({
      kind: "pauses", title: "Keep it flowing", seconds: mode === "impromptu" ? 60 : 30,
      measured: `You had ${metrics.pauses.length} ${metrics.pauses.length === 1 ? "pause" : "pauses"} longer than a second, about ${oneDecimal(ppm)} a minute. Aim for ${PAUSES_GOOD} or fewer a minute.`,
      exercise: mode === "impromptu"
        ? "Draw a new topic and take 10 seconds to plan three steps: your answer, one example, your answer again. Then speak for 60 seconds following that plan."
        : mode === "script"
          ? `Read the part starting “${part}” for 30 seconds, following the words with your finger so you never lose your place. That's where you stopped most.`
          : `Say it again from “${part}” for 30 seconds; that's where you stopped most. Before you finish each sentence, know how the next one starts.`,
    }) });
  }

  // 4. uneven pace across the take (not for poems and dramatic readings: changing pace is the point)
  const steady = expressive ? null : paceConsistency(words, durationMs, input.speechType);
  if (steady && steady.rating.tone !== "good") {
    const parts = steady.parts.filter((p): p is typeof p & { wpm: number; firstWordMs: number } => p.wpm !== null && p.firstWordMs !== null);
    // the part furthest from the aim gets practised, at the pace of the part closest to it
    const off = (n: number) => Math.abs(n - aim);
    const [worst, best] = mode === "script" && measured.length >= 2
      ? [measured.reduce((a, b) => (off(b.wpm) > off(a.wpm) ? b : a)), measured.reduce((a, b) => (off(b.wpm) < off(a.wpm) ? b : a))].map((x) => sectionQuote(x.label))
      : [parts.reduce((a, b) => (off(b.wpm) > off(a.wpm) ? b : a)), parts.reduce((a, b) => (off(b.wpm) < off(a.wpm) ? b : a))].map((x) => quoteAt(words, x.firstWordMs));
    const { slowest, fastest } = steady;
    candidates.push({ kind: "uneven", gap: (steady.score - STEADY_MAX) / (UNEVEN_MIN - STEADY_MAX), make: () => ({
      kind: "uneven", title: "Hold a steady pace", seconds: mode === "impromptu" ? 60 : 30,
      measured: `Your pace went from ${slowest.wpm} words a minute (around ${clock(slowest.firstWordMs ?? slowest.startMs)}) to ${fastest.wpm} (around ${clock(fastest.firstWordMs ?? fastest.startMs)}). Aim to keep every part close to ${aim}.`,
      exercise: mode === "impromptu"
        ? "Draw a new topic and speak for 60 seconds. Keep your last sentence at the same pace as your first: no rushing to the finish."
        : worst !== best
          ? `${mode === "script" ? `Re-read the part starting “${worst}”` : `Say it again from “${worst}”`} for 30 seconds, at the pace you used for “${best}”. That was your best-paced part.`
          : `${mode === "script" ? `Re-read the part starting “${worst}”` : `Say it again from “${worst}”`} for 30 seconds at an even pace, about ${aim} words a minute.`,
    }) });
  }

  candidates.sort((a, b) => b.gap - a.gap);
  const picked: Candidate[] = [];
  for (const c of candidates) {
    if (picked.length === 2) break;
    if (picked.length === 1) {
      const pace = (k: DrillKind) => k === "fast" || k === "slow" || k === "uneven";
      if (c.gap < SECOND_DRILL_GAP || (pace(c.kind) && pace(picked[0].kind))) continue;
    }
    picked.push(c);
  }
  return picked.map((c) => c.make());
}
