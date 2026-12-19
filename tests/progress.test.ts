// Progress page rules (lib/progress/progress.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { bestTake, fillerRate, offPace, summarySentences, takeScore, toTakes, trend, type Take } from "@/lib/progress/progress";
import { DEFAULT_PACE } from "@/lib/topic/speech-types";

let n = 0;
// a take of `seconds` with `fillers` fillers and `pauses` long pauses at `wpm`
function take(seconds: number, fillers: number, wpm = 140, pauses = 0, kind: Take["kind"] = "practice"): Take {
  n++;
  return {
    id: String(n), name: `Take ${n}`, createdAt: new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString(), durationMs: seconds * 1000, kind,
    pace: DEFAULT_PACE,
    metrics: { wordsPerMinute: wpm, fillerCount: fillers, fillers: [], pauses: Array.from({ length: pauses }, () => ({ startMs: 0, durationMs: 1500 })) },
  };
}

test("progress: fillers are compared per minute, not as raw counts", () => {
  // 4 fillers in 4 minutes is fewer per minute than 2 fillers in 30 seconds
  assert.equal(fillerRate(take(240, 4)), 1);
  assert.equal(fillerRate(take(30, 2)), 4);
  const t = trend([take(30, 2), take(30, 2), take(240, 4), take(240, 4)])!;
  assert.equal(t.changes.find((c) => c.metric === "fillers")!.direction, "better");
});

test("progress: no trend before 3 takes; last 5 against the 5 before, fewer while there are fewer", () => {
  assert.equal(trend([take(60, 1), take(60, 1)]), null);
  assert.equal(trend([take(60, 1), take(60, 1), take(60, 1)])!.size, 1);
  assert.equal(trend(Array.from({ length: 7 }, () => take(60, 1)))!.size, 3);
  const twelve = Array.from({ length: 12 }, () => take(60, 1));
  const t = trend(twelve)!;
  assert.equal(t.size, 5);
  assert.deepEqual(t.recentTakes.map((x) => x.id), twelve.slice(7).map((x) => x.id));
  assert.deepEqual(t.earlierTakes.map((x) => x.id), twelve.slice(2, 7).map((x) => x.id));
});

test("progress: the median keeps one odd take from swinging the result", () => {
  // earlier: 3 a minute, recent: 1 a minute plus one bad take of 10 a minute
  const t = trend([take(60, 3), take(60, 3), take(60, 3), take(60, 1), take(60, 10), take(60, 1)])!;
  const fillers = t.changes.find((c) => c.metric === "fillers")!;
  assert.equal(fillers.recent, 1);
  assert.equal(fillers.direction, "better");
  assert.equal(fillers.percent, 67);
});

test("progress: tiny changes count as the same, not as better or worse", () => {
  const t = trend([take(60, 2), take(60, 2), take(60, 2), take(60, 2)].map((x, i) => (i >= 2 ? { ...x, durationMs: 62_000 } : x)))!;
  assert.ok(t.changes.every((c) => c.direction === "same"));
  assert.match(summarySentences(t, "practice")[0], /about the same/);
});

test("progress: pace counts as better when it gets closer to the take's own target", () => {
  const slow = take(60, 0, 100), inRange = take(60, 0, 130);
  assert.equal(offPace(slow), 20);
  assert.equal(offPace(inRange), 0);
  // a debate speech aims for 140 to 180, so 170 is inside its range
  assert.equal(offPace({ ...take(60, 0, 170), pace: { low: 140, high: 180 } }), 0);
  const t = trend([take(60, 0, 100), take(60, 0, 100), take(60, 0, 130), take(60, 0, 130)])!;
  const lines = summarySentences(t, "practice");
  assert.match(lines.join(" "), /moved into the target range/);
});

test("progress: at most three sentences, and something that got worse is always said", () => {
  // fillers and pace better, pauses worse
  const t = trend([take(60, 4, 100, 0), take(60, 4, 100, 0), take(60, 0, 140, 3), take(60, 0, 140, 3)])!;
  const lines = summarySentences(t, "impromptu");
  assert.ok(lines.length <= 3);
  assert.match(lines[0], /your last 2 impromptu takes with the 2 before/);
  assert.match(lines.at(-1)!, /Long pauses went up.*one to watch/);
});

test("best take: needs 2 takes of 30 seconds or more, and a short lucky clip can't win", () => {
  const fluke = take(20, 0, 140, 0);
  const okay = take(90, 3, 150, 2);
  assert.equal(bestTake([fluke, okay]), null); // only one take is long enough
  const better = take(120, 1, 140, 1);
  assert.equal(bestTake([fluke, okay, better])!.id, better.id);
  assert.ok(takeScore(better) < takeScore(okay));
});

test("takes: split by kind, unfinished and too-short runs left out, oldest first", () => {
  const metrics = { wordsPerMinute: 140, fillerCount: 1, fillers: [], pauses: [] };
  const row = (id: string, created_at: string, extra: object = {}) =>
    ({ id, original_name: id, created_at, status: "done", duration_ms: 60_000, metrics, feedback: null, ...extra });
  const takes = toTakes([
    row("b", "2026-12-02"), row("a", "2026-12-01"),
    row("imp", "2026-12-03"),
    row("script", "2026-12-04", { feedback: { script: {} } }),
    row("debate", "2026-12-05", { feedback: { topic: { speechType: "debate" } } }),
    row("short", "2026-12-06", { duration_ms: 10_000 }),
    row("failed", "2026-12-07", { status: "failed" }),
    row("dup", "2026-12-08"),
    row("nopace", "2026-12-09", { metrics: { ...metrics, wordsPerMinute: 0 } }),
  ], (r) => r.id === "imp", new Set(["dup"]));
  assert.deepEqual(takes.map((t) => `${t.id}:${t.kind}`), ["a:practice", "b:practice", "imp:impromptu", "script:script", "debate:practice"]);
  assert.deepEqual(takes.at(-1)!.pace, { low: 140, high: 180 });
});
