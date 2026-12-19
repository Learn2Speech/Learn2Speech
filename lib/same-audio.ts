// Uploading the exact same audio again gives back the results it already has, instead of a fresh analysis.
// A fresh one would cost a daily analysis and still differ a little: the transcription service can hear an
// "um" one time and miss it the next, and Claude words its feedback anew each time.
// Only plain runs count (no topic, script, impromptu or redo on either side), since those change the feedback.
import type { CoachingFeedback } from "@/lib/feedback/types";
import type { createServerSupabase } from "@/lib/supabase-server";
import { impromptuFromRow } from "@/lib/impromptu/topics";

export const isPlainFeedback = (f: CoachingFeedback | null | undefined) =>
  !!f && !f.topic && !f.script && !f.impromptu && !f.redoOf;

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

// The finished results of a byte-for-byte identical earlier upload by the same user, or null. Uses the user's own
// login, so Row Level Security keeps both the lookup and the downloads to their own recordings.
export async function sameAudioResults(supabase: Supabase, row: { id: string; file_path: string; size_bytes: number }) {
  try {
    const { data: candidates } = await supabase.from("recordings").select("*")
      .eq("size_bytes", row.size_bytes).eq("status", "done").neq("id", row.id)
      .order("created_at", { ascending: false }).limit(3);
    const plain = (candidates ?? []).filter((c) => !impromptuFromRow(c) && isPlainFeedback(c.feedback) && c.transcript && c.metrics);
    if (plain.length === 0) return null;
    const bytes = async (path: string) => {
      const { data } = await supabase.storage.from("recordings").download(path);
      return data ? Buffer.from(await data.arrayBuffer()) : null;
    };
    const mine = await bytes(row.file_path);
    if (!mine) return null;
    for (const c of plain) {
      const theirs = await bytes(c.file_path);
      if (theirs && mine.equals(theirs)) {
        return { transcript: c.transcript, metrics: c.metrics, feedback: c.feedback as CoachingFeedback, duration_ms: c.duration_ms };
      }
    }
  } catch (err) {
    console.error("Same-audio check failed, analyzing normally", err); // never blocks a normal analysis
  }
  return null;
}
