"use client"; // the play buttons drive the page's one audio player
// "Hear the difference", under the timeline: your best 10 seconds and your roughest (lib/metrics/moments.ts), each
// with why it was picked and the words said. While one plays, the timeline and the transcript light up the same
// stretch. Without working audio the buttons are left out and the words stay.
import { useEffect, useRef } from "react";
import { Play, Square } from "lucide-react";
import HelpTip from "@/components/help/help-tip";
import { useAudio } from "@/components/results/recording-audio";
import { PauseMarker } from "@/components/results/transcript-view";
import { Button } from "@/components/ui/button";
import type { Moment, Moments } from "@/lib/metrics/moments";

const TITLES = { best: "Your best 10 seconds", rough: "Your roughest 10 seconds" };

export default function HearMoments({ moments }: { moments: Moments }) {
  const { status, seekNote } = useAudio();
  // buttons while the audio is on its way (disabled) or ready; none when it can't be played
  const buttons = (status === "loading" || status === "ready") && !seekNote;
  const why = status === "off" ? null
    : seekNote ? "This recording can't jump to a moment in your browser, so there are no play buttons here."
      : status === "missing" || status === "unsupported" || status === "error" ? "The audio can't be played here, so there are no play buttons."
        : null;
  // the buttons can go while one has focus (a failed jump, a dead link): carry focus to the line saying why
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (why && document.activeElement === document.body) note.current?.focus({ preventScroll: true });
  }, [why]);
  return (
    <div className="mt-8 print:hidden">
      <div className="flex items-center gap-1.5"><h3 className="text-xl font-semibold">Hear the difference</h3><HelpTip topic="moments" /></div>
      {why && <p ref={note} tabIndex={-1} role="status" className="mt-2 rounded-lg text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{why}</p>}
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <Card title={TITLES.best} moment={moments.best} instead={moments.noBest} button={buttons} main />
        <Card title={TITLES.rough} moment={moments.rough} instead={moments.noRough} button={buttons} />
      </div>
    </div>
  );
}

function Card({ title, moment, instead, button, main = false }: {
  title: string;
  moment: Moment | null;
  instead: string | null;
  button: boolean;
  main?: boolean;
}) {
  const { status, span, playFrom, toggle } = useAudio();
  const playing = moment !== null && span?.id === moment.id;
  return (
    <div className="min-w-0">
      {moment && button ? (
        <Button variant={main ? "default" : "outline"} disabled={status !== "ready"} data-sound={playing ? "stop" : "start"}
          onClick={() => (playing ? toggle() : playFrom(moment.startMs / 1000, moment.endMs / 1000, moment))}
          aria-label={playing ? `Stop ${title.toLowerCase()}` : undefined}
          className="h-auto min-h-12 max-w-full justify-start px-5 py-2 text-left text-base whitespace-normal">
          {playing ? <Square /> : <Play />} {title}
        </Button>
      ) : (
        <h4 className="text-lg font-semibold">{title}</h4>
      )}
      {moment ? (
        <>
          <p className="mt-3 font-medium">{moment.why}</p>
          {/* full-strength text, pause pills included, so the words read as easily as the line above */}
          <p dir="auto" className="mt-2 leading-[1.75] break-words [--muted-foreground:var(--foreground)]">
            &ldquo;
            {moment.quote.map((word, i) => (
              <span key={i}>
                {i > 0 && " "}
                {word.filler ? <mark className="rounded-full bg-highlight/30 px-1.5 font-medium text-foreground">{word.text}</mark> : word.text}
                {word.pause && <PauseMarker durationMs={word.pause.ms} kind={word.pause.kind} />}
              </span>
            ))}
            &rdquo;
          </p>
        </>
      ) : (
        <p className="mt-3">{instead}</p>
      )}
    </div>
  );
}
