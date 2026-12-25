// Server only: turns one spoken answer into text. The audio is never stored by us: it arrives in the request, is
// held in memory, and goes straight to AssemblyAI.
// 1. AssemblyAI's one-request transcriber (Sync): the transcript comes back in the same request, no waiting loop.
// 2. If that fails, their usual transcriber: the bytes are uploaded straight to AssemblyAI (no link to a stored
//    file), checked every second, and the transcript (with the uploaded audio) is deleted from AssemblyAI at the end
//    whatever happened.
// Sync needs "Data Controls: opted out of model training" on the AssemblyAI account for zero retention.
import { UserFacingError } from "@/lib/user-error";

export type ClipTranscript = { text: string; words: string[]; durationMs: number; via: "sync" | "async" };

const SYNC_URL = "https://sync.assemblyai.com/v1/transcribe";
const SYNC_MODEL = "universal-3-6-pro";
const API = "https://api.assemblyai.com/v2";
// Fillers are what we count, so the transcript must keep them. Sync has no switch for it; its docs say to ask.
const VERBATIM_PROMPT = "A student answering a question out loud. Transcribe verbatim. Preserve disfluencies and filler words such as um, uh, er and ah.";

function key(): string {
  const k = process.env.ASSEMBLYAI_API_KEY;
  if (!k) {
    console.error("ASSEMBLYAI_API_KEY is missing. Add it to .env.local");
    throw new UserFacingError("Transcription isn't available right now. Please try again later.");
  }
  return k;
}

export async function transcribeClip(audio: Blob, limitMs: number): Promise<ClipTranscript> {
  try {
    return await viaSync(audio);
  } catch (err) {
    console.error(`Q&A Sync transcription failed, trying the usual one: ${err instanceof Error ? err.message.slice(0, 200) : "unknown"}`);
  }
  return viaUpload(audio, limitMs);
}

async function viaSync(audio: Blob): Promise<ClipTranscript> {
  const form = new FormData();
  // config first, so transcription can start while the audio is still arriving (their docs)
  form.append("config", new Blob([JSON.stringify({ prompt: VERBATIM_PROMPT, language_codes: ["en"] })], { type: "application/json" }));
  form.append("audio", audio, audio.type.includes("mp4") ? "answer.m4a" : "answer.webm");
  const response = await fetch(SYNC_URL, {
    method: "POST",
    headers: { authorization: key(), "X-AAI-Model": SYNC_MODEL },
    body: form,
    // A 90-second clip comes back in about a second. If nothing has come back in 8, the usual transcriber
    // (about 5 seconds) is the faster way out.
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`status ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const data = await response.json() as { text?: string; words?: { text?: string }[]; audio_duration_ms?: number };
  const words = (data.words ?? []).map((w) => w.text ?? "").filter(Boolean);
  return { text: data.text ?? words.join(" "), words, durationMs: Math.max(0, Math.round(data.audio_duration_ms ?? 0)), via: "sync" };
}

async function viaUpload(audio: Blob, limitMs: number): Promise<ClipTranscript> {
  const k = key();
  const uploaded = await fetch(`${API}/upload`, {
    method: "POST",
    headers: { authorization: k, "content-type": "application/octet-stream" },
    body: audio,
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!uploaded?.ok) {
    console.error(`Q&A upload to AssemblyAI failed: ${uploaded?.status ?? "no response"}`);
    throw new UserFacingError("Transcription couldn't start. Please try again.");
  }
  const { upload_url } = await uploaded.json() as { upload_url: string };
  const submitted = await fetch(`${API}/transcript`, {
    method: "POST",
    headers: { authorization: k, "content-type": "application/json" },
    // disfluencies keeps "um" and "uh"; audio_end_at means nothing past the time limit is transcribed (or billed)
    body: JSON.stringify({ audio_url: upload_url, disfluencies: true, language_code: "en", language_detection: false, audio_end_at: limitMs }),
  }).catch(() => null);
  if (!submitted?.ok) {
    console.error(`Q&A transcription submit failed: ${submitted?.status ?? "no response"}`);
    throw new UserFacingError("Transcription couldn't start. Please try again.");
  }
  const { id } = await submitted.json() as { id: string };
  try {
    const started = Date.now();
    while (Date.now() - started < 60_000) {
      await new Promise((r) => setTimeout(r, 1000));
      const check = await fetch(`${API}/transcript/${id}`, { headers: { authorization: k } }).catch(() => null);
      if (!check?.ok) continue; // one failed check isn't the end; the time limit is
      const result = await check.json() as { status: string; text: string | null; words: { text: string }[] | null; audio_duration: number | null };
      if (result.status === "completed") {
        const words = (result.words ?? []).map((w) => w.text);
        return { text: result.text ?? "", words, durationMs: Math.round((result.audio_duration ?? 0) * 1000), via: "async" };
      }
      if (result.status === "error") throw new UserFacingError("Transcription failed. Please try again.");
    }
    throw new UserFacingError("Transcription took too long. Please try again.");
  } finally {
    // Privacy: delete their copy of the text and the uploaded audio, whatever happened
    await fetch(`${API}/transcript/${id}`, { method: "DELETE", headers: { authorization: k } })
      .then((r) => { if (!r.ok) console.error(`Deleting Q&A transcript from AssemblyAI failed: ${r.status}`); })
      .catch(() => console.error("Deleting Q&A transcript from AssemblyAI failed: no response"));
  }
}
