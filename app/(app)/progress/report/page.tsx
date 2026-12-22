// /progress/report: a printable week of practice for a teacher or coach (components/report/week-report.tsx).
// Loads the same finished recordings Progress uses (without transcripts); the week is picked in the browser.
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import WeekReport from "@/components/report/week-report";
import { Skeleton } from "@/components/ui/skeleton";
import { createServerSupabase } from "@/lib/supabase-server";
import { duplicateIds } from "@/lib/duplicates";
import { impromptuFromRow } from "@/lib/impromptu/topics";
import { toTakes } from "@/lib/progress/progress";
import { readGoals } from "@/lib/goals/goals";
import type { Recording } from "@/lib/recording-types";

export const metadata: Metadata = { title: "Weekly report" };

type Row = Pick<Recording, "id" | "original_name" | "size_bytes" | "duration_ms" | "created_at" | "status" | "metrics" | "feedback" | "topic" | "target_seconds">;

async function Content() {
  await connection();
  const supabase = await createServerSupabase();
  const { data: rows, error } = await supabase
    .from("recordings")
    .select("id, original_name, size_bytes, duration_ms, created_at, status, metrics, feedback, topic, target_seconds")
    .order("created_at", { ascending: true });
  if (error) {
    return <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">We couldn&apos;t load your recordings. Please try refreshing.</p>;
  }
  const all = (rows ?? []) as Row[];
  // the real week, so "Start chart fresh" doesn't apply; duplicates count once
  const takes = toTakes(all, (row) => Boolean(impromptuFromRow(row as Row)), duplicateIds(all))
    // only what the report shows: no feedback text, no topics
    .map((t) => ({ ...t, metrics: { ...t.metrics, fillers: [] } }));
  const { data: { user } } = await supabase.auth.getUser();
  return <WeekReport takes={takes} goals={readGoals(user?.user_metadata?.goals)} />;
}

export default function WeekReportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 print:p-0">
      <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl rounded-lg" />}>
        <Content />
      </Suspense>
    </main>
  );
}
