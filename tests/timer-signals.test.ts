// Speaker's time cards (lib/timer). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardSentence, defaultMarks, markLimits, moveMark, signalAt, stepMark, wrapUpWindow } from "@/lib/timer/signals";
import { elapsedMs, MAX_TIMER, MIN_TIMER, pause, PRESETS, start, STOPPED, TIMER_STEP } from "@/lib/timer/stopwatch";
import { MAX_LENGTH, MIN_LENGTH, LENGTH_STEP } from "@/lib/impromptu/topics";
import sitemap from "@/app/sitemap";

test("cards: nothing, then halfway, wrap up and time, each from its exact second", () => {
  assert.deepEqual(signalAt(0, 120), { card: null, word: "", left: 120 });
  assert.deepEqual(signalAt(59.999, 120), { card: null, word: "", left: 61 });
  assert.deepEqual(signalAt(60, 120), { card: "green", word: "Halfway", left: 60 });
  assert.equal(signalAt(89, 120).card, "green");
  assert.deepEqual(signalAt(90, 120), { card: "yellow", word: "Wrap up", left: 30 });
  assert.equal(signalAt(119.999, 120).card, "yellow");
  assert.deepEqual(signalAt(120, 120), { card: "red", word: "Time", left: 0 });
  assert.deepEqual(signalAt(132, 120), { card: "red", word: "Time", left: -12 });
});

test("usual marks: in order and before the end for every length either page offers", () => {
  const lengths: number[] = [];
  for (let s = MIN_LENGTH; s <= MAX_LENGTH; s += LENGTH_STEP) lengths.push(s);
  for (let s = MIN_TIMER; s <= MAX_TIMER; s += TIMER_STEP) lengths.push(s);
  for (const length of lengths) {
    const { green, yellow } = defaultMarks(length);
    assert.ok(green > 0 && green <= yellow && yellow < length, `length ${length}`);
    assert.equal(yellow, length - wrapUpWindow(length));
    assert.equal(signalAt(green, length).word, green < yellow ? "Halfway" : "Wrap up", `length ${length}`);
  }
});

test("the warning time is the one the Impromptu dial already used", () => {
  assert.deepEqual([30, 45, 60, 105, 120, 300].map(wrapUpWindow), [10, 10, 15, 15, 30, 30]);
});

test("a moved green mark doesn't call itself halfway", () => {
  assert.equal(signalAt(300, 420, { green: 300, yellow: 360 }).word, "Green");
  assert.equal(cardSentence("green", "Green"), "Green card.");
  assert.equal(cardSentence("green", "Halfway"), "Green card: halfway.");
  assert.equal(cardSentence("yellow", "Wrap up"), "Yellow card: wrap up.");
  assert.equal(cardSentence("red", "Time"), "Red card: time.");
});

test("choosing marks: 15-second steps, and green, yellow and the end stay in order", () => {
  assert.equal(stepMark(60, 1), 75);
  assert.equal(stepMark(60, -1), 45);
  assert.equal(stepMark(10, 1), 15);
  assert.equal(stepMark(10, -1), 0);
  const marks = defaultMarks(120); // green with 1:00 left, yellow with 0:30 left
  assert.deepEqual(markLimits(120, marks), { green: { min: 35, max: 115 }, yellow: { min: 5, max: 55 } });
  assert.deepEqual(moveMark(120, marks, "green", 75), { green: 45, yellow: 90 });
  assert.deepEqual(moveMark(120, marks, "green", 15), { green: 85, yellow: 90 }); // can't pass yellow
  assert.deepEqual(moveMark(120, marks, "green", 500), { green: 5, yellow: 90 });
  assert.deepEqual(moveMark(120, marks, "yellow", 0), { green: 60, yellow: 115 });
  assert.deepEqual(moveMark(120, marks, "yellow", 90), { green: 60, yellow: 65 }); // can't pass green
});

test("the clock counts from timestamps, through pauses and long gaps", () => {
  let watch = start(STOPPED, 1_000);
  assert.equal(elapsedMs(watch, 1_000), 0);
  assert.equal(elapsedMs(watch, 601_000), 600_000); // a tab that slept for ten minutes is still right
  watch = pause(watch, 11_000);
  assert.equal(elapsedMs(watch, 99_000), 10_000);
  watch = start(watch, 100_000);
  assert.equal(elapsedMs(watch, 105_000), 15_000);
  assert.deepEqual(start(watch, 200_000), watch); // already running
  assert.deepEqual(pause(STOPPED, 5), STOPPED);
  assert.equal(elapsedMs(start(STOPPED, 5_000), 4_000), 0); // the device's clock was set back
});

test("presets are lengths the stepper can reach, and the page is listed for search engines", () => {
  for (const s of PRESETS) assert.ok(s >= MIN_TIMER && s <= MAX_TIMER && s % TIMER_STEP === 0);
  assert.ok(sitemap().some((page) => page.url.endsWith("/timer")));
});

test("the timer is open without a login", async () => {
  const { config } = await import("@/proxy");
  assert.ok(!config.matcher.some((pattern) => pattern.startsWith("/timer")));
});
