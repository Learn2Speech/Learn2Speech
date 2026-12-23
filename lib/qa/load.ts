// Server only: what the results page and the session page need about one recording's Q&A. Reads use the person's
// own client (row level security); only the usage count needs the admin client, and it returns counts left, never
// other people's numbers.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { readQuestions } from "@/lib/qa/server";
import { qaLeftFor } from "@/lib/qa/usage";
import type { QaLeft } from "@/lib/qa/limits";
import { isDifficulty, type AnswerRow, type FlagRow, type RoundRow } from "@/lib/qa/types";
import { readEvaluation } from "@/lib/qa/validate";

// counts that could not be read (or the tables are missing) show as "not available", never as "0 left"
const NONE: QaLeft = { roundsLeft: 0, answersLeft: 0, blocked: "off", sizes: [] };

function readRound(x: Record<string, unknown>): RoundRow | null {
  if (!isDifficulty(x.difficulty)) return null;
  return { ...(x as RoundRow), questions: readQuestions(x.questions) };
}
function readAnswer(x: Record<string, unknown>): AnswerRow {
  return { ...(x as AnswerRow), evaluation: readEvaluation(x.evaluation) };
}

export async function roundWithAnswers(supabase: SupabaseClient, round: RoundRow): Promise<RoundRow & { answers: AnswerRow[] }> {
  const { data } = await supabase.from("qa_answers").select("id, question_index, attempt, status, transcript, duration_ms, filler_count, evaluation, created_at")
    .eq("round_id", round.id).order("question_index").order("attempt");
  return { ...round, answers: (data ?? []).map(readAnswer) };
}

export async function qaOverview(supabase: SupabaseClient, userId: string, recordingId: string) {
  const [rounds, flags, left] = await Promise.all([
    supabase.from("qa_rounds").select("*").eq("recording_id", recordingId).order("created_at", { ascending: false }).limit(10),
    supabase.from("qa_flags").select("*").eq("recording_id", recordingId).order("created_at"),
    qaLeftFor(createAdminSupabase(), userId).catch(() => null),
  ]);
  const list = (rounds.data ?? []).flatMap((r) => { const round = readRound(r); return round ? [round] : []; });
  const flagRows: FlagRow[] = (flags.data ?? []).flatMap((f) => {
    const first = readEvaluation(f.first_evaluation), latest = readEvaluation(f.latest_evaluation);
    return first && latest && isDifficulty(f.difficulty) ? [{ ...(f as FlagRow), first_evaluation: first, latest_evaluation: latest }] : [];
  });
  return {
    active: list.find((r) => r.status === "active") ?? null,
    done: list.filter((r) => r.status === "done"),
    flags: flagRows,
    left: left ?? NONE,
  };
}
