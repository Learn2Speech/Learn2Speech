// Results page: "Your filler words": the answer in a sentence ("“Um” is 70% of your filler words. 3 fewer than
// your last take."), then a bar per word with its count, its share (from 5 fillers up) and the change since the
// last take. All from lib/metrics/filler-breakdown.ts. Shown under the three numbers, in the 5/7 split.
import { FILLER_WORDS } from "@/lib/metrics/fillers";
import { fillerBreakdown, type Previous } from "@/lib/metrics/filler-breakdown";
import type { FillerHit } from "@/lib/metrics/types";
import { cn } from "@/lib/utils";

const listWords = (words: string[]) => `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

function Change({ count, before }: { count: number; before: number | null }) {
  if (before === null) return <span className="text-muted-foreground">not counted last time</span>;
  const diff = count - before;
  if (diff === 0) return <span className="text-muted-foreground">same as last time</span>;
  // fewer is better: green going down, red going up, always in words
  return (
    <span className={diff < 0 ? "text-green-700 dark:text-green-400" : "text-destructive"}>
      {diff < 0 ? `down ${-diff}` : `up ${diff}`}
      <span className="text-muted-foreground">, was {before}</span>
    </span>
  );
}

export default function FillerBreakdown({ fillers, createdAt, durationMs, previous }: {
  fillers: FillerHit[];
  createdAt: string;
  durationMs: number;
  previous?: Previous | null;
}) {
  const b = fillerBreakdown(fillers, createdAt, durationMs, previous ?? null);
  // nothing to break down and nothing to compare: the Filler words card above already says 0
  if (b.rows.length === 0) return null;
  const max = Math.max(...b.rows.map((r) => Math.max(r.count, r.before ?? 0)), 1);

  return (
    <section aria-labelledby="filler-breakdown" className="grid gap-8 border-t border-foreground pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <h2 id="filler-breakdown" className="text-2xl font-semibold">Your filler words</h2>
        <p className="mt-3 max-w-[45ch] text-lg leading-relaxed">{b.headline}</p>
        {b.lengthsDiffer && b.totalBefore !== null && (
          <p className="mt-2 max-w-[45ch] text-sm text-muted-foreground">Your last take was a different length, so compare the counts with care.</p>
        )}
        <p className="mt-4 max-w-[45ch] text-sm text-muted-foreground">
          We count {listWords(FILLER_WORDS.map((w) => `\u201c${w}\u201d`))}. Words like &ldquo;like&rdquo; and &ldquo;you know&rdquo; aren&apos;t
          counted, because they&apos;re often used correctly.
        </p>
      </div>
      <ul className="divide-y border-y">
        {b.rows.map((r) => (
          <li key={r.word} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_14.5rem]">
            <span className="text-lg font-medium">
              <mark className="rounded bg-highlight/30 px-1 text-foreground">{r.word}</mark>
            </span>
            {/* the bar is a picture of the count, which is also written out next to it */}
            <span aria-hidden="true" className="relative h-2 rounded-full bg-foreground/8">
              <span className={cn("absolute inset-y-0 left-0 rounded-full bg-teal-mark", r.count === 0 && "hidden")}
                style={{ width: `${(r.count / max) * 100}%` }} />
            </span>
            <span className="col-start-2 text-sm tabular-nums sm:col-start-3 sm:text-right">
              <span className="font-semibold">&times;{r.count}</span>
              {r.percent !== null && r.count > 0 && <span className="text-muted-foreground"> &middot; {r.percent}%</span>}
              {previous && <> &middot; <Change count={r.count} before={r.before} /></>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
