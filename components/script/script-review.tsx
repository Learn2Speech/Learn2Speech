// Script mode, results page: how the speech compared with the pasted script. The numbers come from
// lib/script/compare-script.ts (code), the comment and tips from Claude. Display only.
import Fold from "@/components/ui/fold";
import { describePace } from "@/lib/metrics/describe";
import type { ScriptReview as Review } from "@/lib/script/types";
import type { PaceRange } from "@/lib/topic/speech-types";
import { scriptTime } from "@/lib/metrics/time-target";

// durationMs: the take's length, for how long it ran against how long the script takes (lib/metrics/time-target.ts)
export default function ScriptReview({ review, pace, durationMs }: { review: Review; pace?: PaceRange; durationMs?: number }) {
  const time = durationMs ? scriptTime(durationMs / 1000, review.scriptWords, review.coverage, pace) : null;
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <p className="text-sm text-muted-foreground">Your script</p>
        <h2 className="mt-2 text-3xl leading-[1.1] font-semibold sm:text-4xl">
          You said <span className="text-(--brand) tabular-nums">{review.coverage}%</span> of your script.
        </h2>
        <p className="mt-2 text-muted-foreground tabular-nums">{review.scriptWords} words in the script.</p>
        {time && (
          <p className="mt-4 max-w-[52ch] text-lg">
            <span className="font-semibold">Length: {time.phrase}.</span> <span className="text-muted-foreground">{time.detail}</span>
          </p>
        )}
        {review.comment && <p className="mt-4 max-w-[52ch] text-lg text-muted-foreground">{review.comment}</p>}
      </div>

      {/* tips first, then the detail behind them, folded */}
      <div className="flex flex-col gap-y-3">
        {review.sections.length > 1 && (
          <Fold title={<h3 className="text-xl font-semibold">Part by part</h3>} note={`${review.sections.length} parts`} className="border-b pb-3">
            <ul className="rows">
              {review.sections.map((section, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <p className="min-w-0 font-medium break-words">{section.label}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {section.coverage}% said
                    {section.wpm !== null && ` · ${section.wpm} words/min, ${describePace(section.wpm, pace).label.toLowerCase()}`}
                  </p>
                </li>
              ))}
            </ul>
          </Fold>
        )}

        {review.skipped.length > 0 && (
          <Fold open title={<h3 className="text-xl font-semibold">Skipped</h3>} note={review.skipped.length} className="border-b pb-3">
            <p className="text-sm text-muted-foreground">In your script, but we didn&apos;t hear it. Small gaps can be transcription slips.</p>
            <ul className="mt-4 space-y-2">
              {review.skipped.map((part, i) => (
                <li key={i} className="border-l-2 border-destructive/50 pl-4 text-lg break-words">&ldquo;{part}&rdquo;</li>
              ))}
            </ul>
          </Fold>
        )}

        {review.added.length > 0 && (
          <Fold title={<h3 className="text-xl font-semibold">Added</h3>} note={review.added.length} className="border-b pb-3">
            <p className="text-sm text-muted-foreground">You said it, but it isn&apos;t in your script.</p>
            <ul className="mt-4 space-y-2">
              {review.added.map((part, i) => (
                <li key={i} className="border-l-2 border-brand pl-4 text-lg break-words">&ldquo;{part}&rdquo;</li>
              ))}
            </ul>
          </Fold>
        )}

        {review.tips.length > 0 && (
          <div className="order-first mb-6">
            <h3 className="text-2xl font-semibold">Tips for your script</h3>
            <ol className="rows mt-5">
              {review.tips.map((tip, i) => (
                <li key={i} className="grid grid-cols-[auto_1fr] gap-x-5">
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-semibold text-teal-foreground tabular-nums dark:bg-teal-mark dark:text-background">{i + 1}</span>
                  <p className="text-lg">{tip}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
