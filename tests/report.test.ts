// Printable reports (lib/report/report.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { metricLines, weekReport, weekSentences } from "@/lib/report/report";
import { paceConsistency } from "@/lib/metrics/pace-consistency";
import { NO_GOALS } from "@/lib/goals/goals";
import { DEFAULT_PACE } from "@/lib/topic/speech-types";
import type { Take } from "@/lib/progress/progress";

const MIN = 60_000;
const take = (id: string, day: string, wpm: number, fillers: number, pauses: number, durationMs = MIN, extra: Partial<Take> = {}): Take => ({
  id, name: id, createdAt: `${day}T12:00:00Z`, durationMs, kind: "practice", pace: DEFAULT_PACE,
  metrics: { wordsPerMinute: wpm, fillerCount: fillers, fillers: [], pauses: Array.from({ length: pauses }, (_, i) => ({ startMs: i, durationMs: 1200 })) },
  ...extra,
});
const keyOf = (t: Take) => t.createdAt.slice(0, 10);

test("metric lines say the result, the rating and what it's judged against", () => {
  const lines = metricLines(take("a", "2026-12-21", 150, 3, 2, 2 * MIN).metrics, 2 * MIN, DEFAULT_PACE);
  assert.deepEqual(lines.map((l) => l.value), ["150 words a minute", "3 · 1.5 a minute", "2 · 1.0 a minute"]);
  assert.deepEqual(lines.map((l) => l.rating), ["Good pace", "Few fillers", "Steady flow"]);
  assert.equal(lines[0].target, "Target 120–160");
  assert.equal(metricLines(take("b", "2026-12-21", 0, 0, 0, 4000).metrics, 4000, DEFAULT_PACE)[0].value, "Too short to measure");
  // pace across the take: a fourth line when it could be measured, with the same rounded halves as the results page
  const words = Array.from({ length: 140 }, (_, i) => { const t = i < 68 ? i * 444 : 30_000 + (i - 68) * 316; return { text: "w", start: t, end: t + 250, confidence: 1 }; });
  const across = metricLines(take("c", "2026-12-21", 160, 0, 0).metrics, MIN, DEFAULT_PACE, paceConsistency(words, MIN))[3];
  assert.equal(across.label, "Pace across the take");
  assert.match(across.value, /^Sped up, about 1\d5|^Sped up, about 1\d0/);
  assert.equal(across.target, "Gap between fastest and slowest part: 25% of the average or less");
});

test("a week counts only its own 7 days and compares with the 7 before", () => {
  const takes = [
    take("old", "2026-12-01", 150, 9, 2),            // outside both weeks
    take("b1", "2026-12-09", 150, 6, 2), take("b2", "2026-12-14", 150, 6, 2), // the week before
    take("w1", "2026-12-15", 150, 2, 2), take("w2", "2026-12-21", 150, 3, 2, 2 * MIN),
  ];
  const r = weekReport(takes, "2026-12-15", "2026-12-21", "2026-12-08", keyOf, NO_GOALS);
  assert.deepEqual(r.rows.map((x) => x.take.id), ["w1", "w2"]);
  assert.equal(r.stats.takes, 2);
  assert.equal(r.before.takes, 2);
  assert.equal(r.goals, null);
  assert.match(r.sentences[0], /^2 practice runs this week, about 3 minutes/);
  assert.match(r.sentences[1], /filler words went down from 6\.0 to 1\.8 a minute/);
});

test("goals are counted per run, and a typed topic's pace isn't judged against a pace goal", () => {
  const goals = { pace: { low: 130, high: 140 }, maxFillers: 2, maxPauses: null };
  const takes = [take("a", "2026-12-20", 150, 1, 0), take("t", "2026-12-21", 150, 1, 0, MIN, { typedTopic: true })];
  const r = weekReport(takes, "2026-12-15", "2026-12-21", "2026-12-08", keyOf, goals);
  assert.deepEqual(r.rows.map((x) => [x.goalsMet, x.goalsJudged]), [[1, 2], [1, 1]]);
  assert.deepEqual(r.goals, { met: 2, judged: 3 });
});

test("the summary is plain and says when there's nothing to compare", () => {
  const empty = { takes: 0, totalMs: 0, wpm: null, fillersPerMin: null, pausesPerMin: null, offPace: null };
  assert.match(weekSentences(empty, empty)[0], /^No practice runs/);
  const one = { ...empty, takes: 1, totalMs: 30_000, wpm: 140, fillersPerMin: 2, pausesPerMin: 1, offPace: 0 };
  assert.deepEqual(weekSentences(one, empty), ["1 practice run this week, under a minute of speaking in total.", "There were no runs in the week before, so there is nothing to compare with yet."]);
  assert.match(weekSentences(one, { ...one, fillersPerMin: 2.1 })[1], /about the same/);
});
