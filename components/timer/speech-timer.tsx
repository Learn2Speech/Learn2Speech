"use client";
// The /timer page: a big clock that turns green, yellow and red, for a class to watch on a projector or a phone
// held up to a speaker. Nothing is saved or sent anywhere. Cards: lib/timer/signals.ts. Clock: lib/timer/stopwatch.ts.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Maximize, Minimize, Pause, Play, RotateCcw } from "lucide-react";
import { useSpaceShortcut } from "@/components/record/use-space-shortcut";
import { useSetting } from "@/components/settings/use-setting";
import { CARD_FILL, CardShape } from "@/components/timer/time-card";
import { useWakeLock } from "@/components/timer/use-wake-lock";
import { Button } from "@/components/ui/button";
import Segments from "@/components/ui/segments";
import Stepper from "@/components/ui/stepper";
import Fold from "@/components/ui/fold";
import SwitchToggle from "@/components/ui/switch-toggle";
import { playSound } from "@/components/ui-sounds";
import { formatClock } from "@/lib/impromptu/topics";
import { cardSentence, defaultMarks, moveMark, signalAt, stepMark, type Card } from "@/lib/timer/signals";
import { DEFAULT_TIMER, elapsedMs, MAX_TIMER, MIN_TIMER, pause, PRESETS, start, STOPPED, TIMER_STEP } from "@/lib/timer/stopwatch";
import { cn } from "@/lib/utils";

const RINGS: Record<Card, number> = { green: 1, yellow: 2, red: 3 };
const PRESET_OPTIONS = PRESETS.map((seconds) => [String(seconds), `${seconds / 60} min`] as const);

// full screen: not on iPhones, so the button only shows where the browser says it can
const subscribeFullscreen = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
};
const canFullscreenNow = () => Boolean(document.fullscreenEnabled);

export default function SpeechTimer() {
  const [length, setLength] = useState<number>(DEFAULT_TIMER);
  const [marks, setMarks] = useState(() => defaultMarks(DEFAULT_TIMER));
  const [watch, setWatch] = useState(STOPPED);
  const [now, setNow] = useState(0);
  const [rings, setRings] = useState(false); // sounds are off until asked for
  const muted = useSetting("sound") === "off";
  const stage = useRef<HTMLDivElement>(null);
  const mainButton = useRef<HTMLButtonElement>(null);

  const running = watch.startedAt !== null;
  const elapsed = elapsedMs(watch, now);
  const started = running || elapsed > 0;
  const { card, word, left } = signalAt(elapsed / 1000, length, marks);
  const digits = left >= 0 ? formatClock(left) : `+${formatClock(-left)}`;

  // only redraws: the time itself comes from the timestamps. A tab coming back to the front redraws at once
  useEffect(() => {
    if (!running) return;
    const redraw = () => setNow(Date.now());
    const timer = setInterval(redraw, 200);
    document.addEventListener("visibilitychange", redraw);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", redraw);
    };
  }, [running]);

  // the page stays in memory after you leave it (Next.js), so stop the clock on the way out
  useEffect(() => () => {
    setWatch((w) => pause(w, Date.now()));
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  useWakeLock(running);

  // one ring sound per new card, only while running (playSound stays silent if sounds are muted or recording)
  const rung = useRef<Card | null>(null);
  useEffect(() => {
    if (card && card !== rung.current && running && rings) playSound("card", RINGS[card] / 3);
    rung.current = card;
  }, [card, running, rings]);

  const canFullscreen = useSyncExternalStore(subscribeFullscreen, canFullscreenNow, () => false);
  const full = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);

  // no true full screen (iPhone): once the clock is going it takes the whole screen instead
  const fill = !canFullscreen && started;
  useEffect(() => {
    if (fill) stage.current?.scrollIntoView({ block: "start" });
  }, [fill]);

  function toggle() {
    const at = Date.now();
    setNow(at);
    setWatch((w) => (w.startedAt === null ? start(w, at) : pause(w, at)));
  }

  const space = useSpaceShortcut(() => { toggle(); return true; });

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    // then Space starts and pauses, instead of pressing "Exit full screen"
    else void stage.current?.requestFullscreen().then(() => mainButton.current?.focus(), () => {});
  }

  function chooseLength(next: number) {
    if (next === length) return;
    setLength(next);
    setMarks(defaultMarks(next));
    setWatch(STOPPED);
  }

  const mark = (name: "green" | "yellow", label: string) => {
    const value = length - marks[name];
    return (
      <Stepper label={label} value={value} shown={`${formatClock(value)} left`} step={1} min={0} max={length}
        icon={<CardShape card={name} className={cn("size-4", name === "green" ? "text-signal-green" : "text-signal-yellow")} />}
        onChange={(next) => setMarks(moveMark(length, marks, name, stepMark(value, next > value ? 1 : -1)))} />
    );
  };

  return (
    <div className="grid gap-6 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-8">
      <div ref={stage}
        className={cn("@container flex min-w-0 scroll-mt-20 flex-col rounded-[1.75rem] text-center transition-colors duration-200 motion-reduce:transition-none sm:min-h-[28rem] [--tall:28svh] [&:fullscreen]:rounded-none [&:fullscreen]:[--tall:44svh]",
          card ? CARD_FILL[card] : "bg-teal text-teal-foreground", fill && "min-h-[calc(100svh-5rem)]")}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-5">
          {/* the word and shape say which card it is; the colour only repeats them */}
          <p className="flex flex-wrap items-center justify-center gap-[0.35em] text-[length:clamp(1.75rem,min(10cqw,calc(var(--tall)*0.3)),10rem)] leading-tight font-bold">
            {card && <CardShape card={card} className="size-[0.85em]" />}
            {card ? word : running ? "Speaking" : started ? "Paused" : "Ready"}
          </p>
          <div>
            {/* sized by how many characters there are, so it's as big as fits */}
            <p className="leading-none font-bold tracking-[-0.04em] tabular-nums" style={{ fontSize: `min(${Math.floor(150 / digits.length)}cqw, var(--tall))` }}>
              {digits}
            </p>
            <p className="mt-2 text-lg font-medium">{card && !running && started ? "Paused, " : ""}{left >= 0 ? "left" : "over time"}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-[1.75rem] bg-background p-1.5 text-foreground">
            <Button ref={mainButton} type="button" onClick={toggle} className="h-12 px-6 text-base">
              {running ? <><Pause /> Pause</> : started ? <><Play /> Resume</> : <><Play /> Start</>}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setWatch(STOPPED)} className="h-12 px-4 text-base">
              <RotateCcw /> Reset
            </Button>
            {canFullscreen && (
              <Button type="button" variant="ghost" onClick={toggleFullscreen} className="h-12 px-4 text-base max-sm:min-w-12 max-sm:px-3">
                {full ? <Minimize /> : <Maximize />}
                {/* just the icon on phones, so the three fit on one line */}
                <span className="max-sm:sr-only">{full ? "Exit full screen" : "Full screen"}</span>
              </Button>
            )}
          </div>
          <ul aria-label="When the cards show" className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-medium">
            {([["green", "Green", length - marks.green], ["yellow", "Yellow", length - marks.yellow], ["red", "Red", 0]] as const).map(([name, label, at]) => (
              <li key={name} className="flex items-center gap-1.5"><CardShape card={name} className="size-3.5" /> {label} at {formatClock(at)}</li>
            ))}
          </ul>
          {space.enabled && <p className="text-sm pointer-coarse:hidden">Space starts and pauses</p>}
          {/* read out once when the card changes, never every second */}
          <p className="sr-only" aria-live="polite">{card ? cardSentence(card, word) : ""}</p>
        </div>
      </div>

      <section aria-label="Timer settings" className="flex flex-col gap-6 max-xl:mx-auto max-xl:w-full max-xl:max-w-md">
        {/* locked while the clock runs, so a stray press can't wipe the time */}
        <fieldset disabled={running} className="flex min-w-0 flex-col gap-5 [&_button:disabled]:cursor-default [&_button:disabled]:opacity-40">
          <legend className="sr-only">Length and cards</legend>
          <Stepper label="Length" value={length} shown={formatClock(length)} step={TIMER_STEP} min={MIN_TIMER} max={MAX_TIMER} onChange={chooseLength} />
          {/* after a click or tap, Space should start the clock, not press the preset again */}
          <div onClick={(e) => { if (e.detail > 0) mainButton.current?.focus({ preventScroll: true }); }}>
            <p id="timer-presets" className="sr-only">Common lengths</p>
            <Segments options={PRESET_OPTIONS} value={String(length)} labelledBy="timer-presets" onChange={(value) => chooseLength(Number(value))}
              className="flex flex-wrap justify-center gap-1 rounded-[1.6rem] bg-accent p-1" itemClassName="min-h-11 max-sm:px-2.5" />
          </div>
          {/* the cards' times are always written on the panel; changing them is the extra */}
          <Fold title="Change the cards" className="border-y py-1">
          <div className="rows">
          {mark("green", "Green card")}
          {mark("yellow", "Yellow card")}
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CardShape card="red" className="size-4 text-signal-red" /> Red card: when the time is up.
          </p>
          </div>
          </Fold>
        </fieldset>
        <div>
          <SwitchToggle on={rings} onChange={setRings} label="Ring at each card" describedBy="timer-rings" className="text-left text-base" />
          <p id="timer-rings" className="text-sm text-muted-foreground">
            {rings && muted ? "Sounds are muted. Turn them on with the speaker button at the top."
              : "One ring for green, two for yellow, three for red. Leave it off if the speech is being recorded."}
          </p>
        </div>
      </section>
    </div>
  );
}
