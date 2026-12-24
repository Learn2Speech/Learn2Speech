// Topic of the day (lib/daily/daily-topic.ts): local-calendar day numbers, a stable topic per day, which take
// counts, the streak, and a share grid that matches the results page. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DAILY_LINK, DAILY_TOPIC_COUNT, dailyStreak, dailyTopic, dayNumber, firstTakes, gridSquares, shareText } from "@/lib/daily/daily-topic";
import { TOPICS } from "@/lib/impromptu/topics";
import type { SpeechMetrics } from "@/lib/metrics/types";

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();

test("day numbers follow the local calendar, from day 1", () => {
  assert.equal(dayNumber(new Date(2026, 11, 24, 0, 0, 1)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 24, 23, 59, 59)), 1); // same day until local midnight
  assert.equal(dayNumber(new Date(2026, 11, 25, 0, 0, 1)), 2);
  assert.equal(dayNumber(new Date(2027, 0, 1, 9)), 9);
  assert.equal(dayNumber(new Date(2026, 11, 23, 12)), null); // before the start
  assert.equal(dayNumber("not a date"), null);
});

test("every one of the 50 topics comes up once every 50 days, neighbours differ", () => {
  assert.ok(TOPICS.length >= DAILY_TOPIC_COUNT);
  const seen = new Set(Array.from({ length: 50 }, (_, i) => dailyTopic(i + 1)));
  assert.equal(seen.size, 50);
  assert.equal(dailyTopic(51), dailyTopic(1));
  assert.notEqual(dailyTopic(2), dailyTopic(1));
});

test("only the first take on that day's topic counts; streak", () => {
  const t1 = dailyTopic(1), t2 = dailyTopic(2), t3 = dailyTopic(3);
  const takes = [
    { id: "b", topic: t1, created_at: local(2026, 12, 24, 18) },
    { id: "a", topic: t1, created_at: local(2026, 12, 24, 9) },
    { id: "x", topic: t2, created_at: local(2026, 12, 24, 10) }, // tomorrow's topic, today: practice
    { id: "c", topic: t2, created_at: local(2026, 12, 25, 8) },
    { id: "d", topic: t3, created_at: local(2026, 12, 26, 8) },
  ];
  const first = firstTakes(takes);
  assert.equal(first.get(1), "a");
  assert.equal(first.get(2), "c");
  assert.equal(dailyStreak(takes, 3), 3);
  assert.equal(dailyStreak(takes, 4), 3); // today not done yet: still counts up to yesterday
  assert.equal(dailyStreak(takes, 5), 0);
});

test("the grid uses the results page's ratings and never the words", () => {
  const metrics = { wordsPerMinute: 140, fillerCount: 4, pauses: [{}, {}, {}, {}, {}, {}, {}], speakingMs: 60_000 } as unknown as SpeechMetrics;
  const squares = gridSquares(metrics, 60_000, 60);
  assert.deepEqual(squares.map((s) => s.rating.tone), ["good", "okay", "okay", "good"]);
  const text = shareText(14, squares);
  assert.equal(text, `L2S #14 · Pace 🟩 Fillers 🟨 Pauses 🟨 Time 🟩\n${DAILY_LINK}`);
  assert.equal(gridSquares(metrics, 30_000, 60)[3].rating.tone, "bad"); // half the time
});
