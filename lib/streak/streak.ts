// Practice streak and weekly goal (History page). Pure functions, so tests can pin the time zone and "now".
//
// What counts as a practice: a finished recording (status "done") of at least 15 seconds that isn't a
// duplicate (the same audio uploaded again, lib/duplicates.ts). Failed, still-analyzing and deleted
// recordings don't count, so deleting a recording can shorten a streak. That's on purpose: the streak is
// read straight from History, needs no database change, and always matches what you can see there.
//
// Days are the user's OWN calendar days. The server runs in UTC, where an 8 pm practice in California is
// already "tomorrow", so these run in the browser with its time zone (components/streak/practice-streak.tsx).
import { duplicateIds } from "@/lib/duplicates";

export const MIN_PRACTICE_MS = 15_000;
export const DEFAULT_WEEKLY_GOAL = 3;
export const MIN_WEEKLY_GOAL = 1;
export const MAX_WEEKLY_GOAL = 14; // twice a day, every day

type Row = { id: string; size_bytes: number; duration_ms: number | null; created_at: string; status: string };

// The times of the recordings that count as practices (oldest or newest first doesn't matter).
export function practiceTimes(rows: Row[]): string[] {
  const duplicates = duplicateIds(rows);
  return rows
    .filter((row) => row.status === "done" && (row.duration_ms ?? 0) >= MIN_PRACTICE_MS && !duplicates.has(row.id))
    .map((row) => row.created_at);
}

// A goal saved in the account (user_metadata.weekly_goal) is only trusted if it's a whole number in range.
export function readGoal(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= MIN_WEEKLY_GOAL && value <= MAX_WEEKLY_GOAL
    ? value : DEFAULT_WEEKLY_GOAL;
}

// "2026-12-19" for this moment in that time zone (en-CA writes dates as year-month-day)
export function dayKey(time: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
}

// Calendar arithmetic on the day keys themselves, in UTC, so a daylight-saving change (a 23 or 25 hour day)
// can't skip or repeat a day.
const toUtc = (key: string) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (key: string, days: number) => fromUtc(toUtc(key) + days * 86_400_000);
const weekday = (key: string) => new Date(toUtc(key)).getUTCDay(); // 0 = Sunday

// firstDay: 0 = weeks start on Sunday, 1 = Monday (the user's locale decides, see weekStartDay)
export function weekStartKey(today: string, firstDay: number): string {
  return addDays(today, -((weekday(today) - firstDay + 7) % 7));
}

export type StreakSummary = {
  streak: number;          // days in a row, ending today, or yesterday if today has no practice yet
  practicedToday: boolean;
  best: number;            // longest run of days ever
  thisWeek: number;        // practices (not days) since the week started
  totalDays: number;       // days with any practice
};

// today: dayKey(now, timeZone), passed in so the page decides when "today" changes (at midnight)
export function summarize(times: string[], today: string, timeZone: string, firstDay: number): StreakSummary {
  const days = new Set(times.map((t) => dayKey(new Date(t), timeZone)));
  const practicedToday = days.has(today);

  // count back from today, or from yesterday so the streak doesn't read 0 before today is over
  let streak = 0;
  for (let day = practicedToday ? today : addDays(today, -1); days.has(day); day = addDays(day, -1)) streak++;

  let best = 0, run = 0, previous = "";
  for (const day of [...days].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }

  const weekStart = weekStartKey(today, firstDay);
  // a recording dated after today (a wrong clock) still only counts up to today
  const thisWeek = times.filter((t) => { const d = dayKey(new Date(t), timeZone); return d >= weekStart && d <= today; }).length;

  return { streak, practicedToday, best, thisWeek, totalDays: days.size };
}

// Which day the user's calendar starts the week on: Sunday in the US, Monday in most of Europe.
// Intl.Locale's week info isn't in every browser yet; without it, US English starts on Sunday, others Monday.
export function weekStartDay(language: string): number {
  try {
    const locale = new Intl.Locale(language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number };
    };
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    if (info && info.firstDay >= 1 && info.firstDay <= 7) return info.firstDay % 7; // Intl: 1 = Monday ... 7 = Sunday
  } catch { /* unknown language tag: fall through */ }
  return /^en(-US)?$/i.test(language) ? 0 : 1;
}
