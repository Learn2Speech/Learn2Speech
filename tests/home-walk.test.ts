// The home page's sideways walk and its made-up card (lib/home). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { progressAt, rests, settleAt, wordsShown, type Stop } from "@/lib/home/walk";
import { EXAMPLE_TYPES, MAX_EXAMPLE_TOPIC, exampleCard } from "@/lib/home/example-card";
import { SPEECH_TYPES } from "@/lib/topic/speech-types";

const view = 1000;
const stops: Stop[] = [0, 1, 2, 3].map((i) => ({ start: i * 1600, width: i === 3 ? 1000 : 1600 }));
const at = rests(stops, view);

test("the walk starts at the very left and ends at the very right", () => {
  assert.equal(at[0], 0);
  assert.equal(at[3], 4800);
  assert.ok(at.every((x, i) => i === 0 || x > at[i - 1]));
});

test("progress is whole at a stop and in between on the way", () => {
  at.forEach((x, i) => assert.equal(progressAt(x, at), i));
  const half = progressAt((at[1] + at[2]) / 2, at);
  assert.ok(half > 1.49 && half < 1.51);
  assert.equal(progressAt(-50, at), 0);
  assert.equal(progressAt(99999, at), 3);
});

test("letting go moves on after a small push, and stays put after a nudge", () => {
  assert.equal(settleAt(1.05, 1, 4), 1);
  assert.equal(settleAt(1.3, 1, 4), 2);
  assert.equal(settleAt(0.7, 1, 4), 0);
  assert.equal(settleAt(3.4, 3, 4), 3);
});

test("words are fully shown at their stop and never at the same time as the next stop's", () => {
  stops.forEach((s, i) => assert.equal(wordsShown(at[i], s, view), 1));
  for (let left = 0; left <= at[3]; left += 20) {
    assert.ok(stops.filter((s) => wordsShown(left, s, view) > 0.15).length <= 1, `two stops' words at ${left}`);
  }
});

test("the made-up card uses the real pace targets and never more than a title's worth of typing", () => {
  for (const type of EXAMPLE_TYPES) {
    const card = exampleCard(type, "");
    assert.equal(card.title, SPEECH_TYPES[type].label);
    assert.equal(card.target, `${SPEECH_TYPES[type].pace.low} to ${SPEECH_TYPES[type].pace.high}`);
  }
  assert.equal(exampleCard("debate", "  Should   phones be banned? ").title, "Should phones be banned?");
  assert.equal(exampleCard("debate", "x".repeat(200)).title.length, MAX_EXAMPLE_TOPIC);
});
