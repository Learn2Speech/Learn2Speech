// Pace consistency: did you hold your pace, speed up or slow down? Shown on the results page as a small line
// (components/results/pace-consistency.tsx), used by the "Hold a steady pace" drill (lib/drills) and the printed
// report (lib/report). No AI: the same take always gets the same answer.
//
// How it's measured:
// - Only the middle is judged: the first and last few seconds (10% of the take, 3 to 10 seconds) are left out,
//   because most people start and finish a little slower and that isn't a problem.
// - The rest is cut into equal parts: two halves under 45 seconds (fewer words can't be split further), thirds
//   up to 2 minutes, then about 30 seconds each, at most 8.
// - Each part's pace counts words that start in it, over its speaking time only: silences over a second are
//   left out, the same rule as the drills, so one long pause doesn't make a part look slow (the pause card
//   covers those). A part with under 8 words or 5 seconds of speaking isn't measured.
// - The score is the gap between the fastest and slowest part, relative to the average. Thresholds are
//   cautious on purpose until there's real data: up to 25% is steady, over 40% is uneven.
// - Direction compares the first half of the parts with the second half: 15% or more faster is "sped up",
//   15% or more slower is "slowed down", otherwise it went up and down.
import type { TranscriptWord } from "@/lib/transcription/types";
import type { Rating } from "@/lib/metrics/describe";
import type { SpeechType } from "@/lib/topic/speech-types";

export const STEADY_MAX = 0.25, UNEVEN_MIN = 0.4;
export const MIN_PACE_MS = 15_000; // the same minimum as the drills, streak and Progress page
const SHORT_MS = 45_000, MEDIUM_MS = 120_000, CHUNK_MS = 30_000, MAX_PARTS = 8;
const MIN_WORDS = 8, MIN_SPEAKING_MS = 5_000, MAX_GAP_MS = 1_000, CHANGE = 0.15;

export type PacePart = { startMs: number; endMs: number; firstWordMs: number | null; words: number; wpm: number | null };
export type PaceDirection = "steady" | "sped-up" | "slowed-down" | "up-and-down";
export type PaceConsistency = {
  parts: PacePart[];          // every part, measured or not, in order
  score: number;              // (fastest - slowest) / average
  rating: Rating;
  direction: PaceDirection;
  slowest: PacePart & { wpm: number };
  fastest: PacePart & { wpm: number };
  early: number;              // average pace of the first half of the parts, and of the second half,
  late: number;               // rounded to 5 ("about 135") so every place shows the same number
  headline: string;           // the answer in one sentence
  detail: string;             // the numbers behind it
};

const round5 = (n: number) => Math.round(n / 5) * 5;

export function trimMs(spanMs: number) {
  return Math.min(10_000, Math.max(3_000, spanMs * 0.1));
}

export function partCount(judgedMs: number) {
  if (judgedMs < SHORT_MS) return 2;
  if (judgedMs < MEDIUM_MS) return 3;
  return Math.min(MAX_PARTS, Math.max(4, Math.round(judgedMs / CHUNK_MS)));
}

// Null when the take is too short or too sparse to compare two parts.
export function paceConsistency(words: TranscriptWord[], durationMs: number, speechType?: SpeechType): PaceConsistency | null {
  if (words.length < MIN_WORDS * 2 || durationMs < MIN_PACE_MS) return null;
  const spanStart = words[0].start, spanEnd = words[words.length - 1].end; // leading and trailing silence left out
  const trim = trimMs(spanEnd - spanStart);
  const from = spanStart + trim, to = spanEnd - trim;
  if (to - from < 10_000) return null;
  const n = partCount(to - from);
  const size = (to - from) / n;

  const parts: PacePart[] = Array.from({ length: n }, (_, i) => ({ startMs: from + i * size, endMs: from + (i + 1) * size, firstWordMs: null, words: 0, wpm: null }));
  const speaking = new Array<number>(n).fill(0);
  words.forEach((w, i) => {
    if (w.start < from || w.start >= to) return;
    const p = Math.min(n - 1, Math.floor((w.start - from) / size));
    const next = words[i + 1];
    const gap = next ? next.start - w.end : 0;
    speaking[p] += Math.max(0, w.end - w.start) + (gap > 0 && gap <= MAX_GAP_MS ? gap : 0);
    parts[p].words++;
    if (parts[p].firstWordMs === null) parts[p].firstWordMs = w.start;
  });
  parts.forEach((p, i) => {
    if (p.words >= MIN_WORDS && speaking[i] >= MIN_SPEAKING_MS) p.wpm = Math.round(p.words / (speaking[i] / 60_000));
  });

  const measured = parts.filter((p): p is PacePart & { wpm: number } => p.wpm !== null);
  if (measured.length < 2) return null;
  const values = measured.map((p) => p.wpm);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const slowest = measured.reduce((a, b) => (b.wpm < a.wpm ? b : a));
  const fastest = measured.reduce((a, b) => (b.wpm > a.wpm ? b : a));
  const score = (fastest.wpm - slowest.wpm) / mean;

  // halves of the measured parts; with an odd count the middle one is in neither
  const half = Math.floor(measured.length / 2);
  const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const earlyAvg = avg(values.slice(0, half)), lateAvg = avg(values.slice(-half));
  const early = round5(earlyAvg), late = round5(lateAvg);
  const steady = score <= STEADY_MAX;
  const direction: PaceDirection = steady ? "steady"
    : lateAvg >= earlyAvg * (1 + CHANGE) ? "sped-up"
      : lateAvg <= earlyAvg / (1 + CHANGE) ? "slowed-down"
        : "up-and-down";

  const range = slowest.wpm === fastest.wpm ? `about ${fastest.wpm} words a minute` : `between ${slowest.wpm} and ${fastest.wpm} words a minute`;
  let rating: Rating, headline: string;
  if (speechType === "dramatic") {
    // changing pace is part of a dramatic reading: say what happened, don't judge it
    rating = { label: steady ? "Steady pace" : "Varied pace", tone: "good" };
    headline = steady ? `Your pace stayed close to the same: every part was ${range}.`
      : `Your pace changed, ${range}. In a dramatic reading, that's part of the delivery.`;
  } else if (steady) {
    rating = { label: "Steady pace", tone: "good" };
    headline = `You held a steady pace: every part was ${range}.`;
  } else {
    rating = score > UNEVEN_MIN ? { label: "Uneven pace", tone: "bad" } : { label: "A bit uneven", tone: "okay" };
    headline = direction === "sped-up" ? `You sped up: about ${early} words a minute in the first half, about ${late} in the second.`
      : direction === "slowed-down" ? `You slowed down: about ${early} words a minute in the first half, about ${late} in the second.`
        : `Your pace went up and down, ${range}.`;
  }
  const detail = `Measured in ${parts.length === 2 ? "two halves" : `${parts.length} parts`}, leaving out the first and last few seconds and any pause over a second.`;
  return { parts, score, rating, direction, slowest, fastest, early, late, headline, detail };
}
