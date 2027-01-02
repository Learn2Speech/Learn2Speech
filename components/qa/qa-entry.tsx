// "Ready for questions?" on a finished recording's results (app/(app)/(workspace)/history/[id]/page.tsx): start, resume
// or review a round of Q&A, and the questions flagged to practice again with their latest scores.
import Link from "next/link";
import { Flag, Mic, Play } from "lucide-react";
import Coach from "@/components/qa/coach";
import RemoveFlagButton from "@/components/qa/remove-flag-button";
import { Rating } from "@/components/results/impromptu-review";
import { buttonVariants } from "@/components/ui/button";
import LocalDate from "@/components/local-date";
import { QA_USER_DAILY_ROUNDS, type QaLeft } from "@/lib/qa/limits";
import { SCORE_PARTS, type FlagRow, type RoundRow } from "@/lib/qa/types";

export default function QaEntry({ recordingId, active, done, flags, left }: {
  recordingId: string; active: RoundRow | null; done: RoundRow[]; flags: FlagRow[]; left: QaLeft;
}) {
  const href = `/questions/${recordingId}`;
  const last = done[0];
  const canStart = left.roundsLeft > 0 && left.sizes.length > 0;
  return (
    <section aria-labelledby="qa-heading" className="rounded-[1.75rem] bg-accent p-6 sm:p-9">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Coach state="idle" className="size-24 shrink-0 max-sm:mx-auto" />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 id="qa-heading" className="text-2xl font-semibold">Ready for questions?</h2>
          <p className="max-w-[60ch] text-muted-foreground">
            A coach asks follow-up questions about this speech, out loud. Answer out loud and get a reaction, scores and a stronger answer.
          </p>
          <p className="text-sm">
            {left.blocked ? "Q&A isn't available right now. Please try again later."
              : `Today: ${left.roundsLeft} of ${QA_USER_DAILY_ROUNDS} rounds and ${left.answersLeft} answers left.`}
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        {active ? (
          <Link href={href} className={buttonVariants({ variant: "outline", className: "h-12 bg-background px-6 text-base" })}><Play /> Resume questions</Link>
        ) : canStart ? (
          <Link href={href} className={buttonVariants({ variant: "outline", className: "h-12 bg-background px-6 text-base" })}><Mic /> Start questions</Link>
        ) : null}
        {last && (
          <Link href={`${href}?round=${last.id}`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 bg-background px-6" })}>
            Review last round
          </Link>
        )}
        {flags.length > 0 && (
          <Link href={`${href}?flagged=1`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 bg-background px-6" })}>
            <Flag /> Practice flagged ({flags.length})
          </Link>
        )}
      </div>
      {!active && !canStart && !left.blocked && (
        <p className="mt-3 text-sm">You&apos;ve used today&apos;s rounds or answers. They open again 24 hours after each one{flags.length ? "; flagged questions only need answers" : ""}.</p>
      )}
      {last && <p className="mt-3 text-sm text-muted-foreground">Last round: <LocalDate iso={last.created_at} dateStyle="medium" /></p>}
      {flags.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg font-semibold">Flagged to practice</h3>
          <ul className="rows mt-4">
            {flags.map((f) => (
              <li key={f.id}>
                <div className="flex items-start gap-2">
                  <p dir="auto" className="min-w-0 flex-1 font-medium">{f.question}</p>
                  <RemoveFlagButton flagId={f.id} question={f.question} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Last score:</span>
                  {SCORE_PARTS.map(([part, label]) => (
                    <span key={part} className="inline-flex items-center gap-1"><span className="sr-only">{label}:</span><Rating rating={f.latest_evaluation[part]} /></span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">Scores in order: answered the question, reasons and examples, easy to follow.</p>
        </div>
      )}
    </section>
  );
}
