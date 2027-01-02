// Everything we show for one finished recording, in reading order: the coach's one-line summary as the
// headline, the three numbers, then the recording and transcript with the coaching beside them, and last any
// extra checks (impromptu, topic, script).
// Used by /history/[id] and by the tutorial at /demo. Each part has a data-tour name so the
// tutorial (components/tour.tsx) can point at it.
import HelpTip from "@/components/help/help-tip";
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
import HearMoments from "@/components/results/moments";
import RecordingAudio from "@/components/results/recording-audio";
import { longestCleanStretch } from "@/lib/metrics/clean-stretch";
import { findMoments } from "@/lib/metrics/moments";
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
  qa?: React.ReactNode; // finished recordings: "Ready for questions?" (components/qa/qa-entry.tsx), right after the numbers
};

export default function ResultsView({ metrics, feedback, transcript, impromptu, goals, createdAt = "", previous = null, recordingId, name, qa }: ResultsViewProps) {
  const topicType = !impromptu && feedback.topic ? speechTypeInfo(feedback.topic.speechType) : null;
  // practice drills from this take's numbers (lib/drills); "Practice this" re-opens the script for script runs
  const drillMode = impromptu ? "impromptu" : feedback.script ? "script" : "practice";
  const drills = pickDrills({ metrics, words: transcript.words, durationMs: transcript.durationMs, mode: drillMode,
    pace: topicType?.pace, speechType: feedback.topic?.speechType, sections: feedback.script?.sections });
  const drillHref = drillMode === "impromptu" ? "/impromptu" : drillMode === "script" && recordingId ? `/record?redo=${recordingId}` : "/record";
  const clean = longestCleanStretch(metrics, transcript.words);
  const moments = findMoments(metrics, transcript.words, feedback.topic?.speechType === "dramatic");
  const offTopic = impromptu && feedback.impromptu?.onTopic.rating === "weak" ? feedback.impromptu.onTopic : null;
  return (
    <div className="space-y-12">
      {/* one audio player for everything below (the transcript, the two moments, the timeline) */}
      <RecordingAudio recordingId={recordingId} words={transcript.words} durationMs={transcript.durationMs}>
      {/* say the answer first: an impromptu run that didn't answer its topic is told so before any numbers */}
      {offTopic && impromptu && (
        <section aria-labelledby="off-topic" className="mb-6 rounded-[1.75rem] bg-destructive/10 p-6 sm:p-8">
          <h2 id="off-topic" className="text-xl font-semibold">You didn&apos;t answer the topic.</h2>
          <p className="mt-2 max-w-[65ch]">
            Your topic was <span className="font-semibold">&ldquo;{impromptu.topic}&rdquo;</span>. {offTopic.comment}
          </p>
          <p className="mt-2 max-w-[65ch] text-muted-foreground">The pace and filler counts below still count, but the point of impromptu is answering the question.</p>
          <Link href="/impromptu" className={buttonVariants({ variant: "outline", size: "lg", className: "mt-4 h-12 px-6" })}>
            Try another topic
          </Link>
        </section>
      )}
      {/* the lead: the coach's one-line verdict, big. The counts come right after in the metrics. */}
      <section data-tour="headline" className="flow-root" aria-labelledby="summary">
        <div className="bubble from-coach bg-accent p-6 sm:p-10">
          <p className="text-sm text-muted-foreground">The short version</p>
          <h2 id="summary" className="mt-2 max-w-[42ch] text-2xl leading-[1.3] font-semibold text-pretty sm:text-3xl sm:leading-[1.3]">
            <TypeOut text={feedback.summary} />
          </h2>
        </div>
      </section>

      <section data-tour="metrics">
        {/* with a topic, the pace gauge uses the target for that kind of speech */}
        <MetricsCards metrics={metrics} durationMs={transcript.durationMs}
          pace={topicType?.pace} paceLabel={topicType?.label} goals={goals} typedTopic={Boolean(topicType)}
          words={transcript.words} dramatic={feedback.topic?.speechType === "dramatic"} />
      </section>

      {qa}

      {/* like a marked-up document: the recording and transcript in the wide column, the coach's notes beside them.
          On phones it's one column in the order you'd read it: timeline, notes, transcript. */}
      <div className="grid gap-x-10 gap-y-12 xl:grid-cols-[minmax(0,1fr)_21rem] xl:grid-rows-[auto_1fr]">
        <section data-tour="timeline" className="bubble from-you on-teal self-start bg-teal p-6 sm:p-9">
          <div className="mb-6 flex items-center gap-1.5"><h2 className="text-2xl font-semibold">Where it happened</h2><HelpTip topic="timeline" /></div>
          {/* the best moment first: the longest run with no filler or long pause, shaded on the timeline */}
          {clean && (
            <p className="-mt-2 mb-6 max-w-[60ch]">
              <span className="font-semibold">{clean.headline}</span> <span className="text-muted-foreground">{clean.detail}</span>
            </p>
          )}
          <SpeechTimeline metrics={metrics} durationMs={transcript.durationMs} words={transcript.words} clean={clean}
            playable={Boolean(recordingId && (moments?.best || moments?.rough))} />
          {/* then hear it: the best 10 seconds and the roughest (nothing on takes under 30 seconds) */}
          {moments && <HearMoments moments={moments} />}
        </section>

        <div className="space-y-12 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
          <section data-tour="feedback" aria-label="Coaching">
            <FeedbackPanel feedback={feedback} />
          </section>
          <PracticeDrills drills={drills} href={drillHref} tooShort={transcript.durationMs < MIN_DRILL_MS} />
        </div>

        <div className="min-w-0 space-y-12">
          {/* did the pace hold, or speed up or slow down */}
          <PaceConsistency words={transcript.words} durationMs={transcript.durationMs} pace={topicType?.pace} speechType={feedback.topic?.speechType} />
          {/* which filler words, and how that changed since the last take */}
          <FillerBreakdown fillers={metrics.fillers} createdAt={createdAt} durationMs={transcript.durationMs} previous={previous} />
          <section data-tour="transcript">
            <TranscriptView transcript={transcript} metrics={metrics} recordingId={recordingId} name={name} createdAt={createdAt || undefined} />
          </section>
        </div>
      </div>

      {impromptu && (
        <section aria-label="Impromptu checks">
          <ImpromptuReview topic={impromptu.topic} targetSeconds={impromptu.targetSeconds} durationMs={transcript.durationMs} review={feedback.impromptu} />
        </section>
      )}

      {!impromptu && feedback.topic?.topic && (
        <section aria-label="Topic checks and tips">
          <TopicReview review={feedback.topic} />
        </section>
      )}

      {!impromptu && feedback.script && (
        <section aria-label="Script comparison">
          <ScriptReview review={feedback.script} pace={topicType?.pace} durationMs={transcript.durationMs} />
        </section>
      )}
      </RecordingAudio>
    </div>
  );
}
