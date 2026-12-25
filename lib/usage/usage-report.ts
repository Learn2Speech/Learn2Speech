// How much of the app-wide limits is used, for the team only: the Monday recap's usage section, the warning email
// when a limit passes 80%, and spotting a "no credit left" reply from AssemblyAI or Anthropic. Pure, so tests can
// check it. Counts only: never names, emails or anything a user wrote.

export const WARN_AT = 0.8;

export type UsageCounts = { week: number; today: number; month: number };
export type QaCounts = { answersToday: number; answersMonth: number };
export type Limits = { daily: number; monthly: number };
export type QaLimits = { dailyAnswers: number; monthlyAnswers: number };

const pct = (used: number, limit: number) => (limit > 0 ? Math.round((used / limit) * 100) : 100);
const line = (label: string, used: number, limit: number) =>
  `${label}: ${used} of ${limit}${limit > 0 ? ` (${pct(used, limit)}%)` : " (switched off)"}${limit > 0 && used >= limit * WARN_AT ? "  <- over 80%" : ""}`;

// The usage section of the Monday recap
export function usageSection(used: UsageCounts, limits: Limits, qa?: QaCounts, qaLimits?: QaLimits): string {
  const lines = [
    "Usage (analyses are paid: one transcription and one Claude call each)",
    "",
    `Analyses in the last 7 days: ${used.week}`,
    line("Analyses in the last 24 hours", used.today, limits.daily),
    line("Analyses in the last 30 days", used.month, limits.monthly),
  ];
  if (qa && qaLimits) {
    lines.push(line("Q&A answers in the last 24 hours", qa.answersToday, qaLimits.dailyAnswers));
    lines.push(line("Q&A answers in the last 30 days", qa.answersMonth, qaLimits.monthlyAnswers));
  }
  lines.push("", "Emergency stop: set APP_DAILY_LIMIT to 0 in Vercel, or change the default in lib/limits.ts and merge.");
  return lines.join("\n");
}

// The count at which a limit counts as 80% used (at least 1)
export const warnPoint = (limit: number) => Math.max(1, Math.ceil(limit * WARN_AT));

// Which limit, if any, this run is the one to pass 80% of. `position` is this run's place in the window
// (1 = the oldest), so exactly one run in a window gets it even when several arrive at once.
export function crossedLimit(position: { day: number; month: number }, limits: Limits): "day" | "month" | null {
  if (limits.daily > 0 && position.day === warnPoint(limits.daily)) return "day";
  if (limits.monthly > 0 && position.month === warnPoint(limits.monthly)) return "month";
  return null;
}

export function warningEmail(which: "day" | "month", used: number, limit: number): { subject: string; text: string } {
  const span = which === "day" ? "the last 24 hours" : "the last 30 days";
  return {
    subject: `Learn2Speech: ${pct(used, limit)}% of the ${which === "day" ? "daily" : "monthly"} analysis limit used`,
    text: [
      `${used} of ${limit} analyses were used in ${span}.`,
      `At ${limit}, new analyses stop until older ones leave the window. Recordings are still saved.`,
      "",
      "Check the AssemblyAI balance and the Anthropic spend limit.",
      "Emergency stop: set APP_DAILY_LIMIT to 0 in Vercel, or change the default in lib/limits.ts and merge.",
    ].join("\n"),
  };
}

// True when a failed reply from AssemblyAI or Anthropic says the account has no credit or a billing problem
export function outOfCredit(status: number, body: string): boolean {
  if (status === 402) return true; // Payment Required (Anthropic's billing_error)
  return status >= 400 && /billing|credit balance|insufficient (funds|balance|credit)|account balance|payment (required|method)|out of credits?/i.test(body);
}

export const PAUSED_MESSAGE = "Feedback is paused on our side for now. Your recording is saved: come back later and press Try again.";
