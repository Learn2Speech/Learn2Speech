// Results page: which filler words you used, how many of each, and how that changed since your last take.
// Built from metrics.fillers (one entry per filler, with its word), so it needs no new data and no AI.
//
// Care points:
// - Only the words in lib/metrics/fillers.ts count ("um", "uh"...). "like" and "you know" are left out there on
//   purpose: they're often correct speech, so this never claims them as fillers.
// - Words are normalised (case, punctuation, extra spaces), so "Um," and "um" are one word, and a multi-word
//   filler ("you know") would stay one key if the list ever gets one.
// - A change is only shown for words both takes could have counted (FILLER_COUNTED_SINCE), so adding a word to
//   the list later can't make it look like you suddenly started saying it.
// - Under 5 fillers, percentages would be silly ("50% um" out of 2), so only counts are shown.
import type { FillerHit } from "@/lib/metrics/types";
import { FILLER_COUNTED_SINCE } from "@/lib/metrics/fillers";

export const PERCENT_MIN = 5;

export const normaliseFiller = (word: string) =>
  word.toLowerCase().replace(/[^a-z' ]/g, "").replace(/\s+/g, " ").trim();

// Was this word on the list on that day? (dates compared as YYYY-MM-DD)
export const countedOn = (word: string, iso: string) => {
  const since = FILLER_COUNTED_SINCE[word];
  return since !== undefined && since <= iso.slice(0, 10);
};

export type FillerRow = {
  word: string;
  count: number;
  percent: number | null;  // share of this take's fillers; null under PERCENT_MIN
  before: number | null;   // the last take's count; null when that take couldn't have counted this word
};

export type Previous = { fillers: FillerHit[]; createdAt: string; durationMs: number };

export type Breakdown = {
  total: number;
  rows: FillerRow[];               // most used first; words you stopped using come last with count 0
  totalBefore: number | null;      // last take's total over the words both could count
  comparableTotal: number;         // this take's total over those same words
  lengthsDiffer: boolean;          // one take is over 1.5× as long as the other, so raw counts compare poorly
  headline: string;
};

function counts(fillers: FillerHit[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const f of fillers) {
    const word = normaliseFiller(f.word);
    if (word) map.set(word, (map.get(word) ?? 0) + 1);
  }
  return map;
}

const quote = (word: string) => `\u201c${word}\u201d`;
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

export function fillerBreakdown(fillers: FillerHit[], createdAt: string, durationMs: number, previous: Previous | null): Breakdown {
  const now = counts(fillers);
  const before = previous ? counts(previous.fillers) : null;
  const total = [...now.values()].reduce((a, b) => a + b, 0);
  // a word can be compared only if both takes were made while it was on the list
  const comparable = (word: string) => previous !== null && countedOn(word, previous.createdAt) && countedOn(word, createdAt);

  const rows: FillerRow[] = [...now.entries()]
    .map(([word, count]) => ({
      word, count,
      percent: total >= PERCENT_MIN ? Math.round((count / total) * 100) : null,
      before: comparable(word) ? before!.get(word) ?? 0 : null,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  // words the last take had and this one didn't: good news, so they're listed (at 0)
  if (before) {
    for (const [word, count] of [...before.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      if (!now.has(word) && comparable(word)) rows.push({ word, count: 0, percent: null, before: count });
    }
  }

  const compared = rows.filter((r) => r.before !== null);
  const totalBefore = previous && compared.length ? compared.reduce((a, r) => a + r.before!, 0) : previous ? 0 : null;
  const comparableTotal = compared.reduce((a, r) => a + r.count, 0);
  const lengthsDiffer = previous !== null && previous.durationMs > 0 && durationMs > 0
    && Math.max(durationMs, previous.durationMs) / Math.min(durationMs, previous.durationMs) > 1.5;

  return { total, rows, totalBefore, comparableTotal, lengthsDiffer, headline: headline(rows, total, totalBefore, comparableTotal) };
}

// One or two plain sentences, the answer first.
function headline(rows: FillerRow[], total: number, totalBefore: number | null, comparableTotal: number): string {
  const used = rows.filter((r) => r.count > 0);
  let first: string;
  if (total === 0) first = "No filler words in this take.";
  else if (used.length === 1) first = `Every filler word was ${quote(used[0].word)}: ${times(used[0].count)}.`;
  else if (total < PERCENT_MIN) first = `${total} filler words: ${used.map((r) => `${quote(r.word)} ${times(r.count)}`).join(", ")}.`;
  else if (used[0].count === used[1].count) first = `${quote(used[0].word)} and ${quote(used[1].word)} are your most common filler words.`;
  else first = `${quote(used[0].word)} is ${used[0].percent}% of your filler words.`;
  first = first.charAt(0) === "\u201c" ? first.charAt(0) + first.charAt(1).toUpperCase() + first.slice(2) : first;

  if (totalBefore === null) return first;
  const diff = comparableTotal - totalBefore;
  const second = diff === 0 ? "The same number as your last take." : diff < 0 ? `${-diff} fewer than your last take.` : `${diff} more than your last take.`;
  return `${first} ${second}`;
}

// M4, most-used filler: the one-line summary the breakdown above expands ("“Um” made up 70% of your filler
// words."), shown under the Filler words dial and in the report. Same grouping, the top row.
// Only said when it's clearly true:
// - at least PERCENT_MIN fillers (the breakdown shows no percentages below that either, so the two agree);
// - the top word is at least half of them AND at least twice the next word, so 3 "um" + 2 "uh" says nothing.
export const DOMINANT_SHARE = 0.5;
export const DOMINANT_LEAD = 2;

export type TopFiller = { word: string; count: number; total: number; percent: number; all: boolean; sentence: string };

export function topFiller(fillers: FillerHit[]): TopFiller | null {
  const ranked = [...counts(fillers).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = ranked.reduce((a, [, n]) => a + n, 0);
  if (total < PERCENT_MIN) return null;
  const [word, count] = ranked[0];
  const next = ranked[1]?.[1] ?? 0;
  if (count / total < DOMINANT_SHARE || count < DOMINANT_LEAD * next) return null;
  const percent = Math.round((count / total) * 100); // the same rounding as the breakdown's rows
  const all = count === total;
  const Word = `\u201c${word.charAt(0).toUpperCase()}${word.slice(1)}\u201d`;
  const sentence = all ? `Every filler word was ${quote(word)}.` : `${Word} made up ${percent}% of your filler words.`;
  return { word, count, total, percent, all, sentence };
}
