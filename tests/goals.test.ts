// Personal goals (lib/goals/goals.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkGoals, describeGoals, hasGoals, NO_GOALS, parseGoalsInput, readGoals, type Goals } from "@/lib/goals/goals";
import type { SpeechMetrics } from "@/lib/metrics/types";

const metrics = (wpm: number, fillers: number, pauses: number): SpeechMetrics =>
  ({ wordsPerMinute: wpm, fillerCount: fillers, fillers: [], pauses: Array.from({ length: pauses }, () => ({ startMs: 0, durationMs: 1500 })) });
const goals: Goals = { pace: { low: 130, high: 150 }, maxFillers: 3, maxPauses: 4 };
const input = (paceLow = "", paceHigh = "", maxFillers = "", maxPauses = "") => ({ paceLow, paceHigh, maxFillers, maxPauses });

test("goals: saved values are checked again before use; anything odd means no goal", () => {
  assert.deepEqual(readGoals({ pace: { low: 130, high: 150 }, maxFillers: 3, maxPauses: 4 }), goals);
  assert.deepEqual(readGoals(undefined), NO_GOALS);
  assert.deepEqual(readGoals("130"), NO_GOALS);
  assert.equal(readGoals({ pace: { low: 5, high: 150 } }).pace, null);      // nonsense pace
  assert.equal(readGoals({ pace: { low: 140, high: 145 } }).pace, null);    // narrower than 10
  assert.equal(readGoals({ pace: { low: 150, high: 130 } }).pace, null);    // backwards
  assert.equal(readGoals({ pace: { low: 130.5, high: 150 } }).pace, null);  // not whole
  assert.equal(readGoals({ maxFillers: -1 }).maxFillers, null);
  assert.equal(readGoals({ maxFillers: 999 }).maxFillers, null);
  assert.equal(readGoals({ maxFillers: "3" }).maxFillers, null);
  assert.equal(readGoals({ maxFillers: Number.NaN }).maxFillers, null);
  assert.equal(readGoals({ maxPauses: 2.25 }).maxPauses, 2.3);
  assert.equal(hasGoals(NO_GOALS), false);
  assert.equal(hasGoals(readGoals({ maxPauses: 0 })), true); // 0 is a real goal: no long pauses at all
});

test("goals form: blank means no goal, and every mistake gets a message saying how to fix it", () => {
  assert.deepEqual(parseGoalsInput(input()), { goals: NO_GOALS });
  assert.deepEqual(parseGoalsInput(input("130", "150", "3", "4")), { goals });
  assert.deepEqual(parseGoalsInput(input("", "", "2,5", "")), { goals: { pace: null, maxFillers: 2.5, maxPauses: null } });
  for (const bad of [input("130"), input("130", "135"), input("5", "150"), input("130", "500"), input("130.5", "150"),
    input("", "", "-1"), input("", "", "abc"), input("", "", "", "31")]) {
    assert.ok("error" in parseGoalsInput(bad), JSON.stringify(bad));
  }
});

test("goals: hit or miss, judged on the same rounded rates the results show", () => {
  // 60 seconds, 140 wpm, 3 fillers, 2 pauses: everything met (3 a minute meets "3 or fewer")
  const ok = checkGoals(metrics(140, 3, 2), 60_000, goals);
  assert.deepEqual([ok.pace?.met, ok.fillers?.met, ok.pauses?.met], [true, true, true]);
  const slow = checkGoals(metrics(122, 5, 6), 60_000, goals);
  assert.equal(slow.pace?.detail, "8 too slow");
  assert.equal(slow.fillers?.detail, "Over by 2");
  assert.equal(slow.pauses?.met, false);
  assert.equal(checkGoals(metrics(170, 0, 0), 60_000, goals).pace?.detail, "20 too fast");
  // 3.04 a minute shows as 3, so it meets a goal of 3
  assert.equal(checkGoals(metrics(140, 76, 0), 1_500_000, goals).fillers?.met, true);
});

test("goals: a typed topic's own pace target wins; fillers and pauses still count; short takes aren't judged", () => {
  const debate = checkGoals(metrics(170, 1, 1), 60_000, goals, true);
  assert.equal(debate.pace?.met, null);
  assert.match(debate.pace!.detail, /own target/);
  assert.equal(debate.fillers?.met, true);
  const tiny = checkGoals(metrics(0, 1, 0), 0, goals);
  assert.deepEqual([tiny.pace?.met, tiny.fillers?.met], [null, null]);
  const none = checkGoals(metrics(140, 3, 2), 60_000, NO_GOALS);
  assert.deepEqual(none, { pace: null, fillers: null, pauses: null });
  assert.equal(describeGoals(goals), "130–150 words a minute, 3 or fewer filler words a minute, 4 or fewer long pauses a minute");
});
