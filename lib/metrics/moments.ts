// "Your best 10 seconds" and "your roughest 10 seconds": two short stretches of the recording to play back, so the
// difference can be heard and not only counted. Code only, no AI, nothing saved: it reads the saved transcript and
// metrics, so old recordings get it too. Shown inside "Where it happened" (components/results/moments.tsx).
//
// How the two are picked:
// - Roughest: each slip scores points, and the 10-second window with the most wins (a tie goes to the earlier one).
//     filler word                                        2
//     long pause (over 1 s) in the middle of a sentence  1
//     any pause over 3 seconds                           3
//     word the transcriber found unclear                 1, at most 2 a window
//   A shorter pause at a sentence end or after a comma scores nothing, because it usually helps
//   (lib/metrics/pause-quality.ts). A window is only called rough with ROUGH_POINTS from fillers and pauses, so
//   one "um" never does it, and unclear words can't on their own (the transcriber may just be struggling with an
//   accent or a quiet mic). A window opens about 2 seconds before its first slip.
// - Best: about 10 seconds of the longest clean stretch (lib/metrics/clean-stretch.ts), preferring fewer unclear
//   words and then the start of a sentence. It stops at a sentence end if one falls after 8 seconds.
// - The two never share a word. Windows start and end between words, so nothing is cut mid-word.
// - Poems and dramatic readings: pauses are part of the delivery, so they count against neither.
// - Under 30 seconds of speech there is nothing to show: the two windows would be most of the take.
import { longestCleanStretch, spokenLength } from "@/lib/metrics/clean-stretch";
import { LONG_END_MS, pauseQuality, type PauseKind } from "@/lib/metrics/pause-quality";
import type { SpeechMetrics } from "@/lib/metrics/types";
import { unclearPositions } from "@/lib/metrics/unclear-words";
import type { TranscriptWord } from "@/lib/transcription/types";

export const WINDOW_MS = 10_000;
export const MIN_TAKE_MS = 30_000;
export const MIN_BEST_MS = 4_000;
const FULL_BEST_MS = 8_000;  // a best window this long counts as a full one, so quality picks between them
const LEAD_MS = 2_000;       // how long before its first slip a rough window opens
export const ROUGH_POINTS = 3;
export const POINTS = { filler: 2, pause: 1, longPause: 3, unclear: 1, unclearMax: 2 };
const PAD_BEFORE_MS = 150, PAD_AFTER_MS = 200; // breathing room around the words, never into a neighbouring word

export type QuoteWord = { text: string; filler: boolean; pause?: { ms: number; kind?: PauseKind } };

export type Moment = {
  id: "best" | "rough";
  first: number;   // positions in transcript.words, both included
  last: number;
  startMs: number; // what to play: the words plus a little air
  endMs: number;
  why: string;     // "4 filler words and a 3-second pause."
  quote: QuoteWord[];
};

export type Moments = {
  best: Moment | null;
  rough: Moment | null;
  noBest: string | null;  // said instead of a best moment
  noRough: string | null; // said instead of a rough one
};

type Range = [number, number]; // word positions, both included
type Rough = { range: Range; core: Range; total: number };
type Slip = { pauses: Map<number, { ms: number; points: number; kind?: PauseKind }>; fillers: Set<number>; unclear: Set<number> };

const endsSentence = (text: string) => /[.?!…]["'”’)\]]*$/.test(text.trim());

// The last word of a window that opens on word `i` and stays within WINDOW_MS (and before `max`).
function windowEnd(words: TranscriptWord[], i: number, max: number): number {
  let j = i;
  while (j < max && words[j + 1].end - words[i].start <= WINDOW_MS) j++;
  return j;
}

function count([a, b]: Range, slip: Slip) {
  let fillers = 0, unclear = 0, pausePoints = 0;
  const pauses: number[] = [];
  for (let i = a; i <= b; i++) {
    if (slip.fillers.has(i)) fillers++;
    if (slip.unclear.has(i)) unclear++;
    const pause = i < b ? slip.pauses.get(i) : undefined; // a pause after the last word isn't played
    if (pause?.points) { pauses.push(pause.ms); pausePoints += pause.points; }
  }
  const slips = fillers * POINTS.filler + pausePoints;
  return { fillers, unclear, pauses, slips, total: slips + Math.min(POINTS.unclearMax, unclear * POINTS.unclear) };
}

// The window with the most points between words `lo` and `hi`, and the words its slips run from and to.
function roughest(words: TranscriptWord[], slip: Slip, [lo, hi]: Range): Rough | null {
  const spots = [
    ...[...slip.fillers].map((i) => ({ at: words[i].start, from: i, to: i })),
    ...[...slip.pauses].filter(([, p]) => p.points).map(([i]) => ({ at: words[i].end, from: i, to: i + 1 })),
  ].filter((spot) => spot.from >= lo && spot.to <= hi);
  let best: { range: Range; total: number } | null = null;
  for (const spot of spots) {
    let i = lo;
    while (i < spot.from && words[i].start < spot.at - LEAD_MS) i++;
    while (i < spot.from && endsSentence(words[i].text)) i++; // don't open on the tail of the sentence before
    // the slip itself is always inside, even a pause longer than the window
    const range: Range = [i, Math.max(spot.to, windowEnd(words, i, hi))];
    const { slips, total } = count(range, slip);
    if (slips < ROUGH_POINTS) continue;
    if (!best || total > best.total || (total === best.total && i < best.range[0])) best = { range, total };
  }
  if (!best) return null;
  const [a, b] = best.range;
  const inside: number[] = [];
  for (let i = a; i <= b; i++) {
    if (slip.fillers.has(i)) inside.push(i);
    if (i < b && slip.pauses.get(i)?.points) inside.push(i, i + 1);
  }
  return { ...best, core: [Math.min(...inside), Math.max(...inside)] };
}

// The best window inside the clean words, staying out of `taken`.
function cleanest(words: TranscriptWord[], clean: Range, taken: Range | null, unclear: Set<number>): { range: Range; ms: number } | null {
  const free: Range[] = !taken ? [clean] : ([[clean[0], Math.min(clean[1], taken[0] - 1)], [Math.max(clean[0], taken[1] + 1), clean[1]]] as Range[])
    .filter(([a, b]) => a <= b);
  const windows = free.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, n) => {
    const i = a + n;
    let j = windowEnd(words, i, b);
    // finish the thought: stop at the last sentence end, if that still leaves a full window
    for (let k = j; k >= i && words[k].end - words[i].start >= FULL_BEST_MS; k--) {
      if (endsSentence(words[k].text)) { j = k; break; }
    }
    let unsure = 0;
    for (let k = i; k <= j; k++) if (unclear.has(k)) unsure++;
    return { range: [i, j] as Range, ms: words[j].end - words[i].start, unsure, opens: i === 0 || endsSentence(words[i - 1].text) };
  }));
  const full = Math.min(FULL_BEST_MS, Math.max(0, ...windows.map((w) => w.ms)));
  const [pick] = windows.filter((w) => w.ms >= Math.max(full, MIN_BEST_MS))
    .sort((x, y) => x.unsure - y.unsure || Number(y.opens) - Number(x.opens) || x.range[0] - y.range[0]);
  return pick ? { range: pick.range, ms: pick.ms } : null;
}

const article = (n: number) => (n === 8 || n === 11 || n === 18 || (n >= 80 && n < 90) ? "an" : "a");
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

function roughWhy({ fillers, pauses, unclear }: ReturnType<typeof count>): string {
  const longest = Math.max(1, Math.round(Math.max(0, ...pauses) / 1000));
  const parts = [
    fillers && many(fillers, "filler word", "filler words"),
    pauses.length === 1 && `${article(longest)} ${longest}-second pause`,
    pauses.length > 1 && `${pauses.length} long pauses (the longest ${many(longest, "second", "seconds")})`,
    unclear && many(unclear, "word the transcriber found unclear", "words the transcriber found unclear"),
  ].filter(Boolean) as string[];
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

function moment(id: Moment["id"], words: TranscriptWord[], [first, last]: Range, slip: Slip, why: string): Moment {
  const start = words[first].start, end = words[last].end;
  const before = first > 0 ? (start - words[first - 1].end) / 2 : start;
  const after = last < words.length - 1 ? (words[last + 1].start - end) / 2 : PAD_AFTER_MS;
  return {
    id, first, last, why,
    startMs: start - Math.max(0, Math.min(PAD_BEFORE_MS, before)),
    endMs: end + Math.max(0, Math.min(PAD_AFTER_MS, after)),
    quote: words.slice(first, last + 1).map((w, n) => {
      const pause = first + n < last ? slip.pauses.get(first + n) : undefined;
      return { text: w.text, filler: slip.fillers.has(first + n), ...(pause?.points ? { pause: { ms: pause.ms, kind: pause.kind } } : {}) };
    }),
  };
}

export function findMoments(metrics: Pick<SpeechMetrics, "fillers" | "pauses">, words: TranscriptWord[], dramatic = false): Moments | null {
  if (words.length === 0 || words[words.length - 1].end - words[0].start < MIN_TAKE_MS) return null;

  // where each slip is, by word position (a filler starts with its word; a pause starts where its word ends)
  const fillerStarts = new Set(metrics.fillers.map((f) => f.startMs));
  const wordEnding = new Map(words.map((w, i) => [w.end, i]));
  const pauses = dramatic ? [] : metrics.pauses;
  const kinds = pauseQuality(pauses, words)?.kinds; // none when the transcript has no punctuation
  const slip: Slip = {
    fillers: new Set(words.flatMap((w, i) => (fillerStarts.has(w.start) ? [i] : []))),
    unclear: new Set(unclearPositions(words)),
    pauses: new Map(pauses.flatMap((p, n) => {
      const i = wordEnding.get(p.startMs);
      if (i === undefined || i >= words.length - 1) return [];
      const kind = kinds?.[n];
      const points = p.durationMs > LONG_END_MS ? POINTS.longPause : !kind || kind === "mid" ? POINTS.pause : 0;
      return [[i, { ms: p.durationMs, points, kind }]] as const;
    })),
  };

  const everything: Range = [0, words.length - 1];
  let rough = roughest(words, slip, everything);

  const stretch = longestCleanStretch({ fillers: metrics.fillers, pauses }, words);
  const inside = stretch ? words.flatMap((w, i) => (w.start >= stretch.startMs && w.end <= stretch.endMs ? [i] : [])) : [];
  let pick: ReturnType<typeof cleanest> = null;
  if (inside.length) {
    const clean: Range = [inside[0], inside[inside.length - 1]];
    pick = cleanest(words, clean, rough?.range ?? null, slip.unclear);
    // A short clean stretch may sit where the rough window runs on past its last slip. Then only the slips
    // themselves are off limits, and the rough window is trimmed back.
    if (rough && (!pick || pick.ms < FULL_BEST_MS)) {
      const wider = cleanest(words, clean, rough.core, slip.unclear);
      if (wider && wider.ms > (pick?.ms ?? 0)) pick = wider;
    }
    // The clean stretch can sit between two slips of the rough window. Then the best moment keeps it, and the
    // rough one is looked for again on either side.
    if (rough && !pick) {
      pick = cleanest(words, clean, null, slip.unclear);
      if (pick) {
        const sides = ([[0, pick.range[0] - 1], [pick.range[1] + 1, words.length - 1]] as Range[])
          .flatMap((side) => roughest(words, slip, side) ?? []);
        rough = sides.sort((x, y) => y.total - x.total || x.range[0] - y.range[0])[0] ?? null;
      }
    }
  }
  let roughRange = rough?.range ?? null;
  if (rough && roughRange && pick) {
    const [a, b] = pick.range;
    if (a > rough.core[1]) roughRange = [roughRange[0], Math.min(roughRange[1], a - 1)];
    else if (b < rough.core[0]) roughRange = [Math.max(roughRange[0], b + 1), roughRange[1]];
  }

  const nothingCounted = slip.fillers.size === 0 && ![...slip.pauses.values()].some((p) => p.points);
  return {
    best: pick && moment("best", words, pick.range, slip,
      `${spokenLength(pick.ms)} with no filler words${dramatic ? "" : " or long pauses"}.`),
    rough: roughRange && moment("rough", words, roughRange, slip, roughWhy(count(roughRange, slip))),
    noBest: pick ? null : `No stretch of ${MIN_BEST_MS / 1000} seconds went by without a filler word${dramatic ? "" : " or long pause"}.`,
    noRough: roughRange ? null : nothingCounted
      ? `There's no rough moment to play: no filler words${dramatic ? "" : " and no pauses that count against you"}.`
      : "There's no rough moment to play: your slips were few and spread out.",
  };
}
