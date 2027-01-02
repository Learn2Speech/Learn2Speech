import EmptyPicture from "@/components/empty-picture";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowRight, Mic, Upload } from "lucide-react";
import {createServerSupabase} from "@/lib/supabase-server"
import PageHeader from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ProgressChart from "@/components/history/progress-chart"
import PinnableChart from "@/components/history/pinnable-chart"
import ChartReset from "@/components/history/chart-reset"
import PracticeStreak from "@/components/streak/practice-streak"
import HistoryList, {type HistoryRow} from "@/components/history/history-list"
import { duplicateIds } from "@/lib/duplicates"
import { impromptuFromRow } from "@/lib/impromptu/topics"
import { practiceTimes, readGoal } from "@/lib/streak/streak"
import type { Recording } from "@/lib/recording-types"

export const metadata: Metadata = { title: "History" };

// the columns selected below
type Row = Pick<Recording, "id" | "original_name" | "file_path" | "size_bytes" | "duration_ms" | "created_at" | "status" | "metrics" | "feedback" | "error_message" | "topic" | "target_seconds" | "media_kind" | "video_path" | "pose_path">;

// Only the columns the list shows (HistoryRow). We leave out the full transcript on purpose:
// it holds every word with timestamps, which is too heavy to load for every row.

async function RecordingsList() {

    await connection();
    const supabase = await createServerSupabase();
    const {data: rows, error} = await supabase
        .from("recordings")
        .select("id, original_name, file_path, size_bytes, duration_ms, created_at, status, metrics, feedback, error_message, topic, target_seconds, media_kind, video_path, pose_path")
        .order("created_at", {ascending: false})
    // The Supabase client doesn't know our table's shape, so we tell TypeScript what came back
    const data = (rows ?? []) as Row[]
    if (error) {
        return <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">We encountered an error with the display. Please try refreshing.</p>
    }
    if (data.length === 0) {
        return (
            <div className="flex flex-col items-center bubble from-coach bg-accent px-6 py-16 text-center">
                <EmptyPicture kind="talk" />
                <p className="text-3xl font-semibold">No recordings yet</p>
                <p className="mt-2 text-lg text-muted-foreground">Record or upload a practice run and it will show up here. Want to see what you get first? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Try the tutorial</Link></p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link href="/record" className={buttonVariants({ size: "lg", className: "h-12 px-6" })}><Mic /> Record a speech</Link>
                    <Link href="/upload" className={buttonVariants({ size: "lg", variant: "outline", className: "h-12 bg-background px-6" })}><Upload /> Upload a file</Link>
                </div>
            </div>
        );
    }
    // finished recordings only, oldest first, so the chart reads left → right over time
    // ([...data] copies first, because reverse() would also flip the list below)
    // duplicates (the same audio uploaded again) stay in the list, marked, but don't count twice in the charts
    const duplicates = duplicateIds(data)
    // a clip too short to measure the pace (wordsPerMinute 0, lib/metrics/wpm.ts) would drag the charts down
    const allFinished = [...data].reverse().filter((row) => row.status === "done" && row.metrics?.wordsPerMinute && !duplicates.has(row.id))
    // "Start chart fresh" (components/history/chart-reset.tsx): the charts count only recordings from that moment
    const {data: {user}} = await supabase.auth.getUser()
    const chartStart = typeof user?.user_metadata?.chart_start === "string" ? user.user_metadata.chart_start as string : null
    const finished = chartStart ? allFinished.filter((row) => new Date(row.created_at) >= new Date(chartStart)) : allFinished
    const points = finished.map((row) => ({createdAt: row.created_at, metrics: row.metrics!}))
    // the same charts again for impromptu runs only, once there's at least one (it says when it needs more)
    const impromptuPoints = finished.filter((row) => impromptuFromRow(row)).map((row) => ({createdAt: row.created_at, metrics: row.metrics!}))
    const showImpromptu = impromptuPoints.length >= 1
    return (
        <>
        {/* streak and weekly goal: counted from every finished take, not only those after "Start chart fresh" */}
        <PracticeStreak times={practiceTimes(data)} savedGoal={readGoal(user?.user_metadata?.weekly_goal)} />
        <PinnableChart canPin={points.length >= 2}
            toolbar={<div className="flex flex-wrap items-center gap-x-2">
                <Link href="/progress" className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50">
                    See your progress <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                {(chartStart || allFinished.length >= 2) && <ChartReset chartStart={chartStart} hiddenCount={allFinished.length - finished.length} />}
            </div>}>
            <ProgressChart points={points} className="mb-0" />
            {showImpromptu && <ProgressChart points={impromptuPoints} title="Impromptu progress" className="mt-8 mb-0" />}
        </PinnableChart>
        <HistoryList rows={data.map(listRow)} duplicates={[...duplicates]} />
        </>
    );
}

// Trims a recording to what the list shows (HistoryRow), so the browser isn't sent every recording's full results
function listRow({ metrics, feedback, ...row }: Row): HistoryRow {
    return {
        ...row,
        scores: metrics && feedback ? { wordsPerMinute: metrics.wordsPerMinute, fillerCount: metrics.fillerCount, pauses: metrics.pauses.length } : null,
        summary: feedback?.summary ?? null,
        typedTopic: feedback?.topic?.topic || null,
        redo: Boolean(feedback?.redoOf),
        script: Boolean(feedback?.script),
    }
}

// Gray placeholder rows shown while the list loads, shaped like the real rows.
function ListSkeleton() {
    return (
        <div className="rows">
            {[0, 1, 2, 3].map((i) => <div key={i}><Skeleton className="h-20 w-full rounded-[1.25rem]" /></div>)}
        </div>
    );
}

export default function HistoryPage() {
    return (
        <main className="w-full py-8 sm:py-10">
            <PageHeader title="Your recordings" description="Every speech you've recorded or uploaded, newest first." />
            <Suspense fallback={<ListSkeleton />}>
                <RecordingsList />
            </Suspense>
        </main>
    );
}
