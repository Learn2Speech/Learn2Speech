// Progress page: compares recent takes with earlier ones and picks a best take. Plain code, no AI: instant,
// free, and the same answer every time. Pure functions, so tests can check every rule.
//
// Rules, and why:
// - Takes are split by kind (free practice, impromptu, script) and never mixed in one trend: each has its own
//   targets and difficulty, so a good script run after a hard impromptu one isn't "progress".
// - Fillers and long pauses are compared PER MINUTE (the same rates the results page rates), so a long speech
//   isn't punished for having more of them than a short one.
// - Pace is compared as the distance outside each take's own target range (a debate speech aims faster than a
//   toast), so "better" means closer to the target, not just slower.
// - Recent vs earlier: the last 5 takes against the 5 before them (fewer while there are fewer than 10), using
//   the median, so one odd take can't swing the result. At least 3 takes before any trend is shown.
// - Best take: only takes of 30 seconds or more, so a lucky 20-second clip can't win.
import type { SpeechMetrics } from "@/lib/metrics/types";
import { fillerScore, formatRate as rateText, rateMs } from "@/lib/metrics/filler-rate";
import { DEFAULT_PACE, speechTypeInfo, type PaceRange } from "@/lib/topic/speech-types";

export const MIN_TREND_MS = 15_000;  // the same minimum as the streak (lib/streak/streak.ts)
export const MIN_BEST_MS = 30_000;
export const MIN_TREND_TAKES = 3;
export const WINDOW = 5;

export type TakeKind = "practice" | "impromptu" | "script";
export const KIND_TITLES: Record<TakeKind, string> = { practice: "Practice runs", impromptu: "Impromptu", script: "Script runs" };
const KIND_NOUN: Record<TakeKind, string> = { practice: "practice take", impromptu: "impromptu take", script: "script take" };

export type Take = {
  id: string;
  name: string;
  createdAt: string;
  durationMs: number;
  metrics: SpeechMetrics;
  kind: TakeKind;
  pace: PaceRange; // this take's own target
  typedTopic?: boolean; // a typed topic or a picked kind of speech sets the pace target, so a personal pace goal doesn't apply (lib/goals)
};

// The row fields this needs (History's query has them all)
type Row = {
  id: string; original_name: string; created_at: string; status: string; duration_ms: number | null;
  metrics: SpeechMetrics | null; feedback: { script?: unknown; topic?: { speechType?: unknown } } | null;
};

// Turns finished recordings into takes. isImpromptu comes from lib/impromptu/topics.ts (impromptuFromRow).
export function toTakes(rows: Row[], isImpromptu: (row: Row) => boolean, skip: Set<string>): Take[] {
  const takes: Take[] = [];
  for (const row of rows) {
    if (row.status !== "done" || !row.metrics || skip.has(row.id)) continue;
    const durationMs = row.duration_ms ?? 0;
    // too short to measure the pace (wordsPerMinute 0) or to count at all
    if (durationMs < MIN_TREND_MS || !row.metrics.wordsPerMinute) continue;
    const kind: TakeKind = isImpromptu(row) ? "impromptu" : row.feedback?.script ? "script" : "practice";
    const pace = row.feedback?.topic ? speechTypeInfo(row.feedback.topic.speechType).pace : DEFAULT_PACE;
    takes.push({ id: row.id, name: row.original_name, createdAt: row.created_at, durationMs, metrics: row.metrics, kind, pace,
      typedTopic: kind !== "impromptu" && Boolean(row.feedback?.topic) });
  }
  return takes.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // oldest first
}

const minutes = (take: Take) => take.durationMs / 60_000;
// over the speaking span; a take under 30 seconds counts as 30 seconds (lib/metrics/filler-rate.ts)
export const fillerRate = (take: Take) => fillerScore(take.metrics.fillerCount, rateMs(take.metrics, take.durationMs)) ?? 0;
export const pauseRate = (take: Take) => take.metrics.pauses.length / minutes(take);
// how many words a minute outside the take's target range (0 = inside it)
export const offPace = (take: Take) => {
  const wpm = take.metrics.wordsPerMinute;
  return wpm < take.pace.low ? take.pace.low - wpm : wpm > take.pace.high ? wpm - take.pace.high : 0;
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
const oneDecimal = rateText; // "2.4", "3": one decimal, no trailing ".0" (lib/metrics/filler-rate.ts)

export type Direction = "better" | "worse" | "same";
export type MetricChange = { metric: "pace" | "fillers" | "pauses"; earlier: number; recent: number; direction: Direction; percent: number | null };

// A change only counts when it's big enough to be more than noise: at least this much a minute (or words a
// minute off pace) AND at least 10% of where it was.
const NOISE = { fillers: 0.3, pauses: 0.5, pace: 5 };

function change(metric: MetricChange["metric"], earlier: number, recent: number): MetricChange {
  const diff = recent - earlier;
  const big = Math.abs(diff) >= NOISE[metric] && (earlier === 0 || Math.abs(diff) / earlier >= 0.1);
  const direction: Direction = !big ? "same" : diff < 0 ? "better" : "worse"; // lower is better for all three
  return { metric, earlier, recent, direction, percent: earlier > 0 ? Math.round((Math.abs(diff) / earlier) * 100) : null };
}

export type Trend = { size: number; earlierTakes: Take[]; recentTakes: Take[]; changes: MetricChange[] };

// null until there are enough takes to compare
export function trend(takes: Take[]): Trend | null {
  if (takes.length < MIN_TREND_TAKES) return null;
  const size = Math.min(WINDOW, Math.floor(takes.length / 2));
  const recentTakes = takes.slice(-size), earlierTakes = takes.slice(-2 * size, -size);
  const both = (pick: (t: Take) => number) => [median(earlierTakes.map(pick)), median(recentTakes.map(pick))] as const;
  return {
    size, earlierTakes, recentTakes,
    changes: [change("fillers", ...both(fillerRate)), change("pace", ...both(offPace)), change("pauses", ...both(pauseRate))],
  };
}

// One sentence per change, in plain words with the real numbers
function sentence(c: MetricChange): string {
  if (c.metric === "pace") {
    if (c.direction === "better") return c.recent === 0
      ? `Your pace moved into the target range (it was ${Math.round(c.earlier)} words a minute outside it).`
      : `Your pace is closer to the target range: ${Math.round(c.recent)} words a minute outside it, down from ${Math.round(c.earlier)}.`;
    return c.earlier === 0
      ? `Your pace has drifted outside the target range, by ${Math.round(c.recent)} words a minute.`
      : `Your pace is further from the target range: ${Math.round(c.recent)} words a minute outside it, up from ${Math.round(c.earlier)}.`;
  }
  const name = c.metric === "fillers" ? "Filler words" : "Long pauses";
  const rates = `${oneDecimal(c.earlier)} to ${oneDecimal(c.recent)} a minute`;
  if (c.direction === "better") return c.recent === 0 ? `${name} are gone: down from ${oneDecimal(c.earlier)} a minute to none.` : `${name} are down ${c.percent}% (${rates}).`;
  return c.percent === null ? `${name} went up, from none to ${oneDecimal(c.recent)} a minute.` : `${name} are up ${c.percent}% (${rates}).`;
}

// One to three sentences: what the comparison covers and the biggest improvement, another improvement, and
// at most one thing to watch. Biggest = largest relative change.
export function summarySentences(t: Trend, kind: TakeKind): string[] {
  const span = t.size === 1 ? `your latest ${KIND_NOUN[kind]} with the one before` : `your last ${t.size} ${KIND_NOUN[kind]}s with the ${t.size} before`;
  const size = (c: MetricChange) => c.percent ?? 100;
  const better = t.changes.filter((c) => c.direction === "better").sort((a, b) => size(b) - size(a));
  const worse = t.changes.filter((c) => c.direction === "worse").sort((a, b) => size(b) - size(a));
  if (!better.length && !worse.length) {
    return [`Comparing ${span}: about the same on pace, filler words and long pauses.`, "Pick one tip from your latest feedback to try next time."];
  }
  // at most three sentences in all: the "Comparing" line plus two findings, and a worse one always gets a place
  const lines = [`Comparing ${span}.`, ...better.slice(0, worse.length ? 1 : 2).map(sentence)];
  if (worse.length) lines.push(`${sentence(worse[0])} That's the one to watch.`);
  return lines;
}

// Lower is better. Each part is 1 at the edge of "good" on the results page (lib/metrics/describe.ts):
// 2 fillers a minute, 4 long pauses a minute, 20 words a minute outside the pace range (PACE_MARGIN).
export function takeScore(take: Take): number {
  return fillerRate(take) / 2 + pauseRate(take) / 4 + offPace(take) / 20;
}

// The best take of one kind, or null while there are fewer than 2 takes long enough to judge.
export function bestTake(takes: Take[]): Take | null {
  const eligible = takes.filter((t) => t.durationMs >= MIN_BEST_MS);
  if (eligible.length < 2) return null;
  // ties go to the newer take (takes are oldest first, so "<=" keeps moving to the later one)
  return eligible.reduce((best, t) => (takeScore(t) <= takeScore(best) ? t : best));
}

export const formatRate = oneDecimal;
