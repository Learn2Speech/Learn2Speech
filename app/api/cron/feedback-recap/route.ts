// The weekly feedback recap, run by Vercel Cron on Mondays (vercel.json). Reads the feedback table, because junk
// and messages whose email failed never reach Gmail, and emails the team inbox. lib/contact/recap.ts writes it,
// with Claude's summary on top (lib/contact/summarize.ts). If the summary fails, the rest is still sent.
import { createAdminSupabase } from "@/lib/supabase-admin";
import { cronAuthorized } from "@/lib/cron-auth";
import { everyday, feedbackRecap, RECAP_DAYS } from "@/lib/contact/recap";
import { summarizeFeedback } from "@/lib/contact/summarize";
import { emailConfigured, sendEmail, TEAM_INBOX } from "@/lib/email/send-email";
import { appLimits } from "@/lib/limits";
import { appLimits as qaAppLimits } from "@/lib/qa/limits";
import { usageSection } from "@/lib/usage/usage-report";
import type { SupabaseClient } from "@supabase/supabase-js";

// Counts from the server-only usage logs, for the usage section. Null if any count fails (the recap still goes).
async function usageCounts(admin: SupabaseClient, now: Date) {
  const since = (hours: number) => new Date(now.getTime() - hours * 3600_000).toISOString();
  const count = (table: string, hours: number, kind?: string) => {
    const q = admin.from(table).select("id", { count: "exact", head: true }).gte("created_at", since(hours));
    return kind ? q.eq("kind", kind) : q;
  };
  const results = await Promise.all([count("analysis_log", 7 * 24), count("analysis_log", 24), count("analysis_log", 30 * 24),
    count("qa_usage_log", 24, "answer"), count("qa_usage_log", 30 * 24, "answer")]);
  if (results.some((r) => r.error || r.count === null)) return null;
  const [week, today, month, answersToday, answersMonth] = results.map((r) => r.count!);
  return { used: { week, today, month }, qa: { answersToday, answersMonth } };
}

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !emailConfigured()) return Response.json({ error: "Not set up." }, { status: 503 });
  const now = new Date();
  // shortcut: Supabase returns at most 1000 rows, so counts stop there; page through when 30 days pass 1000 messages
  const admin = createAdminSupabase();
  const { data, error } = await admin.from("feedback").select("id, user_id, topic, message, junk, emailed, created_at")
    .gte("created_at", new Date(now.getTime() - RECAP_DAYS * 86_400_000).toISOString()).order("created_at", { ascending: false });
  if (error) { console.error(`Feedback recap: reading failed: ${error.message}`); return Response.json({ error: "Failed." }, { status: 500 }); }
  const { subject, text } = feedbackRecap(data, now, await summarizeFeedback(everyday(data)));
  const usage = await usageCounts(admin, now);
  const q = qaAppLimits();
  const usageText = usage ? usageSection(usage.used, appLimits(), usage.qa, { dailyAnswers: q.dailyAnswers, monthlyAnswers: q.monthlyAnswers }) : "Usage: couldn't be counted this week.";
  if (!(await sendEmail(TEAM_INBOX, subject, `${usageText}\n\n---\n\n${text}`))) return Response.json({ error: "Email failed." }, { status: 502 });
  return Response.json({ ok: true, messages: data.length });
}
