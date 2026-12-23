// Server only: small checks the Q&A routes share. Reads go through the user's own Supabase client, so row level
// security decides what exists for them; writes go through the admin client afterwards.
import { impromptuFromRow } from "@/lib/impromptu/topics";
import { isDifficulty, type Question, type RoundRow } from "@/lib/qa/types";
import { cleanText, MAX_QUESTION_CHARS } from "@/lib/qa/validate";
import type { Recording } from "@/lib/recording-types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

// Q&A is offered on finished impromptu runs only: their topic comes from our own list, never typed text
export async function loadQaRecording(supabase: SupabaseClient, id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await supabase.from("recordings").select("id, status, topic, target_seconds, transcript").eq("id", id).maybeSingle();
  const row = data as Pick<Recording, "id" | "status" | "topic" | "target_seconds" | "transcript"> | null;
  const impromptu = row ? impromptuFromRow(row) : null;
  if (!row || row.status !== "done" || !impromptu || !row.transcript) return null;
  return { id: row.id, topic: impromptu.topic, speech: row.transcript.text };
}

// The saved questions, checked before use (the column is jsonb)
export function readQuestions(x: unknown): Question[] {
  if (!Array.isArray(x)) return [];
  return x.slice(0, 8).flatMap((q) => {
    const text = typeof q?.text === "string" ? cleanText(q.text).slice(0, MAX_QUESTION_CHARS) : "";
    const flagId = typeof q?.flagId === "string" && UUID.test(q.flagId) ? q.flagId : null;
    return text ? [{ text, flagId }] : [];
  });
}

export async function loadRound(supabase: SupabaseClient, roundId: string): Promise<RoundRow | null> {
  if (!UUID.test(roundId)) return null;
  const { data } = await supabase.from("qa_rounds").select("*").eq("id", roundId).maybeSingle();
  if (!data || !isDifficulty(data.difficulty)) return null;
  return { ...(data as RoundRow), questions: readQuestions(data.questions) };
}
