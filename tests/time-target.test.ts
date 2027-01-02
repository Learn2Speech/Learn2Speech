// Time vs target (lib/metrics/time-target.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { impromptuTime, lengthWords, scriptTime } from "@/lib/metrics/time-target";
import { rateTimeUse } from "@/lib/impromptu/topics";

test("impromptu: on time within 10%, otherwise the gap in words", () => {
  assert.equal(impromptuTime(110, 120)!.phrase, "on time");           // 8% under
  assert.equal(impromptuTime(132, 120)!.phrase, "on time");           // exactly 10% over
  assert.equal(impromptuTime(78, 120)!.phrase, "42 seconds under");
  assert.equal(impromptuTime(185, 120)!.phrase, "1 minute 5 seconds over");
  assert.equal(impromptuTime(78, 120)!.detail, "You spoke for 1:18 of a 2:00 target.");
  assert.equal(impromptuTime(115, 120)!.detail, "You spoke for 1:55 of a 2:00 target, within 10%.");
  // custom lengths (0:30 to 5:00): a 0:45 target, 4 s under is within 10%; 6 s isn't
  assert.equal(impromptuTime(41, 45)!.phrase, "on time");
  assert.equal(impromptuTime(39, 45)!.phrase, "6 seconds under");
  assert.equal(impromptuTime(10, 0), null);
});

test("impromptu: the rating is untouched; 13% under is still Strong but not on time", () => {
  assert.equal(rateTimeUse(104, 120), "strong");
  assert.equal(impromptuTime(104, 120)!.phrase, "16 seconds under");
});

test("script: on time anywhere inside the pace range, gap to the nearest end outside it", () => {
  // 280 words: 1:45 at 160, 2:20 at 120
  assert.equal(scriptTime(120, 280, 100)!.phrase, "on time");
  assert.equal(scriptTime(80, 280, 100)!.phrase, "25 seconds under");
  assert.equal(scriptTime(170, 280, 100)!.phrase, "30 seconds over");
  assert.equal(scriptTime(80, 280, 100)!.detail, "At 120 to 160 words a minute your script takes 1:45 to 2:20; you took 1:20.");
  assert.match(scriptTime(80, 280, 70)!.detail, /You skipped part of it/);
  assert.doesNotMatch(scriptTime(170, 280, 70)!.detail, /skipped/);    // skipping doesn't explain running over
  // a typed topic's pace range moves the window
  assert.equal(scriptTime(170, 280, 100, { low: 90, high: 130 })!.phrase, "on time");
  assert.equal(scriptTime(60, 20, 100), null);                         // too short to estimate
});

test("script: the gap matches the clock times shown", () => {
  // 100 words: 37.5 to 50 s, shown as 0:38 to 0:50
  assert.equal(scriptTime(37, 100, 100)!.phrase, "1 second under");   // shown as 0:37
  assert.equal(scriptTime(36, 100, 100)!.phrase, "2 seconds under");  // shown as 0:36
});

test("length words", () => {
  assert.equal(lengthWords(1), "1 second");
  assert.equal(lengthWords(-60), "1 minute");
  assert.equal(lengthWords(125), "2 minutes 5 seconds");
});
