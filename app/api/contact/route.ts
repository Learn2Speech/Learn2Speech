// Feedback from the Contact page: checks who's sending, runs the free junk check and the Claude check (junk and
// topic), saves it (server-only table), then emails the real ones to the team inbox with Reply going back to the
// sender. Junk is saved with junk = true and not emailed, so a wrong guess can still be found later.
// The subject decides what happens in Gmail: AUTO-ANSWER gets a fixed template from docs/gmail-auto-reply.gs,
// ACTION NEEDED alerts the team. Anything unsigned (no secret set) is ACTION NEEDED.
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { DAILY_FEEDBACK_LIMIT, FEEDBACK_KINDS, MAX_MESSAGE_LENGTH, quickFeedbackProblem } from "@/lib/contact/quick-check";
import { sortFeedback } from "@/lib/contact/classify-feedback";
import { signReply, TOPICS } from "@/lib/contact/topics";
import { sendEmail, siteUrl, TEAM_INBOX } from "@/lib/email/send-email";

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
  // The row is added FIRST and then counted, so many messages sent at once can't all read "0 sent today" and each
  // cost a Claude check and an email (same pattern as the analyze route's daily limit).
  const { data: row, error } = await admin.from("feedback").insert({ user_id: user.id, kind, message }).select("id").single();
  if (error || !row) return fail("Couldn't send it. Please try again, or email us.", 500);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await admin.from("feedback").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if (countError || count === null || count > DAILY_FEEDBACK_LIMIT) {
    await admin.from("feedback").delete().eq("id", row.id);
    return countError || count === null
      ? fail("Couldn't send it. Please try again, or email us.", 500)
      : fail("You've sent 5 messages today. Please try again tomorrow, or email us.", 429);
  }

  const { junk, topic } = await sortFeedback(kind, message);
  const { error: sortError } = await admin.from("feedback").update({ junk, topic }).eq("id", row.id);
  if (sortError) console.error(`Saving a message's topic failed: ${sortError.message}`); // the message itself is saved
  if (junk) return fail("That doesn't look like a message for our team. Tell us what you liked, what went wrong, or what you'd change.", 422);

  const { label, reply } = TOPICS[topic];
  const signature = reply === "auto" && user.email ? signReply(row.id, topic, user.email) : null;
  const sent = await sendEmail(TEAM_INBOX, `${signature ? "AUTO-ANSWER" : "ACTION NEEDED"}: Learn2Speech ${label} #${row.id.slice(0, 8)}`,
    `${message}\n\n---\nType: ${kind}\nTopic: ${label}\nFrom: ${user.email ?? "unknown"}\nSent: ${new Date().toUTCString()}\nReply to this email to answer them.\n${siteUrl()}`,
    user.email,
    signature ? { "X-L2S-Id": row.id, "X-L2S-Topic": topic, "X-L2S-Signature": signature } : undefined);
  if (sent) await admin.from("feedback").update({ emailed: true }).eq("id", row.id);
  return Response.json({ ok: true });
}
