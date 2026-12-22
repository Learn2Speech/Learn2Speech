// The weekly feedback recap, run by Vercel Cron on Mondays (vercel.json). Reads the feedback table, because junk
// and messages whose email failed never reach Gmail, and emails the team inbox. lib/contact/recap.ts writes it,
// with Claude's summary on top (lib/contact/summarize.ts). If the summary fails, the rest is still sent.
import { createAdminSupabase } from "@/lib/supabase-admin";
import { cronAuthorized } from "@/lib/cron-auth";
import { everyday, feedbackRecap, RECAP_DAYS } from "@/lib/contact/recap";
import { summarizeFeedback } from "@/lib/contact/summarize";
import { emailConfigured, sendEmail, TEAM_INBOX } from "@/lib/email/send-email";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !emailConfigured()) return Response.json({ error: "Not set up." }, { status: 503 });
  const now = new Date();
  // shortcut: Supabase returns at most 1000 rows, so counts stop there; page through when 30 days pass 1000 messages
  const { data, error } = await createAdminSupabase().from("feedback").select("id, user_id, topic, message, junk, emailed, created_at")
    .gte("created_at", new Date(now.getTime() - RECAP_DAYS * 86_400_000).toISOString()).order("created_at", { ascending: false });
  if (error) { console.error(`Feedback recap: reading failed: ${error.message}`); return Response.json({ error: "Failed." }, { status: 500 }); }
  const { subject, text } = feedbackRecap(data, now, await summarizeFeedback(everyday(data)));
  if (!(await sendEmail(TEAM_INBOX, subject, text))) return Response.json({ error: "Email failed." }, { status: 502 });
  return Response.json({ ok: true, messages: data.length });
}
