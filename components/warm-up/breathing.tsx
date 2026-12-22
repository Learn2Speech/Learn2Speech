"use client"; // the breathing timer
// Three slow breaths (lib/warm-up/warm-up.ts: in 4 s, out 6 s). A teal circle grows while you breathe in and
// shrinks while you breathe out, with the words and seconds inside it. It only starts when Start is pressed.
// With reduced motion the circle stays still and only the words and seconds change. Screen readers hear
// "Breathe in" / "Breathe out" once per change, not every second.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BREATH, BREATH_TOTAL_MS, breathAt } from "@/lib/warm-up/warm-up";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => { const m = window.matchMedia(reducedQuery); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
// where the circle sits: under the words on small screens, filling the right half of the panel on wide ones
export const CIRCLE = "relative flex size-48 shrink-0 items-center justify-center sm:size-64 lg:absolute lg:top-1/2 lg:right-0 lg:-translate-y-1/2 xl:size-92";
const SMALL = 0.7; // still wide enough for the words inside it

export default function Breathing({ onDone }: { onDone: () => void }) {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(reducedQuery).matches, () => true);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef(0);
  const mainButton = useRef<HTMLButtonElement>(null);
  const overButton = useRef<HTMLButtonElement>(null);

  // tick while running (it stops on pause, when finished, and when the step is left)
  useEffect(() => {
    if (!running) return;
    startedAt.current = performance.now() - elapsed;
    // 50 ms steps, smoothed by a matching short transition: steady to the eye, and the clock keeps the right time
    const timer = setInterval(() => {
      const ms = performance.now() - startedAt.current;
      setElapsed(ms);
      if (ms < BREATH_TOTAL_MS) return;
      clearInterval(timer);
      // the Pause button is about to go: keep a keyboard user's focus on the breathing controls
      if (document.activeElement === mainButton.current) overButton.current?.focus({ preventScroll: true });
      setRunning(false);
      onDone();
    }, 50);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- elapsed is read once, when (re)starting
  }, [running]);

  const state = breathAt(elapsed);
  const finished = state.phase === "done";

  const started = running || elapsed > 0;
  const word = finished ? "Done" : !started ? "Ready" : state.phase === "in" ? "Breathe in" : "Breathe out";
  // the circle's target size for this phase; the transition takes the whole phase to get there
  // the size follows the timer directly (eased in and out), so pausing holds it exactly where it is
  const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
  const scale = !started || state.phase === "done" ? SMALL
    : state.phase === "in" ? SMALL + (1 - SMALL) * ease(state.progress) : 1 - (1 - SMALL) * ease(state.progress);

  return (
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-10">
      <div className={CIRCLE} aria-hidden="true">
        <div className="absolute inset-0 rounded-full bg-background" />
        <div className="absolute inset-0 rounded-full bg-teal"
          style={reduced ? { transform: "scale(0.9)" } : { transform: `scale(${scale})`, transition: running ? "transform 50ms linear" : undefined }} />
        <div className="on-teal relative text-center text-teal-foreground">
          <p className="text-lg font-semibold sm:text-xl xl:text-3xl">{word}</p>
          {started && !finished && <p className="mt-1 text-5xl font-bold tabular-nums xl:text-7xl">{state.secondsLeft}</p>}
        </div>
      </div>
      <div className="space-y-4">
        {/* announced on each change of words, not each second */}
        <p aria-live="polite" className="text-lg">
          {finished ? "Three breaths done." : started ? <>{word}. <span className="text-muted-foreground">Breath {state.round} of {BREATH.rounds}.</span></> : "Takes 30 seconds."}
        </p>
        <div className="flex flex-wrap gap-2">
          {!finished && (
            <Button ref={mainButton} type="button" onClick={() => setRunning((r) => !r)} className="h-12 px-6 text-base">
              {running ? <><Pause /> Pause</> : started ? <><Play /> Carry on</> : <><Play /> Start</>}
            </Button>
          )}
          {started && (
            <Button ref={overButton} type="button" variant="ghost" className="h-12 px-4 text-base"
              // this button goes away, so hand focus to Start
              onClick={() => { flushSync(() => { setRunning(false); setElapsed(0); }); mainButton.current?.focus(); }}>
              <RotateCcw /> Start over
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
