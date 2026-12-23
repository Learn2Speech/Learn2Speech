// /history/<id>/report: a one-page summary of one take for a teacher or coach, made to be printed or saved as a
// PDF (components/report/report-frame.tsx). What it contains: date, length, the three numbers with what they're
// judged against, personal goals, which filler words, the timeline, the coach's summary, strengths and things to
// work on, and (unless unticked) the transcript on its own page. Owner-only like the results page (RLS).
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import ReportFrame from "@/components/report/report-frame";
import TakeReport from "@/components/report/take-report";
import { Skeleton } from "@/components/ui/skeleton";
import { createServerSupabase } from "@/lib/supabase-server";
import type { Recording } from "@/lib/recording-types";
import { readGoals } from "@/lib/goals/goals";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await connection(); // the Supabase client reads the clock, which Next only allows at request time
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("recordings").select("original_name").eq("id", id).maybeSingle();
  return { title: data ? `Report: ${data.original_name}` : "Page not found" };
}

async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("recordings").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const recording = data as Recording;
  const back = { href: `/history/${recording.id}`, label: "Back to the results" };
  if (recording.status !== "done" || !recording.metrics || !recording.feedback || !recording.transcript) {
    return (
      <ReportFrame back={back} note="A report can be made once the analysis has finished.">
        <p className="text-lg">This recording hasn&apos;t finished analyzing yet, so there&apos;s nothing to report.</p>
      </ReportFrame>
    );
  }
  const { data: { user } } = await supabase.auth.getUser();
  return <TakeReport recording={recording as Parameters<typeof TakeReport>[0]["recording"]} goals={readGoals(user?.user_metadata?.goals)} back={back} />;
}

export default function TakeReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 print:p-0">
      <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl rounded-[1.75rem]" />}>
        <Report params={params} />
      </Suspense>
    </main>
  );
}
