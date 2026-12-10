// Step 1 of a video upload: after its checks, the server picks the file's path and hands back a ONE-TIME
// upload link for exactly that path. Users can't upload to the videos bucket any other way (migration 0014
// gives them no upload rule), so every video goes through these checks:
//   logged in (checked with Supabase) -> confirmed email -> their own recording, still waiting, no video yet
//   -> size, length and type in range -> 5 an hour / 15 a day -> storage cap.
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { VIDEO_MAX_BYTES, VIDEO_MIN_SECONDS } from "@/lib/video/limits";
import { MAX_VIDEO_MS, UUID, checkVideoLimits, fail, isConfirmed, videoPathFor } from "@/lib/video/server-checks";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Recording not found.");
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Please log in first.");
  if (!isConfirmed(user)) return fail(403, "Please confirm your email before uploading a video.");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Video upload is not set up: missing SUPABASE_SERVICE_ROLE_KEY.");
    return fail(503, "Video isn't available right now. Please try again later.");
  }

  let body: { sizeBytes?: unknown; durationMs?: unknown; mime?: unknown } = {};
  try { body = (await request.json()) ?? {}; } catch { return fail(400, "Bad request."); }
  const { sizeBytes, durationMs, mime } = body;
  if (mime !== "video/mp4") return fail(400, "Only MP4 videos can be stored.");
  if (typeof sizeBytes !== "number" || !Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > VIDEO_MAX_BYTES) {
    return fail(413, "That video is too large. Videos can be up to 50 MB after shrinking.");
  }
  if (typeof durationMs !== "number" || !Number.isInteger(durationMs) || durationMs < VIDEO_MIN_SECONDS * 1000 || durationMs > MAX_VIDEO_MS + 2000) {
    return fail(400, "Videos can be 3 seconds to 5 minutes long.");
  }

  // Row Level Security only returns the row if it's this user's own
  const { data: row, error } = await supabase.from("recordings").select("id, status, video_path").eq("id", id).maybeSingle();
  if (error || !row) return fail(404, "Recording not found.");
  if (row.status !== "uploaded" || row.video_path) return fail(409, "This recording already has a video.");

  const admin = createAdminSupabase();
  const blocked = await checkVideoLimits(admin, user.id);
  if (blocked) return blocked;

  const path = videoPathFor(user.id, id);
  // a half-finished earlier try for this same recording may have left a file; clear it so the link works
  await admin.storage.from("videos").remove([path]);
  const { data: link, error: linkError } = await admin.storage.from("videos").createSignedUploadUrl(path);
  if (linkError || !link) {
    console.error("Could not create a video upload link", linkError?.message);
    return fail(500, "Could not start the upload. Please try again.");
  }
  // the token only works for this one path, once; it's never logged
  return Response.json({ path, token: link.token });
}
