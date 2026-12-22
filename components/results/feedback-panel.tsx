// Shows Claude's coaching feedback for one recording: the most important things
// to work on (best first), then what went well. The one-paragraph summary sits at the top of the results
// (see results-view.tsx). Display only: the prompt and parsing live in lib/feedback.
import { Check } from "lucide-react";
import type { CoachingFeedback } from "@/lib/feedback/types";

export default function FeedbackPanel({ feedback }: { feedback: CoachingFeedback }) {
  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-2xl font-semibold">What to work on</h2>
        {/* messages from the coach, numbered because Claude puts the most important improvement first.
            Like in a chat, only the last one in a row has the tail. */}
        <ol className="mt-4 space-y-2">
          {feedback.improvements.map((item, i) => (
            <li key={i} className="bubble from-coach mb-2 bg-accent p-5 last:mb-5 not-last:after:hidden">
              <p className="flex items-center gap-2.5 font-semibold">
                <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal text-sm text-teal-foreground dark:bg-teal-mark dark:text-background tabular-nums">{i + 1}</span>
                {item.area}
              </p>
              <p className="mt-2 text-muted-foreground">{item.tip}</p>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <h2 className="text-2xl font-semibold">What went well</h2>
        <ul className="mt-4 space-y-4">
          {feedback.strengths.map((strength, i) => (
            <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-x-2.5">
              <Check aria-hidden="true" className="size-7 rounded-full bg-accent p-1.5 text-brand" strokeWidth={3.5} />
              {strength}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
