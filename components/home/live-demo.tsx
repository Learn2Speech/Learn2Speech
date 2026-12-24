"use client"; // runs a timer to play the example back
// The home page's centerpiece: the example speech plays once, when it comes on screen. A line sweeps the timeline,
// bars fill in behind it, the transcript lights up word by word, and the filler and pause
// counts tick up as the line passes them. It shows what the product does without a screenshot.
// "Stop" jumps to the finished result; "Play it again" replays it. Reduced motion: the finished result is shown. Data is the same sample as the results view.
import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { BINS, voicedBins } from "@/components/results/speech-timeline";
import { Button } from "@/components/ui/button";
import { reducedMotion } from "@/components/motion";
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { TranscriptWord } from "@/lib/transcription/types";

const SPEED = 1.6; // plays faster than real time so it stays short

type Props = { metrics: SpeechMetrics; durationMs: number; words: TranscriptWord[]; tip: string };

export default function LiveDemo({ metrics, durationMs, words, tip }: Props) {
  const voiced = voicedBins(words, durationMs);
  const binMs = durationMs / BINS;
  const fillerStarts = new Set(metrics.fillers.map((f) => f.startMs));
  const fillerBins = new Set(metrics.fillers.map((f) => Math.min(BINS - 1, Math.floor(f.startMs / binMs))));

  // playhead in recording time (ms); -1 = not started, durationMs = finished
  const [now, setNow] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  // on phones the example starts below the first screen, so it waits until you can see it
  useEffect(() => {
    if (reducedMotion()) {
      const id = requestAnimationFrame(() => setNow(durationMs));
      return () => cancelAnimationFrame(id);
    }
    const seenIt = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seenIt.disconnect();
      setPlaying(true);
    }, { threshold: 0.3 });
    if (boxRef.current) seenIt.observe(boxRef.current);
    return () => seenIt.disconnect();
  }, [durationMs]);

  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let frame = 0;
    let lastBin = -2;
    const tick = (time: number) => {
      const t = Math.min(durationMs, Math.max(0, time - start) * SPEED);
      // the line moves every frame; React state only changes when the playhead enters a new slice
      if (lineRef.current) lineRef.current.style.transform = `translateX(${(t / durationMs) * 100 - 100}%)`;
      const bin = Math.floor(t / binMs);
      if (bin !== lastBin) {
        lastBin = bin;
        setNow(t);
      }
      if (t >= durationMs) return setPlaying(false);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, durationMs, binMs]);

  function stop() {
    setPlaying(false);
    setNow(durationMs);
    if (lineRef.current) lineRef.current.style.transform = "translateX(0)";
  }

  const seen = (ms: number) => now >= ms;
  const fillersSoFar = metrics.fillers.filter((f) => seen(f.startMs)).length;
  const pausesSoFar = metrics.pauses.filter((p) => seen(p.startMs)).length;
  const shownBin = now < 0 ? -1 : Math.floor(now / binMs);

  return (
    <div ref={boxRef}>
      {/* the text version, for screen readers: the animation below is decoration */}
      <p className="sr-only">
        An example result: {metrics.wordsPerMinute} words per minute, {metrics.fillerCount} filler words and{" "}
        {metrics.pauses.length} long pause in an 18-second practice run. The coach&apos;s tip: {tip}
      </p>

      <div aria-hidden="true">
        {/* you: the speech, lighting up word by word with its sound wave */}
        <div className="bubble from-you say on-teal bg-teal p-6 sm:p-8">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="text-xl font-semibold">You give your speech</span><span className="text-sm text-muted-foreground">Example, 18 seconds</span></p>
          <p className="mt-3 text-lg leading-relaxed font-medium text-pretty sm:text-xl">
            {words.map((word, i) => {
              const lit = seen(word.start);
              const filler = fillerStarts.has(word.start);
              return (
                <span key={i}>
                  <span className={`-mx-1 rounded-full px-1 transition-colors duration-150 ease-out ${lit ? "text-foreground" : "text-muted-foreground"} ${lit && filler ? "bg-highlight/35" : ""}`}>
                    {word.text}
                  </span>{" "}
                </span>
              );
            })}
          </p>
          <div className="relative mt-5">
            <div className="flex h-14 items-center gap-[2px] sm:h-16 sm:gap-1">
              {voiced.map((level, i) => (
                <span
                  key={i}
                  className={`flex-1 rounded-full transition-opacity duration-150 ease-out ${fillerBins.has(i) ? "bg-highlight" : "bg-teal-mark"}`}
                  style={{ height: `${level > 0 ? 14 + level * 86 : 5}%`, opacity: i <= shownBin ? (level > 0 ? 1 : 0.5) : 0.2 }}
                />
              ))}
            </div>
            {/* the playhead: a line that spans the full width, moved with transform only */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div ref={lineRef} className="h-full w-full border-r-2 border-foreground" style={{ transform: "translateX(-100%)" }} />
            </div>
          </div>
        </div>

        {/* the coach: counts along as the line passes each one */}
        <div className="bubble from-coach say mr-6 bg-accent p-5 sm:mr-12 sm:px-8 sm:py-6">
          <p className="mb-3 text-xl font-semibold">You get feedback</p>
          <dl className="grid grid-cols-3 gap-4">
            {[["filler words", fillersSoFar], [pausesSoFar === 1 ? "long pause" : "long pauses", pausesSoFar], ["words a minute", metrics.wordsPerMinute]].map(([label, value], i) => (
              <div key={i} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-sm leading-tight text-muted-foreground">{label}</dt>
                <dd className="text-4xl leading-none font-bold text-(--brand) tabular-nums sm:text-[2.75rem]">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4"><span className="font-semibold">Tip:</span> {tip}</p>
        </div>
      </div>
      {/* it moves for about 11 seconds, so there has to be a way to stop it (WCAG 2.2.2) */}
      <div className="flex justify-end">
        <Button variant="ghost" data-sound="none" onClick={playing ? stop : () => setPlaying(true)} className="h-11">
          {playing ? <><Square /> Stop the example</> : <><Play /> {now < 0 ? "Play the example" : "Play it again"}</>}
        </Button>
      </div>
    </div>
  );
}
