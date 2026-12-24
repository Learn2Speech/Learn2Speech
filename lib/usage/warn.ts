// Server only. After an analysis is counted: if this run is the one that passes 80% of the app's daily or monthly
// limit, email the team (lib/usage/usage-report.ts). Runs after the response (next/server `after`), so it never
// slows an analysis down, and any failure here only logs.
import type { SupabaseClient } from "@supabase/supabase-js";
import { appLimits } from "@/lib/limits";
import { crossedLimit, warningEmail, warnPoint } from "@/lib/usage/usage-report";
import { emailConfigured, sendEmail, TEAM_INBOX } from "@/lib/email/send-email";

const NEAR = 10; // only look up this run's exact place when the counts are this close to the 80% mark

export async function warnIfLimitNear(admin: SupabaseClient, logRow: { id: string; created_at: string }, counts: { today: number; month: number }) {
  if (!emailConfigured()) return;
  const limits = appLimits();
  const near = (count: number, limit: number) => limit > 0 && count >= warnPoint(limit) && count < warnPoint(limit) + NEAR;
  if (!near(counts.today, limits.daily) && !near(counts.month, limits.monthly)) return;
  try {
    // this run's place in each window: rows made up to and including it (the counts above may include runs
    // that started a moment later, which is why the count alone can't decide)
    const place = async (hours: number) => {
      const { count, error } = await admin.from("analysis_log").select("id", { count: "exact", head: true })
        .gte("created_at", new Date(Date.parse(logRow.created_at) - hours * 3600_000).toISOString())
        .lte("created_at", logRow.created_at);
      return error ? null : count;
    };
    const [day, month] = await Promise.all([place(24), place(30 * 24)]);
    if (day === null || month === null) return;
    const which = crossedLimit({ day, month }, limits);
    if (!which) return;
    const { subject, text } = warningEmail(which, which === "day" ? day : month, which === "day" ? limits.daily : limits.monthly);
    if (!(await sendEmail(TEAM_INBOX, subject, text))) console.error("Usage warning email failed to send");
  } catch {
    console.error("Usage warning check failed");
  }
}
