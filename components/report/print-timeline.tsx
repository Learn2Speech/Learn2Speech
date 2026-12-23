// The "Where it happened" timeline for printed reports: plain SVG (prints sharp, needs no script or animation),
// so it reads on any printer, including black and white (the ink parts use the theme's tokens, which are light in
// print and stay visible on a dark screen): speaking is a solid bar,
// a filler word is a taller dark-orange bar with a dot over it, a long pause is a bracket under the line.
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { TranscriptWord } from "@/lib/transcription/types";
import { BINS, voicedBins } from "@/components/results/speech-timeline";
import { clock } from "@/lib/report/report";

const W = 720, H = 110, BASE = 70, BAR_MAX = 58;

// clean: the longest stretch with no filler or long pause (lib/metrics/clean-stretch.ts), a pale band behind the bars
export default function PrintTimeline({ metrics, durationMs, words, clean = null }: {
  metrics: SpeechMetrics; durationMs: number; words: TranscriptWord[]; clean?: { startMs: number; endMs: number } | null;
}) {
  if (!durationMs) return null;
  const voiced = voicedBins(words, durationMs);
  const binW = W / BINS;
  const x = (ms: number) => Math.min(W, (ms / durationMs) * W);
  const fillerBins = new Set(metrics.fillers.map((f) => Math.min(BINS - 1, Math.floor((f.startMs / durationMs) * BINS))));
  // about 10 labels at most, however long the upload
  const stepMs = durationMs <= 60_000 ? 10_000 : durationMs <= 300_000 ? 30_000 : 60_000 * Math.ceil(durationMs / 600_000);
  const ticks: number[] = [];
  for (let t = 0; t <= durationMs; t += stepMs) ticks.push(t);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMid meet" className="h-auto w-full" role="img"
        aria-label={`Timeline of the ${clock(durationMs)} recording: ${metrics.fillerCount} filler words and ${metrics.pauses.length} long pauses marked.`}>
        {clean && <rect x={x(clean.startMs)} y={2} width={Math.max(2, x(clean.endMs) - x(clean.startMs))} height={BASE + 2} rx={6} className="fill-accent" />}
        {voiced.map((level, i) => {
          const filler = fillerBins.has(i);
          const h = filler ? BAR_MAX : level > 0 ? 8 + level * (BAR_MAX - 14) : 2;
          return (
            <g key={i}>
              <rect x={i * binW + 0.75} y={BASE - h} width={binW - 1.5} height={h} rx={1}
                fill={filler ? "#C4521C" : level > 0 ? "#1B8591" : "#B8C2C0"} />
              {filler && <circle cx={i * binW + binW / 2} cy={BASE - BAR_MAX - 6} r={2.6} fill="#C4521C" />}
            </g>
          );
        })}
        {metrics.pauses.map((p, i) => (
          <path key={i} d={`M${x(p.startMs)} ${BASE + 6} v6 H${Math.max(x(p.startMs) + 2, x(p.startMs + p.durationMs))} v-6`}
            fill="none" className="stroke-foreground" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
        ))}
        <line x1={0} x2={W} y1={BASE + 20} y2={BASE + 20} className="stroke-muted-foreground" strokeWidth={0.75} />
        {ticks.map((t, i) => (
          <text key={t} x={x(t)} y={BASE + 34} fontSize={10} className={`fill-muted-foreground max-sm:text-[20px] ${ticks.length > 7 && i % 2 ? "max-sm:hidden" : ""}`}
            textAnchor={i === 0 ? "start" : t + stepMs > durationMs && x(t) > W - 30 ? "end" : "middle"}>{clock(t)}</text>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><svg width="6" height="12" aria-hidden="true"><rect width="6" height="12" fill="#1B8591" /></svg> speaking</span>
        <span className="inline-flex items-center gap-1.5"><svg width="10" height="14" aria-hidden="true"><circle cx="5" cy="2.5" r="2.5" fill="#C4521C" /><rect x="2" y="6" width="6" height="8" fill="#C4521C" /></svg> filler word</span>
        <span className="inline-flex items-center gap-1.5"><svg width="16" height="8" aria-hidden="true"><path d="M1 1 v6 H15 v-6" fill="none" className="stroke-foreground" strokeWidth="1.2" /></svg> long pause</span>
        {clean && <span className="inline-flex items-center gap-1.5"><svg width="16" height="10" aria-hidden="true"><rect width="16" height="10" rx="3" className="fill-accent" /></svg> longest clean stretch</span>}
      </figcaption>
    </figure>
  );
}
