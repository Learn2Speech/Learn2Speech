// The three numbers we measured, each plotted on its own scale so you can see where you landed
// against the target, instead of a bare number. The bands below are the same cutoffs
// lib/metrics/describe.ts uses for the rating, so the picture and the words always agree.
// Display only: the math and the ratings live in lib/metrics.
import { describeFillers, describePace, describePauses, PACE_MARGIN, type Rating } from "@/lib/metrics/describe";
import type { SpeechMetrics } from "@/lib/metrics/types";
import { DEFAULT_PACE, type PaceRange } from "@/lib/topic/speech-types";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { checkGoals, hasGoals, type GoalCheck, type Goals } from "@/lib/goals/goals";
import { cn } from "@/lib/utils";
import { FILLERS_GOOD, FILLERS_HIGH, fillerScore, fillersPerMinute, formatRate, MIN_RATE_MS, rateMs } from "@/lib/metrics/filler-rate";

type Band = { to: number; tone: Rating["tone"] };

// good = filled with the teal mark color, okay = a mid wash, bad = a faint wash
const BAND_STYLE: Record<Rating["tone"], string> = {
  good: "bg-teal-mark",
  okay: "bg-foreground/30",
  bad: "bg-foreground/12",
};

function Gauge({ value, min, max, bands }: { value: number; min: number; max: number; bands: Band[] }) {
  const pct = (n: number) => `${((Math.min(Math.max(n, min), max) - min) / (max - min)) * 100}%`;
  return (
    <div aria-hidden="true" className="relative mt-5 h-1.5">
      {bands.map((band, i) => {
        const from = i === 0 ? min : bands[i - 1].to; // each band starts where the one before ends
        const width = `${((band.to - from) / (max - min)) * 100}%`;
        return <span key={i} className={`absolute inset-y-0 ${BAND_STYLE[band.tone]}`} style={{ left: pct(from), width }} />;
      })}
      {/* where you landed */}
      <span className="absolute -top-1.5 h-[18px] w-0.5 -translate-x-1/2 bg-orange" style={{ left: pct(value) }} />
    </div>
  );
}

type ReadoutProps = {
  label: string;
  value: number | string;
  unit: string;
  rating: Rating;
  target: string;
  gauge?: { value: number; min: number; max: number; bands: Band[] }; // left out when there's nothing to place
  goal?: GoalCheck | null; // the user's own goal for this number (lib/goals), judged now, not when it was saved
};

function Readout({ label, value, unit, rating, target, gauge, goal }: ReadoutProps) {
  return (
    <div className="py-6 sm:px-6 sm:first:pl-0 sm:last:pr-0">
      <p className="text-base text-muted-foreground">{label}</p>
      {/* flex-wrap lets the unit drop below the number when the column is narrow */}
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 font-heading text-5xl font-medium tracking-[-0.04em]"> 
        {value}
        <span className="text-sm font-normal tracking-normal whitespace-nowrap text-muted-foreground">{unit}</span>
      </p>
      {gauge && <Gauge {...gauge} />}
      <p className="mt-4 text-lg font-medium">{rating.label}</p>
      {/* the goal: one size up from a caption so it gets read, still muted so the number stays the star */}
      <p className="mt-0.5 text-base text-muted-foreground">{target}</p>
      {/* the personal goal sits beside the coaching target: hit or miss in words, with an icon, never colour alone */}
      {goal && (
        <p className="mt-3 flex items-start gap-1.5 border-t pt-3 text-base">
          {goal.met === true && <Check className="mt-0.5 size-4.5 shrink-0 text-green-700 dark:text-green-400" aria-hidden="true" />}
          {goal.met === false && <X className="mt-0.5 size-4.5 shrink-0 text-destructive" aria-hidden="true" />}
          <span>
            <span className="text-muted-foreground">Your goal, {goal.target}: </span>
            <span className={cn("font-semibold", goal.met === true ? "text-green-700 dark:text-green-400" : goal.met === false ? "text-destructive" : "font-normal text-muted-foreground")}>
              {goal.met === true ? "Met" : goal.met === false ? `Missed, ${goal.detail.charAt(0).toLowerCase()}${goal.detail.slice(1)}` : goal.detail}
            </span>
          </span>
        </p>
      )}
    </div>
  );
}

const perMinute = (count: number, durationMs: number) => (durationMs ? count / (durationMs / 60000) : 0);
const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toString();

// durationMs (the recording's length) lets the filler and pause ratings work per minute.
// pace: the good range for this kind of speech when the speaker gave a topic (lib/topic/speech-types.ts),
// with paceLabel naming it ("Persuasive speech"). Without a topic it's the usual comfortable 120 to 160.
// goals: the user's own goals (results page only; the tutorial leaves it out). The gauges and ratings keep the
// coaching targets above, because Claude's written feedback was judged against those; the goal is its own line.
export default function MetricsCards({ metrics, durationMs, pace = DEFAULT_PACE, paceLabel = "Comfortable", goals, typedTopic = false }: {
  metrics: SpeechMetrics;
  durationMs: number;
  pace?: PaceRange;
  paceLabel?: string;
  goals?: Goals;
  typedTopic?: boolean; // the speaker typed a topic: that kind of speech's pace target wins over a personal one
}) {
  // fillers a minute over the speaking span (lib/metrics/filler-rate.ts); none shown under 30 seconds
  const fillerMs = rateMs(metrics, durationMs);
  const fillerRate = fillersPerMinute(metrics.fillerCount, fillerMs);
  const pauseRate = perMinute(metrics.pauses.length, durationMs);
  const checks = goals ? checkGoals(metrics, durationMs, goals, typedTopic) : null;
  return (
    <>
    <div className="grid divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <Readout
        label="Pace"
        value={metrics.wordsPerMinute || "–"}
        unit="words / min"
        rating={describePace(metrics.wordsPerMinute, pace)}
        target={`${paceLabel}: ${pace.low} to ${pace.high}`}
        gauge={metrics.wordsPerMinute ? {
          value: metrics.wordsPerMinute, min: 60, max: 220,
          bands: [
            { to: pace.low - PACE_MARGIN, tone: "bad" }, { to: pace.low, tone: "okay" }, { to: pace.high, tone: "good" },
            { to: pace.high + PACE_MARGIN, tone: "okay" }, { to: 220, tone: "bad" },
          ],
        } : undefined}
        goal={checks?.pace}
      />
      <Readout
        label="Filler words"
        value={metrics.fillerCount}
        unit={metrics.fillerCount === 1 ? "filler" : "fillers"}
        rating={describeFillers(metrics.fillerCount, fillerMs)}
        target={fillerRate !== null
          ? `${formatRate(fillerRate)} per minute. Few: ${FILLERS_GOOD} or less`
          : `No rate under ${MIN_RATE_MS / 1000} seconds. Few: ${FILLERS_GOOD} or less a minute`}
        gauge={fillerRate !== null ? { value: fillerScore(metrics.fillerCount, fillerMs) ?? 0, min: 0, max: 12,
          bands: [{ to: FILLERS_GOOD, tone: "good" }, { to: FILLERS_HIGH, tone: "okay" }, { to: 12, tone: "bad" }] } : undefined}
        goal={checks?.fillers}
      />
      <Readout
        label="Long pauses"
        value={metrics.pauses.length}
        unit={metrics.pauses.length === 1 ? "pause" : "pauses"}
        rating={describePauses(metrics.pauses.length, durationMs)}
        target={`${oneDecimal(pauseRate)} per minute. Steady: 4 or less`}
        gauge={{ value: pauseRate, min: 0, max: 12, bands: [{ to: 4, tone: "good" }, { to: 8, tone: "okay" }, { to: 12, tone: "bad" }] }}
        goal={checks?.pauses}
      />
    </div>
    {goals && (
      <p className="mt-3 text-sm text-muted-foreground">
        {hasGoals(goals) ? "Your goals are set on the Progress page. " : "Want your own targets? "}
        <Link href="/progress#goals-heading" className="font-medium text-foreground underline underline-offset-4">
          {hasGoals(goals) ? "Change your goals" : "Set personal goals"}
        </Link>
      </p>
    )}
    </>
  );
}
