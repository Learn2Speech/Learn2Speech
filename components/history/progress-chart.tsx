// Progress over time on the History page: one small bar chart per metric, oldest recording on the left,
// newest on the right. Each column says where you are now and whether that's better or worse than your
// first recording, so the chart answers "am I improving?" without reading the bars. The pace chart shows
// the target range as a teal band (the same 120–160 range the results gauge uses). Plain SVG, no library.
import LocalDate from "@/components/local-date";
import type { SpeechMetrics } from "@/lib/metrics/types";
import { DEFAULT_PACE } from "@/lib/topic/speech-types";
import { cn } from "@/lib/utils";

export type ProgressPoint = { createdAt: string; metrics: SpeechMetrics };

// how far a pace is outside the target range (0 = inside it)
const offPace = (wpm: number) => (wpm < DEFAULT_PACE.low ? DEFAULT_PACE.low - wpm : wpm > DEFAULT_PACE.high ? wpm - DEFAULT_PACE.high : 0);

const CHARTS = [
  {
    label: "Words per minute", name: "pace", pick: (m: SpeechMetrics) => m.wordsPerMinute, band: DEFAULT_PACE,
    hint: `Aim for ${DEFAULT_PACE.low}–${DEFAULT_PACE.high}`,
    score: offPace, // lower score = better
  },
  { label: "Filler words", name: "filler words", pick: (m: SpeechMetrics) => m.fillerCount, hint: "Lower is better", score: (n: number) => n },
  { label: "Long pauses", name: "long pauses", pick: (m: SpeechMetrics) => m.pauses.length, hint: "Lower is better", score: (n: number) => n },
];

const VERDICT = {
  better: { text: "Better", className: "text-green-800 dark:text-green-400" },
  worse: { text: "Worse", className: "text-destructive" },
  same: { text: "Same", className: "text-muted-foreground" },
};

const W = 300, H = 90;

// One rounded bar per recording, like the bars in our logo; the newest is solid. Bars start at zero, so their
// heights compare honestly.
export function Bars({ values, band }: { values: number[]; band?: { low: number; high: number } }) {
  const max = Math.max(...values, band ? band.high + 10 : 1);
  const height = (v: number) => Math.max(4, (v / max) * H); // zero still shows as a dot
  const step = W / values.length;
  const width = Math.min(22, step * 0.6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full text-(--brand)" aria-hidden="true">
      {band && <rect width={W} y={H - height(band.high)} height={height(band.high) - height(band.low)} rx={6} className="fill-current opacity-20" />}
      {values.map((v, i) => (
        <rect key={i} x={i * step + (step - width) / 2} y={H - height(v)} width={width} height={height(v)} rx={Math.min(width, height(v)) / 2}
          className={i === values.length - 1 ? "fill-teal-mark" : "fill-foreground/25"} />
      ))}
    </svg>
  );
}

type Direction = "better" | "worse" | "same";

// "pace", "pace and filler words", "pace, filler words and long pauses"
// "pace has" but "filler words have": plural when there are several, or the one name is plural
const plural = (names: string[]) => names.length > 1 || names[0].endsWith("s");
const join = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// One or two plain sentences under the heading, written from the same verdicts as the columns (first vs
// latest recording), so the summary and the chart always agree. Code, not AI: instant, free, always matches.
function summary(directions: { name: string; direction: Direction }[]): string {
  const of = (d: Direction) => directions.filter((x) => x.direction === d).map((x) => x.name);
  const better = of("better"), worse = of("worse");
  if (better.length === directions.length) return `Great progress: your ${join(better)} are all better than your first recording. Keep it up.`;
  if (better.length && worse.length) return `Your ${join(better)} ${plural(better) ? "have" : "has"} improved since your first recording. Keep working on your ${join(worse)}.`;
  if (better.length) return `Your ${join(better)} ${plural(better) ? "have" : "has"} improved since your first recording, and nothing got worse.`;
  if (worse.length) return `Your ${join(worse)} ${plural(worse) ? "are" : "is"} not as good as your first recording yet. Pick one tip from your latest feedback and try it next time.`;
  return "About the same as your first recording. Try one tip from your latest feedback in your next practice.";
}

const shortDate = (iso: string) => <LocalDate iso={iso} month="short" day="numeric" />;

// className: lets History drop the bottom margin when the chart sits in the pinnable wrapper
export default function ProgressChart({ points, title = "Your progress", className }: { points: ProgressPoint[]; title?: string; className?: string }) {
  const id = `progress-${title.toLowerCase().replace(/\W+/g, "-")}`;
  // one recording isn't a trend yet: keep the section so people know the charts are coming
  if (points.length < 2) {
    return (
      <section aria-labelledby={id} className={cn("mb-10 rounded-[1.75rem] bg-accent p-6 sm:p-9", className)}>
        <h2 id={id} className="text-2xl font-semibold">{title}</h2>
        <p className="mt-3 text-lg text-muted-foreground">
          Not enough recordings yet. Finish {points.length === 0 ? "2 recordings" : "1 more recording"} to see how you&apos;re improving.
        </p>
      </section>
    );
  }
  const firstDate = shortDate(points[0].createdAt), lastDate = shortDate(points[points.length - 1].createdAt);
  const rows = CHARTS.map((chart) => {
    const values = points.map((p) => chart.pick(p.metrics));
    const first = values[0], latest = values[values.length - 1];
    const diff = chart.score(latest) - chart.score(first);
    const direction: Direction = diff < 0 ? "better" : diff > 0 ? "worse" : "same";
    return { chart, values, first, latest, direction };
  });
  return (
    <section aria-labelledby={id} className={cn("mb-10 rounded-[1.75rem] bg-accent p-6 sm:p-9", className)}>
      {/* the answer in words on the left, the three charts beside it */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] lg:gap-8">
      <div>
        <h2 id={id} className="text-2xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">{points.length} recordings, {firstDate} to {lastDate}</p>
        <p className="mt-4 text-pretty">{summary(rows.map((r) => ({ name: r.chart.name, direction: r.direction })))}</p>
      </div>
      <div className="grid gap-8 sm:grid-cols-3">
        {rows.map(({ chart, values, first, latest, direction }) => {
          const verdict = VERDICT[direction];
          const moved = latest === first ? "no change" : `${latest > first ? "up" : "down"} ${Math.abs(latest - first)}`;
          return (
            <div key={chart.label} className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{chart.label}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
                <span className="text-5xl leading-none font-bold tracking-[-0.04em] text-(--brand) tabular-nums">{latest}</span>
                <span className="text-sm tabular-nums">
                  <span className={cn("font-semibold", verdict.className)}>{verdict.text}</span>
                  <span className="text-muted-foreground">, {moved} since your first</span>
                </span>
              </p>
              <div className="mt-auto pt-4"><Bars values={values} band={chart.band} /></div>
              <p className="mt-1 flex justify-between text-xs text-muted-foreground"><span>{firstDate}</span><span>{lastDate}</span></p>
              <p className="mt-2 text-sm text-muted-foreground">{chart.hint}</p>
              <p className="sr-only">Went from {first} to {latest} over {values.length} recordings: {verdict.text.toLowerCase()}.</p>
            </div>
          );
        })}
      </div>
      </div>
    </section>
  );
}
