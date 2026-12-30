// Server only: what /interview needs. Reads use the person's own client (row level security), like lib/qa/load.ts.
// Before migration 0019 runs the kind column doesn't exist: then `open` is false and the page says so.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { roundWithAnswers } from "@/lib/qa/load";
import type { QaLeft } from "@/lib/qa/limits";
import { loadRound, notMigrated, readQuestions } from "@/lib/qa/server";
import { isDifficulty, type AnswerRow, type RoundRow } from "@/lib/qa/types";
import { qaLeftFor } from "@/lib/qa/usage";
import { readInterviewContext, type InterviewContext } from "@/lib/interview/bank";

const NONE: QaLeft = { roundsLeft: 0, answersLeft: 0, blocked: "off", sizes: [] };

export type PastInterview = { id: string; type: InterviewContext["type"]; difficulty: RoundRow["difficulty"]; asked: number; createdAt: string };

export async function interviewOverview(supabase: SupabaseClient, userId: string, reviewId: string | null) {
  const [rounds, flags, left] = await Promise.all([
    supabase.from("qa_rounds").select("*").eq("kind", "interview").order("created_at", { ascending: false }).limit(10),
    supabase.from("qa_flags").select("question").eq("kind", "interview").order("created_at"),
    qaLeftFor(createAdminSupabase(), userId).catch(() => null),
  ]);
  if (rounds.error || flags.error) {
    if (!notMigrated(rounds.error?.code ?? flags.error?.code)) console.error("Interview overview failed:", rounds.error?.code ?? flags.error?.code);
    return { open: false as const };
  }
  const list = (rounds.data ?? []).flatMap((r) => {
    const context = readInterviewContext(r.context);
    return context && isDifficulty(r.difficulty) ? [{ ...(r as RoundRow), questions: readQuestions(r.questions), context }] : [];
  });
  const past: PastInterview[] = list.filter((r) => r.status === "done")
    .map((r) => ({ id: r.id, type: r.context.type, difficulty: r.difficulty, asked: r.questions.length, createdAt: r.created_at }));
  // a finished round to review (?round=), or the unfinished one to resume
  const review = reviewId ? await loadRound(supabase, reviewId) : null;
  const pick = review?.kind === "interview" ? review : list.find((r) => r.status === "active") ?? null;
  const round: (RoundRow & { answers: AnswerRow[] }) | null = pick ? await roundWithAnswers(supabase, pick) : null;
  return {
    open: true as const,
    round,
    roundContext: pick ? readInterviewContext(pick.context) : null,
    past,
    flagged: (flags.data ?? []).map((f) => f.question as string),
    left: left ?? NONE,
  };
}
