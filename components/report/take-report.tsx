// One take's printable report (app/(app)/history/[id]/report): date, length, the three numbers with what they're
// judged against, personal goals, which filler words, the timeline, the coach's summary, strengths and things to
// work on, and (unless unticked) the transcript on its own page. Display only; the page loads the data.
import LocalDate from "@/components/local-date";
import ReportFrame from "@/components/report/report-frame";
import PrintTimeline from "@/components/report/print-timeline";
import type { Recording } from "@/lib/recording-types";
import { formatClock, impromptuFromRow } from "@/lib/impromptu/topics";
import { checkGoals, type GoalCheck, type Goals } from "@/lib/goals/goals";
import { fillerBreakdown, topFiller } from "@/lib/metrics/filler-breakdown";
import { DEFAULT_PACE, speechTypeInfo } from "@/lib/topic/speech-types";
import { AI_NOTE, clock, METHOD_NOTE, metricLines } from "@/lib/report/report";
import { paceConsistency } from "@/lib/metrics/pace-consistency";
import { pauseQuality } from "@/lib/metrics/pause-quality";
import { longestCleanStretch } from "@/lib/metrics/clean-stretch";
import { impromptuTime, scriptTime } from "@/lib/metrics/time-target";

type Done = Recording & { metrics: NonNullable<Recording["metrics"]>; feedback: NonNullable<Recording["feedback"]>; transcript: NonNullable<Recording["transcript"]> };

const RATING_WORD = { strong: "Strong", okay: "Okay", weak: "Needs work" } as const;

// keep: don't split this section across pages (the long lists may split rather than leave a gap)
function Section({ title, keep = true, children }: { title: string; keep?: boolean; children: React.ReactNode }) {
  return (
    <section className={`${keep ? "break-inside-avoid " : ""}border-t border-foreground pt-3`}>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function TakeReport({ recording, goals, back }: { recording: Done; goals: Goals; back: { href: string; label: string } }) {
  const { metrics, feedback, transcript } = recording;
  const durationMs = recording.duration_ms ?? transcript.durationMs;
  const impromptu = impromptuFromRow(recording);
  const typedTopic = !impromptu && feedback.topic ? feedback.topic : null;
  const typeInfo = typedTopic ? speechTypeInfo(typedTopic.speechType) : null;
  const pace = typeInfo?.pace ?? DEFAULT_PACE;
  const checks = checkGoals(metrics, durationMs, goals, Boolean(typedTopic));
  const goalRows = ([["Pace (words a minute)", checks.pace], ["Filler words a minute", checks.fillers], ["Long pauses a minute", checks.pauses]] as [string, GoalCheck | null][])
    .filter((row): row is [string, GoalCheck] => row[1] !== null);
  const fillers = fillerBreakdown(metrics.fillers, recording.created_at, durationMs, null).rows;
  const kind = impromptu ? `Impromptu, ${formatClock(impromptu.targetSeconds)} target` : feedback.script ? "Practice with a script" : typedTopic ? `Practice: ${typeInfo!.label.toLowerCase()}` : "Free practice";
  const topic = impromptu?.topic ?? typedTopic?.topic ?? null;
  const clean = longestCleanStretch(metrics, transcript.words);
  // against the target length: impromptu and script runs only (the same length the results page and the rating use)
  const time = impromptu ? impromptuTime(transcript.durationMs / 1000, impromptu.targetSeconds)
    : feedback.script ? scriptTime(transcript.durationMs / 1000, feedback.script.scriptWords, feedback.script.coverage, pace) : null;
  const pauseSplit = pauseQuality(metrics.pauses, transcript.words, typedTopic?.speechType === "dramatic");
  const top = topFiller(metrics.fillers);

  const transcriptSection = (
    <Section title="Transcript">
      <p className="mb-3 text-sm text-muted-foreground">Exactly as transcribed by speech recognition, which can mishear words.</p>
      <p dir="auto" className="text-base leading-relaxed whitespace-pre-wrap">{transcript.text}</p>
    </Section>
  );

  return (
    <ReportFrame back={back} transcript={transcriptSection}
      note="This report includes your recording's name, its topic, the coach's comments and, unless you untick it, everything you said (the transcript). Only print or share it with people you'd show those to.">
      <header className="mb-6 print:mb-3">
        <p className="text-sm font-medium text-muted-foreground">Speaking practice report · Learn2Speech</p>
        <h1 dir="auto" className="mt-1 text-left text-3xl leading-tight font-semibold wrap-break-word">{recording.original_name}</h1>
        <p className="mt-1 text-muted-foreground">
          <LocalDate iso={recording.created_at} dateStyle="long" /> · {clock(durationMs)} long · {kind}
        </p>
        {topic && <p className="mt-2"><span className="text-muted-foreground">Topic: </span><span dir="auto">{topic}</span></p>}
        {time && <p className="mt-1"><span className="text-muted-foreground">Length: </span>{time.phrase}.{!impromptu && <span className="text-muted-foreground"> {time.detail}</span>}</p>}
      </header>

      <div className="report-stack space-y-6">
        <Section title="Summary">
          <p className="report-lead text-lg leading-snug">{feedback.summary}</p>
        </Section>

        <Section title="Measured">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr><th className="pb-1 font-medium">What</th><th className="pb-1 font-medium">Result</th><th className="pb-1 font-medium">Rating</th><th className="pb-1 font-medium">Judged against</th></tr>
            </thead>
            <tbody className="tabular-nums">
              {metricLines(metrics, durationMs, pace, paceConsistency(transcript.words, transcript.durationMs, typedTopic?.speechType), typedTopic?.speechType === "dramatic").map((m) => (
                <tr key={m.label} className="border-t">
                  <td className="py-1.5 pr-3 font-medium">{m.label}</td><td className="py-1.5 pr-3">{m.value}</td>
                  <td className="py-1.5 pr-3">{m.rating}</td><td className="py-1.5 text-muted-foreground">{m.target}{m.label === "Pace" && typeInfo ? ` (${typeInfo.label.toLowerCase()})` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {pauseSplit && <p className="mt-2 text-sm"><span className="font-medium">{pauseSplit.summary}</span> <span className="text-muted-foreground">{pauseSplit.detail}</span></p>}
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{METHOD_NOTE} {AI_NOTE}</p>
        </Section>

        {/* goals and filler words share a row: both are short */}
        <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          {goalRows.length > 0 && (
            <Section title="Personal goals">
              <ul className="space-y-1 text-sm">
                {goalRows.map(([label, c]) => (
                  <li key={label}><span className="font-medium">{label}: {c.target}.</span> {c.met === true ? "Met." : c.met === false ? `Not met (${c.detail.toLowerCase()}).` : `${c.detail}.`}</li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Filler words">
            {top && <p className="mb-1 text-sm font-medium">{top.sentence}</p>}
            {fillers.length ? (
              <p className="text-sm">
                {fillers.map((r, i) => (
                  <span key={r.word}>{i > 0 && ", "}&ldquo;{r.word}&rdquo; {r.count}{r.percent !== null && ` (${r.percent}%)`}</span>
                ))}
              </p>
            ) : <p className="text-sm">None counted.</p>}
          </Section>
        </div>

        <Section title="Where it happened">
          {clean && <p className="mb-2 text-sm">{clean.headline} {clean.whole ? "" : clean.detail}</p>}
          <PrintTimeline metrics={metrics} durationMs={durationMs} words={transcript.words} clean={clean} />
        </Section>

        {impromptu && feedback.impromptu && (
          <Section title="Impromptu checks">
            <ul className="space-y-1 text-sm">
              <li><span className="font-medium">Answered the topic: {RATING_WORD[feedback.impromptu.onTopic.rating]}.</span> {feedback.impromptu.onTopic.comment}</li>
              <li><span className="font-medium">Structure: {RATING_WORD[feedback.impromptu.structure.rating]}.</span> {feedback.impromptu.structure.comment}</li>
              <li><span className="font-medium">Use of time: {RATING_WORD[feedback.impromptu.timeUse.rating]}.</span> {feedback.impromptu.timeUse.comment}</li>
            </ul>
          </Section>
        )}

        <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <Section title="Went well" keep={false}>
            <ul className="list-disc space-y-1 pl-5 text-sm">{feedback.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
          </Section>
          <Section title="To work on" keep={false}>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {feedback.improvements.map((imp) => <li key={imp.area + imp.tip}><span className="font-medium">{imp.area}:</span> {imp.tip}</li>)}
            </ul>
          </Section>
        </div>

      </div>
    </ReportFrame>
  );
}

