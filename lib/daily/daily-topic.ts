// Topic of the day: everyone gets the same impromptu topic on the same calendar day, then can share a small score
// grid ("L2S #14 · Pace 🟩 Fillers 🟨 Pauses 🟩 Time 🟩"). Plain code, no AI and no database column:
// - The day number comes from the person's own calendar date, so it changes at their local midnight (like Wordle).
//   Day 1 is DAILY_START. Always call these in the browser: the server doesn't know the person's time zone.
// - The topic is picked from the first DAILY_TOPIC_COUNT topics of lib/impromptu/topics.ts, stepping by a fixed
//   stride so neighbouring days aren't neighbouring topics. Adding topics to the END of that list changes nothing
//   here; removing or reordering the first 50 would change past days, so don't.
// - Which take counts: the first finished recording of a day whose topic is that day's topic. Later ones that day
//   are practice. Worked out from the person's own recordings, so deleting the first take makes the next one count.
// - The grid's colours use the results page's own ratings (lib/metrics/describe.ts, rateTimeUse), so they always
//   agree. It never includes the transcript, audio, name or topic.
import { describeFillers, describePace, describePauses, type Rating } from "@/lib/metrics/describe";
import { rateMs } from "@/lib/metrics/filler-rate";
import type { SpeechMetrics } from "@/lib/metrics/types";
import { rateTimeUse, TOPICS } from "@/lib/impromptu/topics";

export const DAILY_START = { y: 2026, m: 12, d: 24 }; // day #1
export const DAILY_TOPIC_COUNT = 50;
const STRIDE = 17; // shares no factor with 50, so every topic comes up once every 50 days
export const DAILY_LENGTH = 60; // seconds: the same length for everyone, unless they change it
export const DAILY_LINK = "https://www.learn2speech.com/#today"; // the home page box: visitors see it without an account

const DAY_MS = 86_400_000;
const startUtc = Date.UTC(DAILY_START.y, DAILY_START.m - 1, DAILY_START.d);

// The day number for a moment, by the calendar date where the browser is. null before day 1.
export function dayNumber(at: Date | string | number): number | null {
  const t = new Date(at);
  if (Number.isNaN(t.getTime())) return null;
  const n = Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - startUtc) / DAY_MS) + 1;
  return n >= 1 ? n : null;
}

export function dailyTopic(day: number): string {
  return TOPICS[((day - 1) * STRIDE) % DAILY_TOPIC_COUNT];
}

// Topics that can ever be a daily topic (for the database lookup of someone's daily takes)
export const DAILY_TOPICS: readonly string[] = TOPICS.slice(0, DAILY_TOPIC_COUNT);

export type Take = { id: string; topic: string | null; created_at: string };

// For each day, the take that counts (the first one on that day's topic)
export function firstTakes(takes: Take[]): Map<number, string> {
  const first = new Map<number, string>();
  const sorted = [...takes].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  for (const take of sorted) {
    const day = dayNumber(take.created_at);
    if (day !== null && take.topic === dailyTopic(day) && !first.has(day)) first.set(day, take.id);
  }
  return first;
}

// Days in a row with a counted take, ending today (or yesterday, so the streak doesn't look lost before you've
// had the chance to do today's)
export function dailyStreak(takes: Take[], today: number): number {
  const days = firstTakes(takes);
  let day = days.has(today) ? today : today - 1, streak = 0;
  while (days.has(day)) { streak++; day--; }
  return streak;
}

export type Square = { label: "Pace" | "Fillers" | "Pauses" | "Time"; rating: Rating };
const EMOJI: Record<Rating["tone"], string> = { good: "🟩", okay: "🟨", bad: "🟥" };
const TIME_TONE = { strong: "good", okay: "okay", weak: "bad" } as const;
const TIME_LABEL = { strong: "On time", okay: "Close to the time", weak: "Off the time" } as const;

// The four squares, judged exactly like the results page judges an impromptu run
export function gridSquares(metrics: SpeechMetrics, durationMs: number, targetSeconds: number): Square[] {
  const time = rateTimeUse(durationMs / 1000, targetSeconds);
  return [
    { label: "Pace", rating: describePace(metrics.wordsPerMinute) },
    { label: "Fillers", rating: describeFillers(metrics.fillerCount, rateMs(metrics, durationMs)) },
    { label: "Pauses", rating: describePauses(metrics.pauses.length, durationMs) },
    { label: "Time", rating: { label: TIME_LABEL[time], tone: TIME_TONE[time] } },
  ];
}

export function shareText(day: number, squares: Square[]): string {
  return `L2S #${day} · ${squares.map((s) => `${s.label} ${EMOJI[s.rating.tone]}`).join(" ")}\n${DAILY_LINK}`;
}
