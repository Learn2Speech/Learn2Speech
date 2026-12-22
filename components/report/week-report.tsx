"use client"; // works out "this week" in the reader's own time zone
// The week report (app/(app)/progress/report): the last 7 days of practice, or an earlier 7 days with Previous
// week, for a teacher or coach. The days are the reader's own (browser time zone), so a run at 11pm counts on
// the day it was made. Numbers come from lib/report/report.ts; no transcripts or topics, only names and numbers.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ReportFrame from "@/components/report/report-frame";
import { Button } from "@/components/ui/button";
import { addDays, dayKey } from "@/lib/streak/streak";
import { clock, METHOD_NOTE, oneDecimal, weekReport, type WeekStats } from "@/lib/report/report";
import { describeGoals, hasGoals, type Goals } from "@/lib/goals/goals";
import { KIND_TITLES, type Take } from "@/lib/progress/progress";

const noop = () => () => {};
const KIND_SHORT = { practice: "Practice", impromptu: "Impromptu", script: "Script" } as const;
const day = (key: string, year = false) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(year && { year: "numeric" }), timeZone: "UTC" });

export default function WeekReport({ takes, goals }: { takes: Take[]; goals: Goals }) {
  // the browser's time zone; unknown while the page is drawn on the server
  const timeZone = useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => null);
  const [weeksBack, setWeeksBack] = useState(0);
  const prevRef = useRef<HTMLButtonElement>(null), nextRef = useRef<HTMLButtonElement>(null);
  // a press that disables its own button (first or last week) hands focus to the other one
  // (after the update has re-enabled the other button)
  const pendingFocus = useRef<HTMLButtonElement | null>(null);
  const go = (weeks: number, disablesSelf: boolean, other: React.RefObject<HTMLButtonElement | null>) => {
    if (disablesSelf) pendingFocus.current = other.current;
    setWeeksBack(weeks);
  };
  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target) setTimeout(() => target.focus(), 0);
  }, [weeksBack]);
  const back = { href: "/progress", label: "Back to Progress" };
  const note = "This report lists your recordings' names and numbers for the week. It doesn't include what you said or your topics.";
  if (!timeZone) return <ReportFrame back={back} note={note}><p className="text-muted-foreground">Loading...</p></ReportFrame>;

  const today = dayKey(new Date(), timeZone);
  const to = addDays(today, -7 * weeksBack), from = addDays(to, -6), beforeFrom = addDays(from, -7);
  const keyOf = (t: Take) => dayKey(new Date(t.createdAt), timeZone);
  const report = weekReport(takes, from, to, beforeFrom, keyOf, goals);
  const oldest = takes.length ? keyOf(takes[0]) : today;

  return (
    <ReportFrame back={back} note={note}>
      <div className="mb-6 flex items-center gap-2 print:hidden">
        <Button ref={prevRef} type="button" variant="outline" onClick={() => go(weeksBack + 1, addDays(from, -7) <= oldest, nextRef)} disabled={from <= oldest} className="border-foreground/30!">
          <ChevronLeft /> Previous week
        </Button>
        <Button ref={nextRef} type="button" variant="outline" onClick={() => go(weeksBack - 1, weeksBack === 1, prevRef)} disabled={weeksBack === 0} className="border-foreground/30!">
          Next week <ChevronRight />
        </Button>
      </div>
      <header className="mb-6 print:mb-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Weekly speaking practice report</p>
        <h1 aria-live="polite" className="mt-1 text-3xl leading-tight font-semibold">{day(from)} – {day(to, true)}</h1>
      </header>

      <div className="report-stack space-y-6">
        <Section title="Summary">
          {report.sentences.map((s) => <p key={s} className="report-lead text-lg leading-snug">{s}</p>)}
        </Section>

        {report.stats.takes > 0 && (
          <Section title="This week and the week before">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="text-muted-foreground">
                <tr><th className="pb-1 font-medium"><span className="sr-only">Measure</span></th><th className="pb-1 font-medium">This week</th><th className="pb-1 font-medium">Week before</th></tr>
              </thead>
              <tbody>
                <StatRow label="Practice runs" pick={(s) => String(s.takes)} now={report.stats} before={report.before} />
                <StatRow label="Time speaking" pick={(s) => (s.takes ? clock(s.totalMs) : "–")} now={report.stats} before={report.before} />
                <StatRow label="Pace (words a minute)" pick={(s) => (s.wpm === null ? "–" : String(Math.round(s.wpm)))} now={report.stats} before={report.before} />
                <StatRow label="Filler words a minute" pick={(s) => (s.fillersPerMin === null ? "–" : oneDecimal(s.fillersPerMin))} now={report.stats} before={report.before} />
                <StatRow label="Long pauses a minute" pick={(s) => (s.pausesPerMin === null ? "–" : oneDecimal(s.pausesPerMin))} now={report.stats} before={report.before} />
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">Pace, filler words and long pauses are the middle value of the week&apos;s runs, so one unusual run doesn&apos;t change them much.</p>
          </Section>
        )}

        {report.goals && report.stats.takes > 0 && (
          <Section title="Personal goals">
            <p className="text-sm">
              Goals: {describeGoals(goals)}. Met {report.goals.met} of {report.goals.judged} {report.goals.judged === 1 ? "check" : "checks"} this week.
            </p>
          </Section>
        )}

        {report.rows.length > 0 && (
          <Section title="Every run">
            {/* 8 columns are wider than a phone: the table scrolls sideways there (focusable, for the keyboard) */}
            <div role="region" aria-label="Every run, table" tabIndex={0} className="overflow-x-auto rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none print:overflow-visible">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="pb-1 pr-2 font-medium">Day</th><th className="pb-1 pr-2 font-medium">Name</th><th className="pb-1 pr-2 font-medium">Kind</th>
                    <th className="pb-1 pr-2 font-medium">Length</th><th className="pb-1 pr-2 font-medium">Pace</th><th className="pb-1 pr-2 font-medium">Fillers/min</th>
                    <th className="pb-1 pr-2 font-medium">Pauses/min</th>{hasGoals(goals) && <th className="pb-1 font-medium">Goals met</th>}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => (
                    <tr key={r.take.id} className="break-inside-avoid border-t align-top">
                      <td className="py-1.5 pr-2 whitespace-nowrap">{day(keyOf(r.take))}</td>
                      <td className="py-1.5 pr-2"><span className="block min-w-28 wrap-anywhere">{r.take.name}</span></td>
                      <td className="py-1.5 pr-2" title={KIND_TITLES[r.take.kind]}>{KIND_SHORT[r.take.kind]}</td>
                      <td className="py-1.5 pr-2">{clock(r.take.durationMs)}</td>
                      <td className="py-1.5 pr-2">{r.take.metrics.wordsPerMinute}</td>
                      <td className="py-1.5 pr-2">{oneDecimal(r.fillersPerMin)}</td>
                      <td className="py-1.5 pr-2">{oneDecimal(r.pausesPerMin)}</td>
                      {hasGoals(goals) && <td className="py-1.5">{r.goalsJudged ? `${r.goalsMet} of ${r.goalsJudged}` : "–"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Only finished runs of 15 seconds or more; the same audio uploaded twice is counted once.</p>
          </Section>
        )}

        <footer className="break-inside-avoid border-t pt-3 text-xs leading-relaxed text-muted-foreground">
          <p>{METHOD_NOTE}</p>
          <p className="mt-1">Made with Learn2Speech.</p>
        </footer>
      </div>
    </ReportFrame>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-foreground pt-3">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StatRow({ label, pick, now, before }: { label: string; pick: (s: WeekStats) => string; now: WeekStats; before: WeekStats }) {
  return (
    <tr className="border-t">
      <td className="py-1.5 pr-3 font-medium">{label}</td>
      <td className="py-1.5 pr-3">{pick(now)}</td>
      <td className="py-1.5 text-muted-foreground">{before.takes ? pick(before) : "–"}</td>
    </tr>
  );
}

