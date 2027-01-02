// Server only: small checks the Q&A routes share. Reads go through the user's own Supabase client, so row level
// security decides what exists for them; writes go through the admin client afterwards.
import { impromptuFromRow } from "@/lib/impromptu/topics";
import { readInterviewContext, type InterviewContext } from "@/lib/interview/bank";
import { isDifficulty, type Question, type RoundRow } from "@/lib/qa/types";
import { cleanText, MAX_QUESTION_CHARS } from "@/lib/qa/validate";
import type { Recording } from "@/lib/recording-types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export const MAX_TOPIC_CHARS = 200;

// Q&A is offered on every finished recording with words: impromptu runs (topic from our own list), and Record or
// Upload (the topic the person typed, which the topic check already passed, or none: the coach works it out from
// the speech). A typed topic is cleaned and capped, and the prompts treat it as data.
export async function loadQaRecording(supabase: SupabaseClient, id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await supabase.from("recordings").select("id, status, topic, target_seconds, transcript, feedback").eq("id", id).maybeSingle();
  const row = data as Pick<Recording, "id" | "status" | "topic" | "target_seconds" | "transcript" | "feedback"> | null;
  if (!row || row.status !== "done" || !row.transcript?.text?.trim()) return null;
  const typed = (row.feedback as { topic?: { topic?: unknown } } | null)?.topic?.topic;
  const topic = impromptuFromRow(row)?.topic ?? (typeof typed === "string" ? cleanText(typed).slice(0, MAX_TOPIC_CHARS) || null : null);
  return { id: row.id, topic, speech: row.transcript.text };
}

// What a round is about, for the answer route's coach. Both kinds are found only through the person's own client:
// a speech round needs their own finished recording (loadQaRecording, row level security), and an interview round
// was itself read through row level security (loadRound), so only its owner gets here. Anything else: null.
export type QaContext =
  | { kind: "speech"; recordingId: string; topic: string | null; speech: string }
  | { kind: "interview"; interview: InterviewContext };
export async function loadQaContext(supabase: SupabaseClient, round: RoundRow): Promise<QaContext | null> {
  const kind = round.kind ?? "speech";
  if (kind === "speech") {
    const recording = round.recording_id ? await loadQaRecording(supabase, round.recording_id) : null;
    return recording ? { kind, recordingId: recording.id, topic: recording.topic, speech: recording.speech } : null;
  }
  if (kind === "interview" && round.recording_id === null) {
    const interview = readInterviewContext(round.context);
    return interview ? { kind, interview } : null;
  }
  return null;
}

// Before migration 0019 runs, the kind and context columns don't exist (42703) and recording_id can't be empty
// (23502): interview practice then says it isn't open yet instead of failing oddly.
export const notMigrated = (code: string | undefined) => code === "42703" || code === "23502" || code === "PGRST204";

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
