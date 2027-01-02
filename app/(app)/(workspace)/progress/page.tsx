// /progress: am I getting better? One section per kind of practice (free practice, impromptu, script), each
// leading with one to three plain sentences that compare recent takes with earlier ones, then the best take,
// then small trend charts. All worked out in code from the same recordings History lists (lib/progress).
import LocalDate from "@/components/local-date";
import EmptyPicture from "@/components/empty-picture";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Printer } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase-server";
import Fold from "@/components/ui/fold";
import PageHeader from "@/components/page-header";
import KindSection from "@/components/progress/kind-section";
import GoalsRow from "@/components/goals/goals-row";
import RemindersRow from "@/components/reminders/reminders-row";
import { readReminders } from "@/lib/reminders/reminders";
import { dayKey } from "@/lib/streak/streak";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { duplicateIds } from "@/lib/duplicates";
import { impromptuFromRow } from "@/lib/impromptu/topics";
import { toTakes, type TakeKind } from "@/lib/progress/progress";
import { readGoals } from "@/lib/goals/goals";
import type { Recording } from "@/lib/recording-types";

export const metadata: Metadata = { title: "Progress" };

type Row = Pick<Recording, "id" | "original_name" | "size_bytes" | "duration_ms" | "created_at" | "status" | "metrics" | "feedback" | "topic" | "target_seconds">;
const KINDS: TakeKind[] = ["practice", "impromptu", "script"];

async function ProgressContent() {
  await connection();
  const supabase = await createServerSupabase();
  // the same recordings History lists, without the heavy transcripts
  const { data: rows, error } = await supabase
    .from("recordings")
    .select("id, original_name, size_bytes, duration_ms, created_at, status, metrics, feedback, topic, target_seconds")
    .order("created_at", { ascending: true });
  if (error) {
    return <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">We couldn&apos;t load your recordings. Please try refreshing.</p>;
  }
  const all = (rows ?? []) as Row[];
  // "Start chart fresh" on History (components/history/chart-reset.tsx) counts here too
  const { data: { user } } = await supabase.auth.getUser();
  const chartStart = typeof user?.user_metadata?.chart_start === "string" ? user.user_metadata.chart_start as string : null;
  const counted = chartStart ? all.filter((row) => new Date(row.created_at) >= new Date(chartStart)) : all;
  // duplicates are found among every recording, so a re-upload after a fresh start still counts as one
  const takes = toTakes(counted, (row) => Boolean(impromptuFromRow(row as Row)), duplicateIds(all));
  // personal goals (lib/goals): set here, judged on every results page
  // practice reminder emails (lib/reminders), right under the goals
  const reminders = readReminders(user?.user_metadata?.reminders);
  const settings = (
    <section aria-labelledby="aims" className="mt-14 max-w-[44rem]">
      <h2 id="aims" className="mb-5 text-2xl font-semibold">Goals and reminders</h2>
      <div className="rows">
        <GoalsRow goals={readGoals(user?.user_metadata?.goals)} />
        <RemindersRow reminders={reminders} today={dayKey(new Date(), reminders.timeZone)} email={user?.email ?? null} />
      </div>
    </section>
  );

  if (takes.length === 0) {
    return (
      <>
      <div className="bubble from-coach flex flex-col items-center bg-accent px-6 py-14 text-center">
        <EmptyPicture kind="bars" />
        <p className="text-3xl font-semibold">Nothing to compare yet</p>
        <p className="mt-2 max-w-[60ch] text-lg text-muted-foreground">
          Finish a practice run of 15 seconds or more and it will count here. After 3, you&apos;ll see whether you&apos;re improving.
        </p>
        <Link href="/record" className={buttonVariants({ size: "lg", className: "mt-6 h-12 px-6" })}>Record a practice run</Link>
      </div>
      {settings}
      </>
    );
  }

  return (
    <>
      {chartStart && (
        <p className="mb-6 text-sm text-muted-foreground">
          Counting from <LocalDate iso={chartStart} month="short" day="numeric" year="numeric" />, when you started your chart fresh on <Link href="/history" className="font-medium text-foreground underline underline-offset-4">History</Link>.
        </p>
      )}
      {KINDS.map((kind) => {
        const ofKind = takes.filter((t) => t.kind === kind);
        return ofKind.length > 0 && <KindSection key={kind} kind={kind} takes={ofKind} />;
      })}
      {settings}
      <div className="mt-14 flex max-w-[44rem] flex-col items-start gap-4">
      {/* a printable week for a teacher or coach (app/(app)/progress/report) */}
      <Link href="/progress/report" className={buttonVariants({ variant: "outline", className: "h-12 px-6 text-base" })}>
        <Printer /> Print a weekly report
      </Link>
      <Fold title="How this is counted" className="w-full">
      <p className="text-muted-foreground">
        Practice runs, impromptu and script runs are compared separately, because each has its own targets. Filler words
        and long pauses are counted per minute, so longer speeches aren&apos;t punished. Only finished recordings of 15
        seconds or more count, and the same audio uploaded twice counts once.
      </p>
      </Fold>
      </div>
    </>
  );
}

function ProgressSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <Skeleton className="h-8 w-48 rounded-[1.75rem]" />
      <Skeleton className="h-40 w-full rounded-[1.75rem]" />
      <Skeleton className="h-56 w-full rounded-[1.75rem]" />
    </div>
  );
}

export default function ProgressPage() {
  return (
    <main className="w-full py-8 sm:py-10">
      <PageHeader title="Your progress" description="How your recent takes compare with earlier ones." />
      <Suspense fallback={<ProgressSkeleton />}>
        <ProgressContent />
      </Suspense>
    </main>
  );
}
