// Progress page: one section per kind of practice (free practice, impromptu, script). It says the answer first
// in one to three sentences, then shows the best take, then three small trend columns. Every number comes from
// lib/progress/progress.ts, so the sentences, the verdicts and the charts always agree.
import HelpTip from "@/components/help/help-tip";
import Link from "next/link";
import { Award } from "lucide-react";
import { Bars } from "@/components/history/progress-chart";
import { cn } from "@/lib/utils";
import {
  KIND_TITLES, MIN_TREND_TAKES, bestTake, fillerRate, formatRate, offPace, pauseRate, summarySentences, trend,
  type Direction, type MetricChange, type Take, type TakeKind,
} from "@/lib/progress/progress";

const VERDICT: Record<Direction, { text: string; className: string }> = {
  better: { text: "Better", className: "text-green-800 dark:text-green-400" },
  worse: { text: "Worse", className: "text-destructive" },
  same: { text: "About the same", className: "text-muted-foreground" },
};

const NOUN: Record<TakeKind, [string, string]> = {
  practice: ["practice take", "practice takes"], impromptu: ["impromptu take", "impromptu takes"], script: ["script take", "script takes"],
};
const count = (n: number, kind: TakeKind) => `${n} ${NOUN[kind][n === 1 ? 0 : 1]}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b), mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export default function KindSection({ kind, takes }: { kind: TakeKind; takes: Take[] }) {
  const id = `progress-${kind}`;
  const t = trend(takes);
  const best = bestTake(takes);
  const first = takes[0], last = takes[takes.length - 1];

  return (
    <section aria-labelledby={id} className="mb-8 rounded-[1.75rem] bg-accent p-6 sm:p-9">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex items-center gap-1.5"><h2 id={id} className="text-2xl font-semibold">{KIND_TITLES[kind]}</h2><HelpTip topic="trend" /></div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {count(takes.length, kind)}{takes.length > 1 ? `, ${shortDate(first.createdAt)} to ${shortDate(last.createdAt)}` : `, ${shortDate(first.createdAt)}`}
        </p>
      </div>

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-12">
        <div className="max-w-[60ch] space-y-2">
          {t ? (
            summarySentences(t, kind).map((line, i) => (
              <p key={i} className={cn("text-xl leading-snug", i === 0 ? "font-semibold" : "text-foreground")}>{line}</p>
            ))
          ) : (
            <>
              <p className="text-xl leading-snug font-semibold">Not enough to compare yet.</p>
              <p className="text-lg text-muted-foreground">
                Finish {count(MIN_TREND_TAKES - takes.length, kind).replace(/^(\d+) /, "$1 more ")} to see whether you&apos;re improving.
              </p>
            </>
          )}
        </div>
        <BestTake take={best} kind={kind} />
      </div>

      {t && <Trends takes={takes} changes={t.changes} recent={t.recentTakes} />}
    </section>
  );
}

function BestTake({ take, kind }: { take: Take | null; kind: TakeKind }) {
  return (
    <div className="self-start rounded-[1.25rem] bg-background p-5 sm:p-6">
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Award className="size-4 text-(--brand)" aria-hidden="true" /> Best take
      </p>
      {take ? (
        <>
          <Link href={`/history/${take.id}`} className="mt-2 block text-lg font-semibold [overflow-wrap:anywhere] underline-offset-4 hover:underline focus-visible:underline">
            {take.name}
          </Link>
          <p className="text-sm text-muted-foreground">{shortDate(take.createdAt)}, {Math.round(take.durationMs / 1000)} seconds</p>
          <p className="mt-3 text-base tabular-nums">
            {take.metrics.wordsPerMinute} words a minute{offPace(take) === 0 ? " (on target)" : ""}, {formatRate(fillerRate(take))} filler words
            and {formatRate(pauseRate(take))} long pauses a minute.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Picked for the steadiest pace, fewest filler words and fewest long pauses a minute. Takes under 30 seconds don&apos;t count.
          </p>
        </>
      ) : (
        <p className="mt-2 text-base text-muted-foreground">
          Shows once you have 2 {NOUN[kind][1]} of 30 seconds or more, so a short lucky clip can&apos;t win.
        </p>
      )}
    </div>
  );
}

function Trends({ takes, changes, recent }: { takes: Take[]; changes: MetricChange[]; recent: Take[] }) {
  const byMetric = (m: MetricChange["metric"]) => changes.find((c) => c.metric === m)!;
  // one target band only when every take aims for the same range (a typed topic can change it per take)
  const samePace = takes.every((t) => t.pace.low === takes[0].pace.low && t.pace.high === takes[0].pace.high);
  const pace = byMetric("pace"), fillers = byMetric("fillers"), pauses = byMetric("pauses");
  const columns = [
    {
      label: "Words per minute", values: takes.map((t) => t.metrics.wordsPerMinute), band: samePace ? takes[0].pace : undefined,
      latest: String(Math.round(median(recent.map((t) => t.metrics.wordsPerMinute)))),
      change: pace,
      detail: pace.recent === 0 ? "on target" : `${Math.round(pace.recent)} outside the target, was ${Math.round(pace.earlier)}`,
      hint: samePace ? `Aim for ${takes[0].pace.low}–${takes[0].pace.high}` : "Aim for each speech type's range",
    },
    {
      label: "Filler words a minute", values: takes.map(fillerRate), latest: formatRate(fillers.recent), change: fillers,
      detail: `was ${formatRate(fillers.earlier)}`, hint: "2 or fewer is good. A take under 30 seconds counts as 30 seconds.",
    },
    {
      label: "Long pauses a minute", values: takes.map(pauseRate), latest: formatRate(pauses.recent), change: pauses,
      detail: `was ${formatRate(pauses.earlier)}`, hint: "4 or fewer is good",
    },
  ];
  const firstDate = shortDate(takes[0].createdAt), lastDate = shortDate(takes[takes.length - 1].createdAt);
  return (
    <div className="mt-10 grid gap-8 sm:grid-cols-3">
      {columns.map((c) => {
        const verdict = VERDICT[c.change.direction];
        return (
          <div key={c.label} className="flex flex-col">
            <p className="text-sm font-medium text-muted-foreground">{c.label}, recent takes</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="text-5xl leading-none font-bold tracking-[-0.04em] text-(--brand) tabular-nums">{c.latest}</span>
              <span className="text-sm tabular-nums">
                <span className={cn("font-semibold", verdict.className)}>{verdict.text}</span>
                <span className="text-muted-foreground">, {c.detail}</span>
              </span>
            </p>
            <div className="mt-auto pt-4"><Bars values={c.values} band={c.band} /></div>
            <p className="mt-1 flex justify-between text-xs text-muted-foreground"><span>{firstDate}</span><span>{lastDate}</span></p>
            <p className="mt-2 text-sm text-muted-foreground">{c.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
