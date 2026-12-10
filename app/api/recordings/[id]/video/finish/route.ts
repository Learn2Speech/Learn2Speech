// Step 2 of a video upload: the file is in storage; now check what actually arrived before it counts.
//   - the file is at the exact path the server picked, under 50 MB, typed as MP4
//   - its first bytes really are an MP4, and its own header says it's 5 minutes or less
//   - the body-tracking data matches a strict format (lib/body/pose.ts) and the same length
// Only then is the tracking file saved (gzipped) and the recording marked as a video, by the server.
// Anything wrong: the uploaded file is deleted and the user is told what to fix.
import { gzipSync } from "node:zlib";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { poseTrackSchema } from "@/lib/body/pose";
import { POSE_MAX_TEXT, VIDEO_KEEP_DAYS, VIDEO_MAX_BYTES } from "@/lib/video/limits";
import { MAX_VIDEO_MS, UUID, fail, isConfirmed, mp4DurationMs, posePathFor, videoPathFor } from "@/lib/video/server-checks";

// read just the start of the file (the length is in the header the browser put at the front)
async function readStart(url: string, bytes: number): Promise<Uint8Array | null> {
  const response = await fetch(url, { headers: { Range: `bytes=0-${bytes - 1}` } });
  if (!response.ok || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < bytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(total, bytes));
  let at = 0;
  for (const c of chunks) { const part = c.subarray(0, out.length - at); out.set(part, at); at += part.length; if (at >= out.length) break; }
  return out;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return fail(404, "Recording not found.");
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Please log in first.");
  if (!isConfirmed(user)) return fail(403, "Please confirm your email before uploading a video.");

  const { data: row, error } = await supabase.from("recordings").select("id, status, video_path").eq("id", id).maybeSingle();
  if (error || !row) return fail(404, "Recording not found.");
  if (row.status !== "uploaded" || row.video_path) return fail(409, "This recording already has a video.");

  const admin = createAdminSupabase();
  const path = videoPathFor(user.id, id);
  const posePath = posePathFor(user.id, id);
  const reject = async (status: number, message: string) => {
    await admin.storage.from("videos").remove([path, posePath]);
    return fail(status, message);
  };

  // 1) the tracking data: size first (before parsing), then the strict format
  const raw = await request.text();
  if (raw.length > POSE_MAX_TEXT) return reject(413, "The body tracking data was too large. Please try again.");
  let parsed: unknown;
  try { parsed = (JSON.parse(raw) as { pose?: unknown }).pose; } catch { return reject(400, "Bad request."); }
  const pose = poseTrackSchema.safeParse(parsed);
  if (!pose.success) return reject(400, "The body tracking data didn't look right. Please try again.");

  // 2) the stored file: where the server said, the right size and type
  const { data: listed, error: listError } = await admin.storage.from("videos").list(user.id, { search: `${id}.mp4`, limit: 10 });
  const object = listed?.find((o) => o.name === `${id}.mp4`);
  if (listError || !object) return reject(400, "The video didn't finish uploading. Please try again.");
  const size = Number(object.metadata?.size ?? 0);
  if (!size || size > VIDEO_MAX_BYTES) return reject(413, "That video is too large. Videos can be up to 50 MB after shrinking.");
  if (object.metadata?.mimetype !== "video/mp4") return reject(400, "Only MP4 videos can be stored.");

  // 3) the real bytes: an MP4 whose own header says how long it is
  const { data: signed } = await admin.storage.from("videos").createSignedUrl(path, 60);
  const start = signed ? await readStart(signed.signedUrl, 64 * 1024) : null;
  const lengthMs = start ? mp4DurationMs(start) : null;
  if (lengthMs === null) return reject(400, "That file isn't a video we can use. Please try again.");
  if (lengthMs > MAX_VIDEO_MS + 2000) return reject(400, "Videos can be up to 5 minutes long.");
  if (Math.abs(lengthMs - pose.data.durationMs) > 2000) return reject(400, "The video and its body tracking don't match. Please try again.");

  // 4) save the tracking data (server-only write) and mark the recording as a video
  const { error: poseError } = await admin.storage.from("videos").upload(posePath, gzipSync(JSON.stringify(pose.data)), {
    contentType: "application/gzip", upsert: true,
  });
  if (poseError) {
    console.error("Saving body tracking failed", poseError.message);
    return reject(500, "Could not save the body tracking. Please try again.");
  }
  const expires = new Date(Date.now() + VIDEO_KEEP_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data: updated, error: updateError } = await admin.from("recordings")
    .update({ media_kind: "video", video_path: path, pose_path: posePath, video_size_bytes: size, video_expires_at: expires })
    .eq("id", id).eq("user_id", user.id).eq("status", "uploaded").is("video_path", null)
    .select("id");
  if (updateError || !updated?.length) {
    console.error("Marking the recording as a video failed", updateError?.message);
    return reject(500, "Could not save your video. Please try again.");
  }
  return Response.json({ ok: true });
}
