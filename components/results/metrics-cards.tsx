// The three numbers we measured, as rows beside "What to work on". Each is plotted on its own scale so you can see
// where you landed against the target, instead of a bare number. The bands below are the same cutoffs
// lib/metrics/describe.ts uses for the rating, so the picture and the words always agree.
// Display only: the math and the ratings live in lib/metrics.
import HelpTip from "@/components/help/help-tip";
import type { HelpTopic } from "@/components/help/help-topics";
import { describeFillers, describePace, describePauses, PACE_MARGIN, type Rating } from "@/lib/metrics/describe";
import type { SpeechMetrics } from "@/lib/metrics/types";
import { DEFAULT_PACE, type PaceRange } from "@/lib/topic/speech-types";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { checkGoals, hasGoals, type GoalCheck, type Goals } from "@/lib/goals/goals";
import { cn } from "@/lib/utils";
import { pauseQuality } from "@/lib/metrics/pause-quality";
import type { TranscriptWord } from "@/lib/transcription/types";
import { topFiller } from "@/lib/metrics/filler-breakdown";
import { FILLERS_GOOD, FILLERS_HIGH, fillerScore, fillersPerMinute, formatRate, MIN_RATE_MS, rateMs } from "@/lib/metrics/filler-rate";

type Band = { to: number; tone: Rating["tone"] };

// good = the teal mark color, okay = a mid wash, bad = a faint wash
const BAND_STYLE: Record<Rating["tone"], string> = {
  good: "stroke-teal-mark",
  okay: "stroke-foreground/30",
  bad: "stroke-foreground/12",
};

// A half-circle dial, like a speedometer: the bands run left to right along the arc and the orange dot is you.
export const paceBands = (pace: PaceRange): Band[] => [
  { to: pace.low - PACE_MARGIN, tone: "bad" }, { to: pace.low, tone: "okay" }, { to: pace.high, tone: "good" },
  { to: pace.high + PACE_MARGIN, tone: "okay" }, { to: 220, tone: "bad" },
];
export const FILLER_BANDS: Band[] = [{ to: FILLERS_GOOD, tone: "good" }, { to: FILLERS_HIGH, tone: "okay" }, { to: 12, tone: "bad" }];
export const PAUSE_BANDS: Band[] = [{ to: 4, tone: "good" }, { to: 8, tone: "okay" }, { to: 12, tone: "bad" }];

const ARC = "M 14 100 A 86 86 0 0 1 186 100"; // center 100,100, radius 86

export function Gauge({ value, min, max, bands }: { value: number; min: number; max: number; bands: Band[] }) {
  const part = (n: number) => (Math.min(Math.max(n, min), max) - min) / (max - min); // 0 = left end, 1 = right end
  const angle = Math.PI * (1 - part(value));
  return (
    <svg viewBox="0 0 200 112" aria-hidden="true" className="absolute inset-x-0 top-0 h-auto w-full fill-none">
      {bands.map((band, i) => {
        const from = part(i === 0 ? min : bands[i - 1].to); // each band starts where the one before ends
        const gap = i === bands.length - 1 ? 0 : 0.012;
        return <path key={i} d={ARC} pathLength={1} strokeWidth={14} strokeDasharray={`0 ${from} ${part(band.to) - from - gap} 2`} className={BAND_STYLE[band.tone]} />;
      })}
      {/* where you landed (rounded, so the server and the browser write the same number) */}
      <circle cx={(100 + 86 * Math.cos(angle)).toFixed(2)} cy={(100 - 86 * Math.sin(angle)).toFixed(2)} r={10} strokeWidth={4} className="sweep fill-orange stroke-background"
        style={{ "--sweep": `${Math.round(-180 * part(value))}deg` } as React.CSSProperties} />
    </svg>
  );
}

type ReadoutProps = {
  help: HelpTopic;
  label: string;
  value: number | string;
  unit: string;
  rating: Rating;
  target: string;
  gauge?: { value: number; min: number; max: number; bands: Band[] }; // left out when there's nothing to place
  goal?: GoalCheck | null; // the user's own goal for this number (lib/goals), judged now, not when it was saved
  note?: string | null; // one extra fact under the target (fillers: the most-used word)
  aside?: string | null; // a muted line under the note: what it tends to mean, and where it came from
};

// One number as a row: its dial on the left, what it means on the right, anything longer underneath.
function Readout({ help, label, value, unit, rating, target, gauge, goal, note, aside }: ReadoutProps) {
  return (
    <li>
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-4 py-2 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
        {/* the number sits inside its dial, with its unit under it so three digits never touch the arc */}
        <div className="text-center">
          <div className="relative flex aspect-[200/112] w-full items-end justify-center">
            {gauge && <Gauge {...gauge} />}
            <p className="text-3xl leading-none font-bold tracking-[-0.04em] tabular-nums sm:text-5xl">
              {/* counts up to it (globals.css); screen readers get the number itself */}
              {typeof value === "number" ? <><span className="sr-only">{value}</span><span aria-hidden="true" className="count-up" style={{ "--to": value } as React.CSSProperties} /></> : value}
            </p>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{unit}</p>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1"><h3 className="text-base text-muted-foreground">{label}</h3><HelpTip topic={help} /></div>
          <p className="text-lg leading-snug font-semibold">{rating.label}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{target}</p>
        </div>
        {(goal || note || aside) && (
          <div className="col-span-2 mt-3 space-y-1">
            {/* the personal goal sits beside the coaching target: hit or miss in words, with an icon, never colour alone */}
            {goal && (
              <p className="flex items-start gap-1.5">
                {goal.met === true && <Check className="mt-0.5 size-4.5 shrink-0 text-green-800 dark:text-green-400" aria-hidden="true" />}
                {goal.met === false && <X className="mt-0.5 size-4.5 shrink-0 text-destructive" aria-hidden="true" />}
                <span>
                  <span className="text-muted-foreground">Your goal, {goal.target}: </span>
                  <span className={cn("font-semibold", goal.met === true ? "text-green-800 dark:text-green-400" : goal.met === false ? "text-destructive" : "font-normal text-muted-foreground")}>
                    {goal.met === true ? "Met" : goal.met === false ? `Missed, ${goal.detail.charAt(0).toLowerCase()}${goal.detail.slice(1)}` : goal.detail}
                  </span>
                </span>
              </p>
            )}
            {note && <p className="max-w-[60ch]">{note}</p>}
            {aside && <p className="max-w-[60ch] text-sm text-muted-foreground">{aside}</p>}
          </div>
        )}
      </div>
    </li>
  );
}

const perMinute = (count: number, durationMs: number) => (durationMs ? count / (durationMs / 60000) : 0);
const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toString();

// durationMs (the recording's length) lets the filler and pause ratings work per minute.
// pace: the good range for this kind of speech when the speaker gave a topic (lib/topic/speech-types.ts),
// with paceLabel naming it ("Persuasive speech"). Without a topic it's the usual comfortable 120 to 160.
// goals: the user's own goals (results page only; the tutorial leaves it out). The gauges and ratings keep the
// coaching targets above, because Claude's written feedback was judged against those; the goal is its own line.
export default function MetricsCards({ metrics, durationMs, pace = DEFAULT_PACE, paceLabel = "Comfortable", goals, typedTopic = false, words, dramatic = false }: {
  metrics: SpeechMetrics;
  durationMs: number;
  pace?: PaceRange;
  paceLabel?: string;
  goals?: Goals;
  typedTopic?: boolean; // the speaker typed a topic: that kind of speech's pace target wins over a personal one
  words?: TranscriptWord[]; // the transcript's words: where each long pause fell (lib/metrics/pause-quality.ts)
  dramatic?: boolean; // a dramatic reading, where a mid-sentence pause can be on purpose
}) {
  // fillers a minute over the speaking span (lib/metrics/filler-rate.ts); none shown under 30 seconds
  const fillerMs = rateMs(metrics, durationMs);
  const fillerRate = fillersPerMinute(metrics.fillerCount, fillerMs);
  const pauseRate = perMinute(metrics.pauses.length, durationMs);
  // beside the pause count, never instead of it, so History still compares the same number
  const pauseSplit = words ? pauseQuality(metrics.pauses, words, dramatic) : null;
  const checks = goals ? checkGoals(metrics, durationMs, goals, typedTopic) : null;
  return (
    <>
    <ul className="rows mt-3">
      <Readout
        help="pace"
        label="Pace"
        value={metrics.wordsPerMinute || "–"}
        unit="words / min"
        rating={describePace(metrics.wordsPerMinute, pace)}
        target={`${paceLabel}: ${pace.low} to ${pace.high}`}
        gauge={metrics.wordsPerMinute ? {
          value: metrics.wordsPerMinute, min: 60, max: 220,
          bands: paceBands(pace),
        } : undefined}
        goal={checks?.pace}
      />
      <Readout
        help="fillers"
        label="Filler words"
        value={metrics.fillerCount}
        unit={metrics.fillerCount === 1 ? "filler" : "fillers"}
        rating={describeFillers(metrics.fillerCount, fillerMs)}
        target={fillerRate !== null
          ? `${formatRate(fillerRate)} per minute. Few: ${FILLERS_GOOD} or less`
          : `Under ${MIN_RATE_MS / 1000} seconds, so rated as ${MIN_RATE_MS / 1000}. Few: ${FILLERS_GOOD} or less a minute`}
        // the dial shows what the rating was judged on: a take under 30 seconds counts as 30 (lib/metrics/filler-rate.ts)
        gauge={fillerMs > 0 ? { value: fillerScore(metrics.fillerCount, fillerMs) ?? 0, min: 0, max: 12, bands: FILLER_BANDS } : undefined}
        goal={checks?.fillers}
        // the most-used word, only when it clearly leads; the breakdown further down has every word
        note={topFiller(metrics.fillers)?.sentence}
      />
      <Readout
        help="pauses"
        label="Long pauses"
        value={metrics.pauses.length}
        unit={metrics.pauses.length === 1 ? "pause" : "pauses"}
        rating={describePauses(metrics.pauses.length, durationMs)}
        target={`${oneDecimal(pauseRate)} per minute. Steady: 4 or less`}
        gauge={{ value: pauseRate, min: 0, max: 12, bands: PAUSE_BANDS }}
        goal={checks?.pauses}
        note={pauseSplit?.summary}
        aside={pauseSplit?.detail}
      />
    </ul>
    {goals && (
      <p className="mt-4 text-sm text-muted-foreground">
        {hasGoals(goals) ? "Your goals are set on the Progress page. " : "Want your own targets? "}
        <Link href="/progress#goals-heading" className="font-medium text-foreground underline underline-offset-4">
          {hasGoals(goals) ? "Change your goals" : "Set personal goals"}
        </Link>
      </p>
    )}
    </>
  );
}
