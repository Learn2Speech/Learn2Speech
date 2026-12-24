// The spend limits for Q&A practice. Every answer is a paid transcription plus a paid Claude call; every new round
// is one Claude call that writes the questions. Counted in qa_usage_log (migration 0017), which only the server can
// read or write, so deleting a recording doesn't give anything back.
//
// What uses what up:
// - A new round: 1 of today's rounds (Claude writes the questions). It only starts if the answers left cover it.
// - Each answer, and each "Try again": 1 answer.
// - "Practice flagged": answers only. No question call is made, so it uses no round.
// - Silence the browser catches: nothing (it is never sent).
// - An answer that comes back with no words: 1 answer (the transcription was paid for), but it doesn't use the retry.
// - Claude failing after the transcript is saved: the second try reuses the transcript and uses nothing.
//
// The app-wide limits can be changed in Vercel's settings without touching code. 0 switches Q&A off.
import { ROUND_SIZES, type RoundSize } from "@/lib/qa/types";

export const QA_USER_DAILY_ROUNDS = 3;
export const QA_USER_DAILY_ANSWERS = 20;
const DEFAULTS = { QA_APP_DAILY_ANSWERS: 200, QA_APP_MONTHLY_ANSWERS: 2000, QA_APP_DAILY_ROUNDS: 120 } as const;

type Env = Record<string, string | undefined>;
function fromEnv(env: Env, name: keyof typeof DEFAULTS): number {
  const value = env[name];
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : DEFAULTS[name];
}
export function appLimits(env: Env = process.env) {
  return {
    dailyAnswers: fromEnv(env, "QA_APP_DAILY_ANSWERS"),
    monthlyAnswers: fromEnv(env, "QA_APP_MONTHLY_ANSWERS"),
    dailyRounds: fromEnv(env, "QA_APP_DAILY_ROUNDS"),
  };
}
export const qaSwitchedOff = (env: Env = process.env) => {
  const a = appLimits(env);
  return a.dailyAnswers === 0 || a.monthlyAnswers === 0 || a.dailyRounds === 0;
};

// What has been used so far (not counting a request being made)
export type QaUsed = { myRounds: number; myAnswers: number; roundsToday: number; answersToday: number; answersMonth: number };

export type QaLeft = {
  roundsLeft: number;  // this person's new rounds left today
  answersLeft: number; // answers that can still be given (this person's, or fewer when the app is nearly at its limit)
  blocked: "off" | "app-answers" | "app-rounds" | null; // an app-wide reason, never other people's numbers
  sizes: RoundSize[];  // the round sizes that fit in answersLeft
};

export function qaLeft(used: QaUsed, env: Env = process.env): QaLeft {
  const app = appLimits(env);
  if (qaSwitchedOff(env)) return { roundsLeft: 0, answersLeft: 0, blocked: "off", sizes: [] };
  const appAnswersLeft = Math.max(0, Math.min(app.dailyAnswers - used.answersToday, app.monthlyAnswers - used.answersMonth));
  const answersLeft = Math.max(0, Math.min(QA_USER_DAILY_ANSWERS - used.myAnswers, appAnswersLeft));
  const appRoundsLeft = Math.max(0, app.dailyRounds - used.roundsToday);
  const roundsLeft = Math.max(0, Math.min(QA_USER_DAILY_ROUNDS - used.myRounds, appRoundsLeft));
  const blocked = appAnswersLeft === 0 ? "app-answers" : appRoundsLeft === 0 ? "app-rounds" : null;
  return { roundsLeft, answersLeft, blocked, sizes: sizesThatFit(answersLeft) };
}

export const sizesThatFit = (answersLeft: number): RoundSize[] => ROUND_SIZES.filter((n) => n <= answersLeft);

// The server's checks. The counts INCLUDE the row just reserved for this request (reserve first, then count, so
// many requests sent at once can't all read "0 used").
export function roundLimitMessage(used: { myRounds: number; roundsToday: number }, env: Env = process.env): string | null {
  if (qaSwitchedOff(env)) return "Q&A practice is switched off right now. Please try again later.";
  if (used.myRounds > QA_USER_DAILY_ROUNDS) return `You've used today's ${QA_USER_DAILY_ROUNDS} question rounds. You can still practice flagged questions.`;
  if (used.roundsToday > appLimits(env).dailyRounds) return "Learn2Speech has reached today's free limit for question rounds. Please try again tomorrow.";
  return null;
}
export function answerLimitMessage(used: { myAnswers: number; answersToday: number; answersMonth: number }, env: Env = process.env): string | null {
  if (qaSwitchedOff(env)) return "Q&A practice is switched off right now. Please try again later.";
  const app = appLimits(env);
  if (used.myAnswers > QA_USER_DAILY_ANSWERS) return `You've used today's ${QA_USER_DAILY_ANSWERS} answers. Please try again tomorrow.`;
  if (used.answersToday > app.dailyAnswers) return "Learn2Speech has reached today's free limit for answers. Please try again tomorrow.";
  if (used.answersMonth > app.monthlyAnswers) return "Learn2Speech has reached its free limit for answers this month. Please try again in a few days.";
  return null;
}

// How many answers one recording counts as. The browser records at a fixed low bitrate and the server refuses big
// files, but a file can still be squeezed to hold more minutes than the time limit. AssemblyAI reports the real
// length after transcribing (and billing) it, so an overlong clip counts as that many answers: the daily limits
// then cap the minutes paid for, not just the number of requests.
export function billableAnswers(durationMs: number, limitMs: number): number {
  return Math.max(1, Math.ceil(durationMs / limitMs));
}
