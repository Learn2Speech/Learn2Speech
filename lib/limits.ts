// Everything that keeps the app free to run. Each analysis is a paid transcription plus a paid Claude call.
// The two app-wide limits can be changed in Vercel's settings without touching code.

export const USER_DAILY_LIMIT = 20; // analyses per person per 24 hours
export const NEW_ACCOUNT_LIMIT = 5; // ...but only this many during an account's first 24 hours
const DAY_MS = 24 * 60 * 60 * 1000;

// This person's limit: smaller on an account's first day, so freshly made accounts can't use up the shared
// daily limit. A missing or unreadable creation time gets the normal limit (never locks a real user out).
export function userLimit(createdAt: string | null | undefined, now = Date.now()): number {
  const made = createdAt ? new Date(createdAt).getTime() : NaN;
  return Number.isFinite(made) && now - made < DAY_MS ? NEW_ACCOUNT_LIMIT : USER_DAILY_LIMIT;
}
export const MAX_AUDIO_MS = 10 * 60 * 1000; // only this much of a recording is transcribed (and billed)

function fromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : fallback; // 0 switches analysis off
}

// The two app-wide analysis limits, as set now (for the recap and the 80% warning)
export function appLimits(env = process.env) {
  return { daily: fromEnv(env.APP_DAILY_LIMIT, 200), monthly: fromEnv(env.APP_MONTHLY_LIMIT, 1500) };
}

// The first limit that has been passed, or null. The counts include the request being checked.
export function limitMessage(used: { user: number; today: number; month: number }, env = process.env, limit = USER_DAILY_LIMIT): string | null {
  if (used.user > limit) {
    return limit < USER_DAILY_LIMIT
      ? `New accounts get ${limit} analyses on their first day, and ${USER_DAILY_LIMIT} a day after that. Please try again later.`
      : "Daily analysis limit reached. Please try again tomorrow.";
  }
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
// createdAt: when the account was made, for the first-day limit (userLimit).
export function usageLeft(used: { user: number; today: number; month: number }, oldest: string | null, env = process.env, createdAt?: string | null, now = Date.now()): UsageLeft {
  const limit = userLimit(createdAt, now);
  const left = Math.max(0, limit - used.user);
  const blocked = left === 0 ? "you"
    : used.month >= fromEnv(env.APP_MONTHLY_LIMIT, 1500) ? "app-month"
    : used.today >= fromEnv(env.APP_DAILY_LIMIT, 200) ? "app-day" : null;
  // the first run frees a place when it turns 24 hours old; on a first day, the bigger limit may come sooner
  const opens = [oldest && new Date(oldest).getTime() + DAY_MS, limit < USER_DAILY_LIMIT && createdAt && new Date(createdAt).getTime() + DAY_MS]
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t));
  const nextAt = blocked === "you" && opens.length ? new Date(Math.min(...opens)).toISOString() : null;
  return { limit, left, blocked, nextAt };
}
