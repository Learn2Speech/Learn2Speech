// Practice streak and weekly goal (lib/streak/streak.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayKey, practiceTimes, readGoal, summarize, weekStartDay, weekStartKey } from "@/lib/streak/streak";

const LA = "America/Los_Angeles";
const SUN = 0, MON = 1;

test("streak: days are the user's own calendar days, not UTC", () => {
  // 8 pm Dec 18 in Los Angeles is already 04:00 Dec 19 in UTC
  assert.equal(dayKey(new Date("2026-12-19T04:00:00Z"), LA), "2026-12-18");
  assert.equal(dayKey(new Date("2026-12-19T04:00:00Z"), "UTC"), "2026-12-19");
  // evening practices on Dec 17 and Dec 18 (LA) make a 2-day streak on the evening of Dec 18
  const times = ["2026-12-18T04:30:00Z", "2026-12-19T04:00:00Z"];
  assert.equal(summarize(times, dayKey(new Date("2026-12-19T05:00:00Z"), LA), LA, SUN).streak, 2);
  // read in UTC those would look like Dec 18 and Dec 19, and an LA user would see the wrong "today"
});

test("streak: no practice yet today still shows yesterday's streak, a missed day ends it", () => {
  const times = ["2026-12-16T18:00:00Z", "2026-12-17T18:00:00Z", "2026-12-18T18:00:00Z"];
  const morning = summarize(times, dayKey(new Date("2026-12-19T08:00:00Z"), "UTC"), "UTC", SUN);
  assert.equal(morning.streak, 3);
  assert.equal(morning.practicedToday, false);
  const afterPractice = summarize([...times, "2026-12-19T09:00:00Z"], dayKey(new Date("2026-12-19T10:00:00Z"), "UTC"), "UTC", SUN);
  assert.equal(afterPractice.streak, 4);
  assert.equal(afterPractice.practicedToday, true);
  // skipped all of Dec 19: on Dec 20 the streak is over, but the best run is remembered
  const nextDay = summarize(times, dayKey(new Date("2026-12-20T08:00:00Z"), "UTC"), "UTC", SUN);
  assert.equal(nextDay.streak, 0);
  assert.equal(nextDay.best, 3);
});

test("streak: several practices on one day count once for the streak, every one for the week", () => {
  const times = ["2026-12-19T09:00:00Z", "2026-12-19T12:00:00Z", "2026-12-19T15:00:00Z"];
  const s = summarize(times, dayKey(new Date("2026-12-19T16:00:00Z"), "UTC"), "UTC", SUN);
  assert.equal(s.streak, 1);
  assert.equal(s.thisWeek, 3);
  assert.equal(s.totalDays, 1);
});

test("streak: best run is the longest ever, across month ends", () => {
  const times = ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-10", "2026-11-11"].map((d) => `${d}T12:00:00Z`);
  assert.equal(summarize(times, dayKey(new Date("2026-11-11T13:00:00Z"), "UTC"), "UTC", SUN).best, 4);
  assert.equal(summarize(times, dayKey(new Date("2026-11-11T13:00:00Z"), "UTC"), "UTC", SUN).streak, 2);
});

test("streak: daylight saving changes don't skip or repeat a day", () => {
  // US clocks went back on Nov 1 2026 (a 25-hour day in LA) and forward on Mar 8 2026
  assert.equal(addDays("2026-11-01", 1), "2026-11-02");
  assert.equal(addDays("2026-03-08", -1), "2026-03-07");
  const times = ["2026-10-31T19:00:00Z", "2026-11-01T19:00:00Z", "2026-11-02T19:00:00Z"]; // noon-ish in LA
  assert.equal(summarize(times, dayKey(new Date("2026-11-02T20:00:00Z"), LA), LA, SUN).streak, 3);
});

test("weekly goal: the week starts on the locale's first day", () => {
  // Saturday Dec 19 2026
  assert.equal(weekStartKey("2026-12-19", SUN), "2026-12-13");
  assert.equal(weekStartKey("2026-12-19", MON), "2026-12-14");
  // on the first day itself the week starts today
  assert.equal(weekStartKey("2026-12-13", SUN), "2026-12-13");
  assert.equal(weekStartKey("2026-12-13", MON), "2026-12-07");
  // Sunday-Dec-13 practice counts in a Sunday week but belongs to last week in a Monday week
  const times = ["2026-12-13T12:00:00Z", "2026-12-15T12:00:00Z"];
  assert.equal(summarize(times, dayKey(new Date("2026-12-19T12:00:00Z"), "UTC"), "UTC", SUN).thisWeek, 2);
  assert.equal(summarize(times, dayKey(new Date("2026-12-19T12:00:00Z"), "UTC"), "UTC", MON).thisWeek, 1);
  assert.equal(weekStartDay("en-US"), SUN);
  assert.equal(weekStartDay("de-DE"), MON);
  assert.equal(weekStartDay("not a language!"), MON);
});

test("practices: only finished, 15 seconds or longer, and not the same audio twice", () => {
  const row = (id: string, status: string, duration_ms: number | null, size_bytes = Number(id) * 100) =>
    ({ id, status, duration_ms, size_bytes, created_at: `2026-12-1${id}T12:00:00Z` });
  const rows = [
    row("1", "done", 60_000),
    row("2", "done", 14_999),        // too short
    row("3", "failed", 60_000),      // didn't finish
    row("4", "analyzing", null),     // not done yet
    row("5", "done", 15_000),        // exactly 15 s counts
    row("6", "done", 60_000, 100),   // the same audio as recording 1 uploaded again
  ];
  assert.deepEqual(practiceTimes(rows), ["2026-12-11T12:00:00Z", "2026-12-15T12:00:00Z"]);
});

test("weekly goal: a saved goal is only used when it's a whole number from 1 to 14", () => {
  assert.equal(readGoal(5), 5);
  assert.equal(readGoal(undefined), 3);
  assert.equal(readGoal(0), 3);
  assert.equal(readGoal(15), 3);
  assert.equal(readGoal(2.5), 3);
  assert.equal(readGoal("4"), 3);
});
