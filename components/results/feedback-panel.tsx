// Claude's coaching feedback for one recording: the middle of the results page (see results-view.tsx).
// WorkOn is the coach's one bubble: the summary sentence, then the most important things to fix, best first.
// WentWell is plain rows. Display only: the prompt and parsing live in lib/feedback.
import { Check } from "lucide-react";
import TypeOut from "@/components/results/type-out";
import type { CoachingFeedback } from "@/lib/feedback/types";

export function WorkOn({ feedback }: { feedback: CoachingFeedback }) {
  return (
    <div className="bubble from-coach bg-accent p-6 sm:p-10">
      <p data-tour="headline" className="max-w-[55ch] text-lg text-pretty sm:text-xl">
        <TypeOut text={feedback.summary} />
      </p>
      {feedback.improvements.length > 0 && (
        <section data-tour="feedback" aria-labelledby="work-on" className="mt-8">
          <h2 id="work-on" className="text-3xl font-bold sm:text-4xl">What to work on</h2>
          {/* numbered because Claude puts the most important improvement first */}
          <ol className="rows mt-5">
            {feedback.improvements.map((item, i) => (
              <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
                <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-teal font-semibold text-teal-foreground tabular-nums dark:bg-teal-mark dark:text-background">{i + 1}</span>
                <h3 className="text-xl leading-8 font-semibold wrap-break-word">{item.area}</h3>
                {/* on phones the tip uses the full width instead of lining up with the heading */}
                <p className="mt-1 max-w-[60ch] pb-1 text-lg wrap-break-word max-sm:col-span-2 sm:col-start-2">{item.tip}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export function WentWell({ strengths }: { strengths: string[] }) {
  if (strengths.length === 0) return null;
  return (
    <section aria-labelledby="went-well">
      <h2 id="went-well" className="text-2xl font-semibold">What went well</h2>
      <ul className="rows mt-3">
        {strengths.map((strength, i) => (
          <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3">
            <Check aria-hidden="true" className="size-7 rounded-full bg-accent p-1.5 text-brand" strokeWidth={3.5} />
            <span className="max-w-[60ch]">{strength}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
