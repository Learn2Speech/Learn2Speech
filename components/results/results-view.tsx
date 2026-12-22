// Everything we show for one finished recording, in reading order: the coach's one-line summary as the
// headline, the three numbers, where things happened, the coaching, then the transcript to look back at.
// Used by /history/[id] and by the tutorial at /demo. Each part has a data-tour name so the
// tutorial (components/tour.tsx) can point at it.
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import FeedbackPanel from "@/components/results/feedback-panel";
import PracticeDrills from "@/components/results/practice-drills";
import { MIN_DRILL_MS, pickDrills } from "@/lib/drills/drills";
import ImpromptuReview from "@/components/results/impromptu-review";
import MetricsCards from "@/components/results/metrics-cards";
import FillerBreakdown from "@/components/results/filler-breakdown";
import PaceConsistency from "@/components/results/pace-consistency";
import type { Previous } from "@/lib/metrics/filler-breakdown";
import SpeechTimeline from "@/components/results/speech-timeline";
import TopicReview from "@/components/topic/topic-review";
import ScriptReview from "@/components/script/script-review";
import TranscriptView from "@/components/results/transcript-view";
import TypeOut from "@/components/results/type-out";
import { speechTypeInfo } from "@/lib/topic/speech-types";
import type { CoachingFeedback } from "@/lib/feedback/types";
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { Transcript } from "@/lib/transcription/types";
import type { ImpromptuInfo } from "@/lib/impromptu/topics";
import type { Goals } from "@/lib/goals/goals";

type ResultsViewProps = {
  metrics: SpeechMetrics;
  feedback: CoachingFeedback;
  transcript: Transcript;
  impromptu?: ImpromptuInfo | null; // set on impromptu runs: shows the topic and the topic/structure/time checks
  goals?: Goals; // the user's own goals (lib/goals); the tutorial has none
  createdAt?: string; // when this take was made, and the take it's compared with: for the filler breakdown
  previous?: Previous | null;
  recordingId?: string; // turns on the transcript's player (real results only)
  name?: string;        // the recording's name, for the downloaded transcript
};

export default function ResultsView({ metrics, feedback, transcript, impromptu, goals, createdAt = "", previous = null, recordingId, name }: ResultsViewProps) {
  const topicType = !impromptu && feedback.topic ? speechTypeInfo(feedback.topic.speechType) : null;
  // practice drills from this take's numbers (lib/drills); "Practice this" re-opens the script for script runs
  const drillMode = impromptu ? "impromptu" : feedback.script ? "script" : "practice";
  const drills = pickDrills({ metrics, words: transcript.words, durationMs: transcript.durationMs, mode: drillMode,
    pace: topicType?.pace, speechType: feedback.topic?.speechType, sections: feedback.script?.sections });
  const drillHref = drillMode === "impromptu" ? "/impromptu" : drillMode === "script" && recordingId ? `/record?redo=${recordingId}` : "/record";
  const offTopic = impromptu && feedback.impromptu?.onTopic.rating === "weak" ? feedback.impromptu.onTopic : null;
  return (
    <div className="space-y-16">
      {/* say the answer first: an impromptu run that didn't answer its topic is told so before any numbers */}
      {offTopic && impromptu && (
        <section aria-labelledby="off-topic" className="-mb-6 rounded-lg border border-destructive/40 bg-destructive/10 p-5 sm:p-6">
          <h2 id="off-topic" className="text-xl font-semibold">You didn&apos;t answer the topic.</h2>
          <p className="mt-2 max-w-[65ch]">
            Your topic was <span className="font-semibold">&ldquo;{impromptu.topic}&rdquo;</span>. {offTopic.comment}
          </p>
          <p className="mt-2 max-w-[65ch] text-muted-foreground">The pace and filler counts below still count, but the point of impromptu is answering the question.</p>
          <Link href="/impromptu" className={buttonVariants({ variant: "outline", size: "lg", className: "mt-4 h-12 border-foreground/30! px-6" })}>
            Try another topic
          </Link>
        </section>
      )}
      {/* the lead: the coach's one-line verdict, big. The counts come right after in the metrics. */}
      <section data-tour="headline" aria-labelledby="summary" className="border-t border-foreground pt-6">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">The short version</p>
        <h2 id="summary" className="mt-3 max-w-[38ch] text-2xl leading-[1.2] font-semibold text-pretty sm:text-4xl sm:leading-[1.15]">
          <TypeOut text={feedback.summary} />
        </h2>
      </section>

      <section data-tour="metrics">
        {/* with a topic, the pace gauge uses the target for that kind of speech */}
        <MetricsCards metrics={metrics} durationMs={transcript.durationMs}
          pace={topicType?.pace} paceLabel={topicType?.label} goals={goals} typedTopic={Boolean(topicType)} />
      </section>

      {/* did the pace hold, or speed up or slow down */}
      <PaceConsistency words={transcript.words} durationMs={transcript.durationMs} pace={topicType?.pace} speechType={feedback.topic?.speechType} />

      {/* which filler words, and how that changed since the last take */}
      <FillerBreakdown fillers={metrics.fillers} createdAt={createdAt} durationMs={transcript.durationMs} previous={previous} />

      {/* the teal block (the 30): the recording from start to finish */}
      <section data-tour="timeline" className="on-teal rounded-lg bg-teal p-6 sm:p-10">
        <h2 className="mb-8 text-2xl font-semibold sm:text-3xl">Where it happened</h2>
        <SpeechTimeline metrics={metrics} durationMs={transcript.durationMs} words={transcript.words} />
      </section>

      {impromptu && (
        <section aria-label="Impromptu checks">
          <ImpromptuReview topic={impromptu.topic} targetSeconds={impromptu.targetSeconds} durationMs={transcript.durationMs} review={feedback.impromptu} />
        </section>
      )}

      {!impromptu && feedback.topic && (
        <section aria-label="Topic checks and tips">
          <TopicReview review={feedback.topic} />
        </section>
      )}

      {!impromptu && feedback.script && (
        <section aria-label="Script comparison">
          <ScriptReview review={feedback.script} pace={topicType?.pace} />
        </section>
      )}

      <section data-tour="feedback">
        <FeedbackPanel feedback={feedback} />
      </section>

      <PracticeDrills drills={drills} href={drillHref} tooShort={transcript.durationMs < MIN_DRILL_MS} />

      <section data-tour="transcript">
        <TranscriptView transcript={transcript} metrics={metrics} recordingId={recordingId} name={name} createdAt={createdAt || undefined} />
      </section>
    </div>
  );
}
