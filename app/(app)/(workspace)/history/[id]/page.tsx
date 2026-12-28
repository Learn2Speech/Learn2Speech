// /history/<id>: the full results for one recording (opened by clicking a row on /history).
// [id] in the folder name means "any value here"; Next.js passes it to us as params.id.
import LocalDate from "@/components/local-date";
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Loader2, Printer, Repeat, Shuffle, Upload } from "lucide-react";
import DeleteRecordingButton from "@/components/results/delete-recording-button";
import RenameRecordingButton from "@/components/history/rename-recording-button";
import ResultsView from "@/components/results/results-view";
import ShareCardButton from "@/components/results/share-card";
import { speechTypeInfo } from "@/lib/topic/speech-types";
import RedoCompare from "@/components/redo/redo-compare";
import SinceLastTime from "@/components/results/since-last-time";
import { buttonVariants } from "@/components/ui/button";
import { LimitNotice } from "@/components/usage/runs-left";
import { Skeleton } from "@/components/ui/skeleton";
import { createServerSupabase } from "@/lib/supabase-server";
import { isStuck, type Recording } from "@/lib/recording-types";
import RetryAnalysisButton from "@/components/results/retry-analysis-button";
import { formatClock, impromptuFromRow } from "@/lib/impromptu/topics";
import { readGoals } from "@/lib/goals/goals";
import QaEntry from "@/components/qa/qa-entry";
import { QaIfWanted } from "@/components/qa/qa-ask";
import { qaOverview } from "@/lib/qa/load";
import DailyTake from "@/components/daily/daily-take";
import { DAILY_TOPICS, gridSquares, type Take } from "@/lib/daily/daily-topic";

// Tab title = the recording's file name, or "Page not found" when the row doesn't exist or isn't yours
// (Row Level Security hides other people's). One small extra query; the page below already loads at request time.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await connection(); // the Supabase client reads the clock, which Next only allows at request time
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("recordings").select("original_name").eq("id", id).maybeSingle();
  return { title: data?.original_name ?? "Page not found" };
}

async function RecordingResults({ params }: { params: Promise<{ id: string }> }) {
  // read the id in here, inside <Suspense>, because it's only known when someone visits
  const { id } = await params;
  await connection();
  const supabase = await createServerSupabase();
  // Row Level Security only returns the row if it belongs to the logged-in user,
  // so someone else's id gives no row (an error) and we show "not found".
  const { data, error } = await supabase.from("recordings").select("*").eq("id", id).single();
  if (error || !data) notFound();
  // The Supabase client doesn't know our table's shape, so we tell TypeScript what came back
  const recording = data as Recording;
  const impromptu = impromptuFromRow(recording);

  // extra: buttons that need the finished results (the share card)
  const renderHeader = (extra?: React.ReactNode) => (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h1 dir="auto" className="text-left text-3xl leading-[1.05] font-semibold wrap-break-word sm:text-4xl">{recording.original_name}</h1>
        <p className="text-muted-foreground">
          <LocalDate iso={recording.created_at} dateStyle="long" />
          {recording.duration_ms !== null && ` · ${Math.round(recording.duration_ms / 1000)} seconds`}
          {impromptu && ` · Impromptu, ${formatClock(impromptu.targetSeconds)} target`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* the next step after reading feedback is usually to try again */}
        {/* "Redo this speech": record it again with the same topic / script, then see both takes side by side (components/redo) */}
        {recording.status === "done" && (
          <Link href={`${impromptu ? "/impromptu" : "/record"}?redo=${recording.id}`} className={buttonVariants()}>
            <Repeat /> Redo this speech
          </Link>
        )}
        {recording.status === "done" && (impromptu ? (
          <Link href="/impromptu" className={buttonVariants({ variant: "outline" })}>
            <Shuffle /> Try another topic
          </Link>
        ) : (
          <Link href="/upload" className={buttonVariants({ variant: "outline" })}>
            <Upload /> Upload another speech
          </Link>
        ))}
        {extra}
        {/* available in every state, so users can always erase their own data */}
        <RenameRecordingButton id={recording.id} name={recording.original_name} compact />
        <DeleteRecordingButton compact name={recording.original_name} id={recording.id} filePath={recording.file_path} videoPaths={[recording.video_path, recording.pose_path]} />
      </div>
    </div>
  );

  if (recording.status === "done" && recording.metrics && recording.feedback && recording.transcript) {
    // A redo is compared with the take it redid (components/redo/redo-compare.tsx); anything else with the
    // newest finished recording made before it. RLS keeps both lookups to this user's own rows.
    const redoOf = recording.feedback.redoOf;
    const { data: earlierRow } = redoOf
      ? await supabase.from("recordings").select("id, original_name, metrics, feedback, duration_ms, created_at").eq("id", redoOf).eq("status", "done").maybeSingle()
      : { data: null };
    const earlier = earlierRow as Pick<Recording, "id" | "original_name" | "metrics" | "feedback" | "duration_ms" | "created_at"> | null;
    const { data: prev } = earlier ? { data: null } : await supabase.from("recordings").select("metrics, created_at, duration_ms")
      .eq("status", "done").lt("created_at", recording.created_at)
      .neq("size_bytes", recording.size_bytes) // not the same audio uploaded twice (every number would read "same")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    const prevRow = prev as Pick<Recording, "metrics" | "created_at" | "duration_ms"> | null;
    const previous = prevRow?.metrics;
    // the take the filler breakdown compares with: the one this redoes, or else the last finished one
    const compareWith = earlier?.metrics ? earlier : prevRow?.metrics ? prevRow : null;
    const previousFillers = compareWith?.metrics
      ? { fillers: compareWith.metrics.fillers, createdAt: compareWith.created_at, durationMs: compareWith.duration_ms ?? 0 }
      : null;
    // personal goals, judged now (lib/goals): changing a goal re-judges old recordings without re-analyzing them
    const { data: { user } } = await supabase.auth.getUser();
    const goals = readGoals(user?.user_metadata?.goals);
    // Q&A practice (lib/qa): any finished recording with words (impromptu, Record or Upload)
    const qa = user && recording.status === "done" && recording.transcript?.text?.trim() ? await qaOverview(supabase, user.id, recording.id) : null;
    // Topic of the day (components/daily/daily-take.tsx): this person's own impromptu runs on daily topics, so the
    // browser can tell which take of a day counts and the streak. Small: a few columns, at most a year of days.
    const { data: dailyRows } = impromptu && DAILY_TOPICS.includes(impromptu.topic)
      ? await supabase.from("recordings").select("id, topic, created_at").eq("status", "done").in("topic", DAILY_TOPICS as string[])
        .order("created_at", { ascending: false }).limit(400)
      : { data: null };
    const daily = impromptu && dailyRows ? (
      <DailyTake id={recording.id} topic={impromptu.topic} createdAt={recording.created_at} takes={dailyRows as Take[]}
        squares={gridSquares(recording.metrics, recording.transcript.durationMs, impromptu.targetSeconds)} />
    ) : null;
    // the share card (components/results/share-card.tsx): numbers only, made in the browser
    const typedTopic = !impromptu && recording.feedback.topic ? recording.feedback.topic : null;
    const share = (
      <ShareCardButton metrics={recording.metrics} durationMs={recording.duration_ms ?? recording.transcript.durationMs}
        pace={typedTopic ? speechTypeInfo(typedTopic.speechType).pace : undefined}
        previous={compareWith?.metrics ? { metrics: compareWith.metrics, durationMs: compareWith.duration_ms ?? 0 } : null}
        name={recording.original_name} topic={impromptu?.topic ?? typedTopic?.topic ?? null} createdAt={recording.created_at} />
    );
    // a one-page printable summary for a teacher or coach (app/(app)/history/[id]/report)
    const report = (
      <Link href={`/history/${recording.id}/report`} className={buttonVariants({ variant: "outline"})}>
        <Printer /> Print report
      </Link>
    );
    return (
      <>
        {renderHeader(<>{share}{report}</>)}
        {daily}
        {earlier?.metrics && earlier.feedback ? (
          <RedoCompare earlierId={earlier.id} earlierName={earlier.original_name}
            earlier={{ metrics: earlier.metrics, feedback: earlier.feedback, durationMs: earlier.duration_ms ?? 0 }}
            current={{ metrics: recording.metrics, feedback: recording.feedback, durationMs: recording.duration_ms ?? recording.transcript.durationMs }} />
        ) : (
          previous && <SinceLastTime current={recording.metrics} previous={previous} />
        )}
        <ResultsView metrics={recording.metrics} feedback={recording.feedback} transcript={recording.transcript} impromptu={impromptu} goals={goals}
          createdAt={recording.created_at} previous={previousFillers} recordingId={recording.id} name={recording.original_name}
          qa={qa && (
            <QaIfWanted keep={Boolean(qa.active) || qa.done.length > 0 || qa.flags.length > 0}>
              <QaEntry recordingId={recording.id} active={qa.active} done={qa.done} flags={qa.flags} left={qa.left} />
            </QaIfWanted>
          )} />
        {/* the moment people have an opinion about the feedback, so ask here */}
        <p className="mt-14 text-muted-foreground print:hidden">
          Does this feedback look right? <Link href="/contact" className="font-medium text-foreground underline underline-offset-4">Tell us</Link>, or{" "}
          <Link href="/support" className="font-medium text-foreground underline underline-offset-4">help keep Learn2Speech free</Link>.
        </p>
      </>
    );
  }

  // Not finished (or failed): explain where it is instead of showing empty results. "Try again" when it can
  // be retried: failed, or stuck on "analyzing" past the time the server could still be working on it.
  const stuck = isStuck(recording);
  return (
    <>
      {renderHeader()}
      <div className="bubble from-coach flex flex-col items-center gap-4 bg-accent px-6 py-14 text-center text-lg">
          {recording.status === "failed" ? (
            <p className="text-destructive">Analysis failed: {recording.error_message ?? "unknown reason"}</p>
          ) : stuck ? (
            <p className="text-destructive">This analysis didn&apos;t finish.</p>
          ) : recording.status === "uploaded" ? (
            <p className="text-muted-foreground">This recording hasn&apos;t been analyzed yet.</p>
          ) : (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Still analyzing... refresh in a few minutes.
            </p>
          )}
          {/* "uploaded" = saved, but the analysis never started (daily limit, lost connection): it can start now */}
          {recording.status === "failed" || recording.status === "uploaded" || stuck ? (
            <RetryAnalysisButton id={recording.id} />
          ) : (
            <Link href="/upload" className={buttonVariants({ variant: "outline" })}>Upload another speech</Link>
          )}
      </div>
      {/* at the limit "Try again" can't work yet: say when it will */}
      {recording.status !== "analyzing" || stuck ? <LimitNotice /> : null}
    </>
  );
}

// Gray placeholders shaped like the results while they load.
function ResultsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-2/3" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-[1.75rem]" />)}
      </div>
      <Skeleton className="h-28 rounded-[1.75rem]" />
      <Skeleton className="h-64 rounded-[1.75rem]" />
    </div>
  );
}

export default function RecordingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="w-full py-8">
      <Link href="/history" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All recordings
      </Link>
      <Suspense fallback={<ResultsSkeleton />}>
        <RecordingResults params={params} />
      </Suspense>
    </main>
  );
}
