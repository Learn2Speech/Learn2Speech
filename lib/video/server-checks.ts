// Server only. The checks every video route shares. Nothing here trusts what the browser says:
// paths are built from the logged-in user and the recording id, the file's real bytes are read, and
// limits are counted in tables only the server can write.
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  FRAME_MAX_BYTES, FRAME_MAX_COUNT, VIDEO_MAX_SECONDS, VIDEO_MAX_STORED, VIDEO_MAX_STORED_BYTES, VIDEO_PER_DAY, VIDEO_PER_HOUR,
} from "./limits";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The only two paths a recording's video files can ever have (migration 0014 checks the same thing).
export const videoPathFor = (userId: string, id: string) => `${userId}/${id}.mp4`;
export const posePathFor = (userId: string, id: string) => `${userId}/${id}.pose.json.gz`;

// Video needs a confirmed email (Google sign-ins are confirmed), so throwaway accounts can't fill storage.
export const isConfirmed = (user: User) => Boolean(user.email_confirmed_at);

export const fail = (status: number, error: string) => Response.json({ error }, { status });

// Reads the start of an MP4 file: it must begin with an "ftyp" box, and its "moov" box (which the browser
// puts at the front) must say how long it is. Returns the length in ms, or null if it isn't a real MP4.
export function mp4DurationMs(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = (at: number) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
  const box = (at: number, end: number) => {
    if (at + 8 > end) return null;
    let size = view.getUint32(at);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) return null;
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    }
    if (size < header) return null;
    return { type: type(at + 4), size, body: at + header };
  };
  const first = box(0, bytes.length);
  if (!first || first.type !== "ftyp") return null;
  let at = first.size;
  while (at < bytes.length) {
    const b = box(at, bytes.length);
    if (!b) return null;
    if (b.type === "moov") {
      const mvhd = box(b.body, bytes.length);
      if (!mvhd || mvhd.type !== "mvhd") return null;
      const v = mvhd.body;
      if (v + 32 > bytes.length) return null;
      const version = bytes[v];
      const timescale = view.getUint32(version === 1 ? v + 20 : v + 12);
      const duration = version === 1 ? Number(view.getBigUint64(v + 24)) : view.getUint32(v + 16);
      if (!timescale) return null;
      return Math.round((duration / timescale) * 1000);
    }
    if (b.type === "mdat") return null; // the length info must come before the video data
    at += b.size;
  }
  return null;
}

// Still frames for Claude: at most 4 JPEGs, each under 150 KB, each with a time inside the video.
// Returns null when anything is off, so the route can refuse the request.
export function parseFrames(input: unknown, durationMs: number): { time: number; data: string }[] | null {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > FRAME_MAX_COUNT) return null;
  const out: { time: number; data: string }[] = [];
  for (const item of input) {
    const f = item as { time?: unknown; data?: unknown };
    if (typeof f !== "object" || f === null || typeof f.data !== "string" || typeof f.time !== "number") return null;
    if (!Number.isInteger(f.time) || f.time < 0 || f.time > durationMs + 1000) return null;
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(f.data);
    if (!match) return null;
    const bytes = Buffer.from(match[1], "base64");
    if (bytes.length === 0 || bytes.length > FRAME_MAX_BYTES) return null;
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null; // a real JPEG starts like this
    out.push({ time: f.time, data: match[1] });
  }
  return out;
}

// Upload limits (5 an hour, 15 a day) and the storage cap. The log row is added FIRST and then counted,
// so many requests at once can't all read "0 used" (same pattern as the analyze route's daily limit).
// Returns an error Response, or null when the upload may go ahead.
export async function checkVideoLimits(admin: SupabaseClient, userId: string): Promise<Response | null> {
  const { data: logRow, error: logError } = await admin.from("video_log").insert({ user_id: userId }).select("id").single();
  if (logError || !logRow) return fail(500, "Could not check your video limit. Please try again.");
  const undo = () => admin.from("video_log").delete().eq("id", logRow.id);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [hour, day] = await Promise.all([
    admin.from("video_log").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", hourAgo),
    admin.from("video_log").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayAgo),
  ]);
  if (hour.error || day.error) { await undo(); return fail(500, "Could not check your video limit. Please try again."); }
  if ((hour.count ?? 0) > VIDEO_PER_HOUR) { await undo(); return fail(429, `You can analyze ${VIDEO_PER_HOUR} videos an hour. Please try again later.`); }
  if ((day.count ?? 0) > VIDEO_PER_DAY) { await undo(); return fail(429, `You can analyze ${VIDEO_PER_DAY} videos a day. Please try again tomorrow.`); }

  const { data: stored, error: storedError } = await admin.from("recordings").select("video_size_bytes").eq("user_id", userId).not("video_path", "is", null);
  if (storedError) { await undo(); return fail(500, "Could not check your storage. Please try again."); }
  const bytes = (stored ?? []).reduce((sum, r) => sum + Number(r.video_size_bytes ?? 0), 0);
  if ((stored ?? []).length >= VIDEO_MAX_STORED || bytes >= VIDEO_MAX_STORED_BYTES) {
    await undo();
    return fail(409, "Your video storage is full. Delete an older video recording to add a new one.");
  }
  return null;
}

export const MAX_VIDEO_MS = VIDEO_MAX_SECONDS * 1000;
