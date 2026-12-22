// Runs with a typed topic only: the topic, what kind of speech it was judged as (and so the pace target),
// whether the speech stayed on it, and the tips that only make sense for this topic.
// Display only: the prompt and parsing live in lib/feedback, the speech types in lib/topic.
import { Rating } from "@/components/results/impromptu-review";
import type { TopicReview as Review } from "@/lib/feedback/types";
import { speechTypeInfo } from "@/lib/topic/speech-types";

export default function TopicReview({ review }: { review: Review }) {
  const type = speechTypeInfo(review.speechType);
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="bubble from-coach self-start bg-accent p-6 sm:p-9">
        <p className="text-sm text-muted-foreground">Your topic</p>
        <h2 className="mt-1 text-2xl leading-[1.25] font-semibold break-words sm:text-4xl">{review.topic}</h2>
        <p className="mt-4 max-w-[45ch] text-muted-foreground">
          Judged as a {type.label.toLowerCase()}, so your pace target is {type.pace.low} to {type.pace.high} words per minute.
        </p>
      </div>
      <div>
        {review.onTopic && (
          <div className="pb-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg font-semibold">Stayed on topic</p>
              <Rating rating={review.onTopic.rating} />
            </div>
            <p className="mt-2 max-w-[75ch] text-muted-foreground">{review.onTopic.comment}</p>
          </div>
        )}
        <h3 className="text-2xl font-semibold">Tips for your topic</h3>
        {review.tips.length > 0 ? (
          <ol className="mt-2 space-y-1">
            {review.tips.map((tip, i) => (
              <li key={i} className="grid grid-cols-[auto_1fr] gap-x-5 py-4">
                <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-semibold text-teal-foreground tabular-nums dark:bg-teal-mark dark:text-background">{i + 1}</span>
                <p className="text-lg">{tip}</p>
              </li>
            ))}
          </ol>
        ) : (
          // the feedback came back without the topic section (rare): the pace target above still applies
          <p className="mt-4 rounded-[1.75rem] bg-accent p-5 text-muted-foreground">Topic tips weren&apos;t available for this run.</p>
        )}
      </div>
    </div>
  );
}
