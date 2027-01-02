// /interview: interview practice with the Q&A coach, no speech first (components/qa/qa-session.tsx with an
// interview context). Pick a type, a level and 3, 5 or 8 questions; questions come from lib/interview/bank.ts.
// Full screen like /questions, so nothing competes with the question; Exit goes home. ?round=<id> reviews a
// finished round. Needs a login (proxy.ts) and migration 0019; until that runs, the page says it isn't open yet.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import InterviewPast from "@/components/interview/interview-past";
import QaSession from "@/components/qa/qa-session";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { interviewOverview } from "@/lib/interview/load";
import { createServerSupabase } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Interview practice" };

async function Session({ searchParams }: PageProps<"/interview">) {
  const query = await searchParams;
  await connection();
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?from=interview");
  const overview = await interviewOverview(supabase, user.id, typeof query.round === "string" ? query.round : null);
  if (!overview.open) {
    return (
      <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-3xl font-bold">Interview practice opens soon</h1>
        <p className="text-muted-foreground">It isn&apos;t switched on yet. Your other practice works as usual.</p>
        <Link href="/" className={buttonVariants({ className: "h-12 px-6 text-base" })}>Go home</Link>
      </main>
    );
  }
  const { round, roundContext, past, flagged, left } = overview;
  return (
    <QaSession key={round?.id ?? "new"} context={{ kind: "interview", type: roundContext?.type ?? null, purpose: roundContext?.purpose ?? null }}
      round={round} flagged={flagged} left={left} startFlagged={false}
      below={<InterviewPast past={past} hasAny={past.length > 0 || round !== null || flagged.length > 0} />} />
  );
}

export default function InterviewPage(props: PageProps<"/interview">) {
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
