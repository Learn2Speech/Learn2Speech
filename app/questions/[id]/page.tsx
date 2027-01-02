// /questions/<recording id>: the full-screen Q&A session for one finished recording (components/qa/qa-session.tsx).
// No top bar or footer, so nothing competes with the question; Exit goes back to the results.
// ?round=<id> reviews a finished round; ?flagged=1 opens with "Practice flagged" first. Owner-only (row level security).
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import QaSession from "@/components/qa/qa-session";
import { Skeleton } from "@/components/ui/skeleton";
import { createServerSupabase } from "@/lib/supabase-server";
import { qaOverview, roundWithAnswers } from "@/lib/qa/load";
import { loadQaRecording, loadRound } from "@/lib/qa/server";

export const metadata: Metadata = { title: "Questions" };

async function Session({ params, searchParams }: PageProps<"/questions/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  await connection();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();
  const recording = await loadQaRecording(supabase, id);
  if (!recording) notFound();
  const overview = await qaOverview(supabase, user.id, recording.id);
  const reviewId = typeof query.round === "string" ? query.round : null;
  const review = reviewId ? await loadRound(supabase, reviewId) : null;
  // ?flagged=1 must not resume an older ordinary round; an unfinished flagged round still resumes
  const resume = query.flagged === "1" && !overview.active?.from_flags ? null : overview.active;
  const pick = review && review.recording_id === recording.id ? review : resume;
  const round = pick ? await roundWithAnswers(supabase, pick) : null;
  return (
    <QaSession context={{ kind: "speech", recordingId: recording.id, topic: recording.topic }} round={round}
      flagged={overview.flags.map((f) => f.question)} left={overview.left} startFlagged={query.flagged === "1"} />
  );
}

export default function QuestionsPage(props: PageProps<"/questions/[id]">) {
  return (
    <Suspense fallback={
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-5 pt-20">
        <Skeleton className="size-36 rounded-full" />
        <Skeleton className="h-10 w-2/3 rounded-full" />
        <Skeleton className="h-48 w-full rounded-[1.75rem]" />
      </div>
    }>
      <Session {...props} />
    </Suspense>
  );
}
