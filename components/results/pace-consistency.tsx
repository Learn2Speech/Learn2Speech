// Results page: "Pace across the take". The answer in a sentence ("You sped up: about 135 words a minute in the
// first half, about 190 in the second."), then a small line with a dot and a number for each part, over the
// target pace as a faint teal band. All the math is in lib/metrics/pace-consistency.ts. Shown under the three
// numbers, in the 5/7 split; left out when the take is too short to compare parts.
import { paceConsistency } from "@/lib/metrics/pace-consistency";
import type { TranscriptWord } from "@/lib/transcription/types";
import { DEFAULT_PACE, type PaceRange, type SpeechType } from "@/lib/topic/speech-types";

const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export default function PaceConsistency({ words, durationMs, pace = DEFAULT_PACE, speechType }: {
  words: TranscriptWord[];
  durationMs: number;
  pace?: PaceRange;
  speechType?: SpeechType;
}) {
  const c = paceConsistency(words, durationMs, speechType);
  if (!c) return null;

  const measured = c.parts.filter((p): p is typeof p & { wpm: number } => p.wpm !== null);
  const lo = Math.min(c.slowest.wpm, pace.low) - 15, hi = Math.max(c.fastest.wpm, pace.high) + 15;
  const start = c.parts[0].startMs, end = c.parts[c.parts.length - 1].endMs;
  // x and y as percentages of the chart box; 6% room at each side so the edge labels fit
  const x = (ms: number) => 6 + ((ms - start) / (end - start)) * 88;
  const y = (wpm: number) => ((hi - wpm) / (hi - lo)) * 100;
  const points = measured.map((p) => ({ part: p, left: x((p.startMs + p.endMs) / 2), top: y(p.wpm) }));

  return (
    <section aria-labelledby="pace-consistency" className="grid gap-8 border-t border-foreground pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <h2 id="pace-consistency" className="text-2xl font-semibold">Pace across the take</h2>
        <p className="mt-3 text-lg font-medium">{c.rating.label}</p>
        <p className="mt-1 max-w-[45ch] text-lg leading-relaxed">{c.headline}</p>
        <p className="mt-3 max-w-[50ch] text-base text-muted-foreground">{c.detail}</p>
      </div>

      <div>
        {/* the line: the band and line are SVG stretched to the box; dots and numbers are HTML so they stay round and readable */}
        <div aria-hidden="true" className="relative mt-6 mb-7 h-32 sm:h-36">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-(--brand)">
            <rect x={0} width={100} y={y(pace.high)} height={y(pace.low) - y(pace.high)} className="fill-current opacity-15" />
            <polyline points={points.map((p) => `${p.left},${p.top}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2}
              vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          {points.map(({ part, left, top }, i) => {
            // a low point's number goes under its dot, so the line doesn't run through it
            const low = [points[i - 1], points[i + 1]].every((n) => !n || n.part.wpm > part.wpm);
            return (
            <span key={part.startMs} className="absolute" style={{ left: `${left}%`, top: `${top}%` }}>
              <span className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-background bg-(--brand) box-content" />
              <span className={`absolute -translate-x-1/2 text-sm font-medium tabular-nums ${low ? "translate-y-2.5" : "-translate-y-[calc(100%+10px)]"}`}>{part.wpm}</span>
            </span>
            );
          })}
        </div>
        <p aria-hidden="true" className="mt-3 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{clock(start)}</span>
          <span className="flex items-center gap-1.5"><span className="inline-block size-2.5 bg-(--brand) opacity-30" />Target {pace.low}&ndash;{pace.high}</span>
          <span>{clock(end)}</span>
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Words a minute in each part{measured.length < c.parts.length ? ". A part with too few words isn't shown" : ""}.</p>
        <ul className="sr-only">
          <li>Target pace: {pace.low} to {pace.high} words a minute.</li>
          {measured.map((p) => <li key={p.startMs}>Part {c.parts.indexOf(p) + 1}, {clock(p.startMs)} to {clock(p.endMs)}: {p.wpm} words a minute.</li>)}
        </ul>
      </div>
    </section>
  );
}
