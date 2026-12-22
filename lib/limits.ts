// Everything that keeps the app free to run. Each analysis is a paid transcription plus a paid Claude call.
// The two app-wide limits can be changed in Vercel's settings without touching code.

export const USER_DAILY_LIMIT = 20; // analyses per person per 24 hours
export const MAX_AUDIO_MS = 10 * 60 * 1000; // only this much of a recording is transcribed (and billed)

function fromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : fallback; // 0 switches analysis off
}

// The first limit that has been passed, or null. The counts include the request being checked.
export function limitMessage(used: { user: number; today: number; month: number }, env = process.env): string | null {
  if (used.user > USER_DAILY_LIMIT) return "Daily analysis limit reached. Please try again tomorrow.";
  if (used.today > fromEnv(env.APP_DAILY_LIMIT, 200)) return "Learn2Speech has reached today's free limit. Please try again tomorrow.";
  if (used.month > fromEnv(env.APP_MONTHLY_LIMIT, 1500)) return "Learn2Speech has reached its free limit for this month. Please try again in a few days.";
  return null;
}

export type UsageLeft = {
  limit: number;
  left: number; // this person's runs left
  blocked: "you" | "app-day" | "app-month" | null; // which limit stops the next run
  nextAt: string | null; // "you" only: when the oldest run turns 24 hours old and frees a place
};

// What the next run would hit (components/usage/runs-left.tsx). The counts are what's used so far, so unlike
// limitMessage they don't include a request being made: 20 used means 0 left.
export function usageLeft(used: { user: number; today: number; month: number }, oldest: string | null, env = process.env): UsageLeft {
  const left = Math.max(0, USER_DAILY_LIMIT - used.user);
  const blocked = left === 0 ? "you"
    : used.month >= fromEnv(env.APP_MONTHLY_LIMIT, 1500) ? "app-month"
    : used.today >= fromEnv(env.APP_DAILY_LIMIT, 200) ? "app-day" : null;
  const nextAt = blocked === "you" && oldest ? new Date(new Date(oldest).getTime() + 24 * 60 * 60 * 1000).toISOString() : null;
  return { limit: USER_DAILY_LIMIT, left, blocked, nextAt };
}
