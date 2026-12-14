// Feedback from the Contact page: checks who's sending, runs the free junk check and the Claude check, saves it
// (table from migration 0015, server-only), then emails the real ones to the team inbox with Reply going back
// to the sender. Junk is saved with junk = true and not emailed, so a wrong guess can still be found later.
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { DAILY_FEEDBACK_LIMIT, FEEDBACK_KINDS, MAX_MESSAGE_LENGTH, quickFeedbackProblem } from "@/lib/contact/quick-check";
import { isJunkFeedback } from "@/lib/contact/classify-feedback";
import { sendEmail, siteUrl } from "@/lib/email/send-email";

const TEAM_INBOX = process.env.FEEDBACK_TO || "learn2speechteam@gmail.com";
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const { data: { user } } = await (await createServerSupabase()).auth.getUser();
  if (!user) return fail("Log in to send feedback from this page.", 401);

  let body: { kind?: unknown; message?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return fail("Something went wrong. Please try again.", 400);
  }
  const kind = FEEDBACK_KINDS.find((k) => k === body.kind);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!kind || !message || message.length > MAX_MESSAGE_LENGTH) return fail("Please pick a type and write a message.", 400);
  const problem = quickFeedbackProblem(message);
  if (problem) return fail(problem, 400);

  const admin = createAdminSupabase();
  // shortcut: count-then-insert can let a 6th message through if two arrive at the same instant; fine for a contact form
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await admin.from("feedback").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= DAILY_FEEDBACK_LIMIT) return fail("You've sent 5 messages today. Please try again tomorrow, or email us.", 429);

  const junk = await isJunkFeedback(kind, message);
  const { data: row, error } = await admin.from("feedback").insert({ user_id: user.id, kind, message, junk }).select("id").single();
  if (error || !row) return fail("Couldn't send it. Please try again, or email us.", 500);
  if (junk) return fail("That doesn't look like a message for our team. Tell us what you liked, what went wrong, or what you'd change.", 422);

  const sent = await sendEmail(TEAM_INBOX, `Learn2Speech ${kind.toLowerCase()} from ${user.email ?? "a user"}`,
    `${message}\n\n---\nType: ${kind}\nFrom: ${user.email ?? "unknown"}\nSent: ${new Date().toUTCString()}\nReply to this email to answer them.\n${siteUrl()}`,
    user.email);
  if (sent) await admin.from("feedback").update({ emailed: true }).eq("id", row.id);
  return Response.json({ ok: true });
}
