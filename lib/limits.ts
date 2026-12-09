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
