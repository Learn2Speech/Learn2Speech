// Resumable upload of a recording to Supabase Storage (its TUS protocol: the file goes up in 6 MB pieces, and
// after a dropped connection the upload carries on from the last piece the server confirmed). Used by
// lib/upload-recording.ts for both Upload and Record.
//
// How resuming works:
// - Short drops are retried by themselves (RETRY_DELAYS) from where they stopped.
// - If it still fails, the page says how far it got. The unfinished upload's address is remembered in this
//   browser (tus-js-client keeps it in localStorage, keyed by the file's name, size, type and date), so
//   pressing Get feedback again with the same file continues instead of starting over. It's removed when the
//   upload finishes.
// - An earlier upload is only continued if it's in the current user's own folder (a different account on the
//   same browser starts fresh) and less than 23 hours old (Supabase drops unfinished uploads after 24).
// - If the resumable route refuses before any of the file was sent (an outage, an old browser), it falls back
//   to the ordinary one-request upload, so uploading never gets worse than before.
// The recording's row is only made after the whole file is stored, so an interrupted upload leaves no row.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DetailedError, Upload, type PreviousUpload } from "tus-js-client";

const CHUNK = 6 * 1024 * 1024; // Supabase requires exactly 6 MB pieces
const RETRY_DELAYS = [0, 1000, 3000, 5000, 10_000, 20_000];
const MAX_AGE_MS = 23 * 60 * 60 * 1000;

// The earlier unfinished upload of this file that may be continued, if any (newest first).
export function pickPrevious(previous: PreviousUpload[], userId: string, now: number): PreviousUpload | null {
  return previous
    .filter((p) => typeof p.metadata?.objectName === "string" && p.metadata.objectName.startsWith(`${userId}/`)
      && p.metadata.bucketName === "recordings"
      && now - Date.parse(p.creationTime) < MAX_AGE_MS)
    .sort((a, b) => Date.parse(b.creationTime) - Date.parse(a.creationTime))[0] ?? null;
}

export class UploadStoppedError extends Error {
  constructor(readonly percent: number) {
    super(percent > 0
      ? `The upload stopped at ${percent}%. Check your connection and press Get feedback again: it will carry on from there.`
      : "The upload didn't go through. Check your connection and try again.");
    this.name = "UploadStoppedError";
  }
}

// Stores `file` at `address` (or continues an earlier upload of it, at that upload's address). Returns the
// address the file ended up at.
export async function uploadResumable(supabase: SupabaseClient, file: File, address: string, userId: string,
  onProgress?: (fraction: number) => void): Promise<string> {
  const token = async () => (await supabase.auth.getSession()).data.session?.access_token ?? "";
  let sent = 0;
  const upload = new Upload(file, {
    endpoint: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable`,
    retryDelays: RETRY_DELAYS,
    chunkSize: CHUNK,
    uploadDataDuringCreation: true,
    removeFingerprintOnSuccess: true,
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", "x-upsert": "false" },
    metadata: { bucketName: "recordings", objectName: address, contentType: file.type, cacheControl: "3600" },
    // a fresh login token on every request, so a long upload survives the token being renewed
    onBeforeRequest: async (req) => { req.setHeader("Authorization", `Bearer ${await token()}`); },
    onProgress: (bytes, total) => { sent = bytes; onProgress?.(total ? bytes / total : 0); },
  });

  const previous = pickPrevious(await upload.findPreviousUploads(), userId, Date.now());
  const target = previous ? previous.metadata.objectName : address;
  if (previous) upload.resumeFromPreviousUpload(previous);

  try {
    await new Promise<void>((resolve, reject) => {
      upload.options.onSuccess = () => resolve();
      upload.options.onError = (err) => reject(err);
      upload.start();
    });
    return target;
  } catch (err) {
    const status = err instanceof DetailedError ? err.originalResponse?.getStatus() ?? 0 : 0;
    // refused outright before anything was sent (not a dropped connection): use the ordinary upload
    if (sent === 0 && status >= 400 && status !== 401 && status !== 403 && status !== 413) {
      void upload.abort(true).catch(() => {}); // forget the failed attempt
      const { error } = await supabase.storage.from("recordings").upload(address, file);
      if (error) throw new Error("Upload failed. Please try again.");
      return address;
    }
    if (status === 413) throw new Error("This file is too big to upload. The limit is 50 MB.");
    if (status === 401 || status === 403) throw new Error("Your login has expired. Log in again, then try once more.");
    throw new UploadStoppedError(Math.floor((sent / file.size) * 100));
  }
}
