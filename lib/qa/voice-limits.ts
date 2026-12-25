// Spend limits for the coach's natural voices (AssemblyAI text-to-speech, $15 per million characters). Each clip is
// one question, one reaction, one model answer or one voice preview: at most about 1,000 characters, usually 100 to
// 250, so one clip costs a fraction of a cent. Counted in qa_usage_log as kind "voice" (migration 0018).
// Replays are free: the browser keeps each clip for a day. Over a limit, the coach switches to the device's voice
// for the rest of the day; nothing breaks. 0 in Vercel's settings switches natural voices off.
//
// A round of 8 questions is about 20 clips (8 questions, 8 reactions, a few tries again and model answers), so 100 a
// person a day covers today's 3 rounds. The app-wide numbers cap the month at about 6,000 clips, roughly $25 at most.
export const QA_USER_DAILY_VOICE = 100;
const DEFAULTS = { QA_APP_DAILY_VOICE: 600, QA_APP_MONTHLY_VOICE: 6000 } as const;

type Env = Record<string, string | undefined>;
function fromEnv(env: Env, name: keyof typeof DEFAULTS): number {
  const value = env[name];
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : DEFAULTS[name];
}

export type VoiceUsed = { mine: number; today: number; month: number }; // counting the clip being made

export function voiceAllowed(used: VoiceUsed, env: Env = process.env): boolean {
  const daily = fromEnv(env, "QA_APP_DAILY_VOICE"), monthly = fromEnv(env, "QA_APP_MONTHLY_VOICE");
  return used.mine <= QA_USER_DAILY_VOICE && used.today <= daily && used.month <= monthly;
}
