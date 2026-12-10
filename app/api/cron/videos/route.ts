// The daily video clean-up, run by Vercel Cron (vercel.json). Two jobs:
//   1. Warn: videos due for deletion within 7 days get one email (if email is set up, lib/email).
//      The results page shows the same date from 14 days before, email or not.
//   2. Delete: videos past their 90 days are removed from storage, with their body-tracking file.
//      The results (transcript, feedback, body-language notes) stay; only the playback goes.
// Only Vercel can run it: it must send "Authorization: Bearer <CRON_SECRET>", and CRON_SECRET must be set.
import { timingSafeEqual } from "node:crypto";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { emailConfigured, sendEmail, siteUrl } from "@/lib/email/send-email";
import { VIDEO_EMAIL_WARN_DAYS } from "@/lib/video/limits";

export const maxDuration = 60;
const BATCH = 100;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ error: "Not set up." }, { status: 503 });
  const admin = createAdminSupabase();
  const now = new Date();
  let warned = 0;
  let deleted = 0;

  // 1) warnings
  if (emailConfigured()) {
    const soon = new Date(now.getTime() + VIDEO_EMAIL_WARN_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const { data: due } = await admin.from("recordings")
      .select("id, user_id, original_name, created_at, video_expires_at")
      .not("video_path", "is", null).is("video_warned_at", null).lt("video_expires_at", soon).gt("video_expires_at", now.toISOString())
      .limit(BATCH);
    for (const row of due ?? []) {
      const { data: owner } = await admin.auth.admin.getUserById(row.user_id);
      const email = owner?.user?.email;
      if (!email) continue;
      const sent = await sendEmail(email, "Your Learn2Speech practice video will be deleted soon",
        `Hi,\n\nYour practice video "${row.original_name}" from ${longDate(row.created_at)} will be deleted on ${longDate(row.video_expires_at)}, ` +
        `90 days after you uploaded it. Your feedback and notes will stay.\n\n` +
        `To keep a copy, open it and choose "Download video" before then:\n${siteUrl()}/history/${row.id}\n\n` +
        `You're getting this because you uploaded a video to Learn2Speech.\n`);
      if (sent) {
        await admin.from("recordings").update({ video_warned_at: now.toISOString() }).eq("id", row.id);
        warned++;
      }
    }
  }

  // 2) deletions
  const { data: expired } = await admin.from("recordings")
    .select("id, video_path, pose_path")
    .not("video_path", "is", null).lt("video_expires_at", now.toISOString())
    .limit(BATCH);
  for (const row of expired ?? []) {
    const paths = [row.video_path, row.pose_path].filter((p): p is string => Boolean(p));
    const { error: removeError } = await admin.storage.from("videos").remove(paths);
    if (removeError) { console.error("Video clean-up: could not remove files for", row.id); continue; }
    await admin.from("recordings").update({ video_path: null, pose_path: null, video_deleted_at: now.toISOString() }).eq("id", row.id);
    deleted++;
  }

  return Response.json({ warned, deleted, emailOn: emailConfigured() });
}
