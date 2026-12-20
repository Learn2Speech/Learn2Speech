// The daily practice-reminder job, run by Vercel Cron once a day (vercel.json). For everyone who turned
// reminders on (lib/reminders/reminders.ts decides who gets what): at most one email a week, only to
// confirmed addresses, with a one-click unsubscribe link and List-Unsubscribe headers.
// Only Vercel can run it: it must send "Authorization: Bearer <CRON_SECRET>", and CRON_SECRET must be set
// (16+ characters). Without the service key or email set up it does nothing.
import { timingSafeEqual } from "node:crypto";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { emailConfigured, sendEmail, siteUrl } from "@/lib/email/send-email";
import { MIN_PRACTICE_MS } from "@/lib/streak/streak";
import { decide, readReminders, readSent, reminderEmail } from "@/lib/reminders/reminders";
import { unsubscribeSecret, unsubscribeToken } from "@/lib/reminders/unsubscribe";

export const maxDuration = 60;
// Email costs and sender reputation: a hard cap per run (Resend's free plan allows 100 a day), sent slowly
// enough to stay under its rate limit. Anyone left over is picked up the next day (the cap keeps it weekly).
const MAX_PER_RUN = 80;
const GAP_MS = 600;
const LOOKBACK_DAYS = 8; // recent practice only matters up to the quiet period

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !emailConfigured()) return Response.json({ error: "Not set up." }, { status: 503 });
  const admin = createAdminSupabase();
  const now = new Date();
  const site = siteUrl();
  const secret = unsubscribeSecret();

  // 1) everyone who turned reminders on, with a confirmed email address
  type Person = { id: string; email: string; prefs: ReturnType<typeof readReminders>; sent: ReturnType<typeof readSent>; app: Record<string, unknown> };
  const people: Person[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) { console.error(`Reminders: listing users failed: ${error.message}`); return Response.json({ error: "Failed." }, { status: 500 }); }
    for (const user of data.users) {
      const prefs = readReminders(user.user_metadata?.reminders);
      if (!prefs.email || !user.email || !user.email_confirmed_at) continue;
      people.push({ id: user.id, email: user.email, prefs, sent: readSent(user.app_metadata?.reminders_sent), app: user.app_metadata ?? {} });
    }
    if (data.users.length < 1000) break;
  }

  // 2) their newest practice in the last few days (finished, 15 s or more)
  const since = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000).toISOString();
  const last = new Map<string, string>();
  for (let i = 0; i < people.length; i += 100) {
    const ids = people.slice(i, i + 100).map((p) => p.id);
    const { data, error } = await admin.from("recordings").select("user_id, created_at")
      .in("user_id", ids).eq("status", "done").gte("duration_ms", MIN_PRACTICE_MS).gte("created_at", since);
    if (error) { console.error(`Reminders: reading practice failed: ${error.message}`); return Response.json({ error: "Failed." }, { status: 500 }); }
    for (const row of data ?? []) {
      const prev = last.get(row.user_id);
      if (!prev || row.created_at > prev) last.set(row.user_id, row.created_at);
    }
  }

  // 3) send
  let sent = 0, skipped = 0, failed = 0;
  for (const person of people) {
    const decision = decide(person.prefs, person.sent, last.get(person.id) ?? null, now);
    if (!decision) { skipped++; continue; }
    if (sent + failed >= MAX_PER_RUN) break;
    const unsubscribeUrl = `${site}/unsubscribe?u=${person.id}&t=${unsubscribeToken(person.id, secret)}`;
    const oneClick = `${site}/api/reminders/unsubscribe?u=${person.id}&t=${unsubscribeToken(person.id, secret)}`;
    const { subject, text } = reminderEmail(decision, site, unsubscribeUrl);
    const ok = await sendEmail(person.email, subject, text, undefined, {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
    if (!ok) { failed++; continue; }
    sent++;
    // record it straight away, so a second run the same day can't send again
    const record = { last: now.toISOString(), speech: decision.kind === "speech" ? decision.speechDate : person.sent.speech };
    const { error } = await admin.auth.admin.updateUserById(person.id, { app_metadata: { ...person.app, reminders_sent: record } });
    if (error) console.error(`Reminders: saving sent state failed: ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, GAP_MS));
  }
  return Response.json({ optedIn: people.length, sent, skipped, failed });
}
