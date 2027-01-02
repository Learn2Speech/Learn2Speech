"use client"; // switches between the two
// The same made-up speech twice: as a plain transcript, and with coaching. The coaching side is laid out like the real
// results page ("What to work on" in the coach's bubble, the three numbers as rows beside it), so the app feels familiar.
import { useState } from "react";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import Segments from "@/components/ui/segments";
import { describeFillers, describePace, describePauses } from "@/lib/metrics/describe";

const OPTIONS = [["with", "With coaching"], ["raw", "Just the transcript"]] as const;

export default function CoachingSwitch() {
  const [side, setSide] = useState<"with" | "raw">("with");
  const fillers = new Set(sampleMetrics.fillers.map((f) => f.startMs));
  const numbers = [
    [sampleMetrics.wordsPerMinute, "words a minute", describePace(sampleMetrics.wordsPerMinute).label],
    [sampleMetrics.fillerCount, "filler words", describeFillers(sampleMetrics.fillerCount, sampleTranscript.durationMs).label],
    [sampleMetrics.pauses.length, "long pause", describePauses(sampleMetrics.pauses.length, sampleTranscript.durationMs).label],
  ];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="coaching-switch" className="text-xl font-semibold">What coaching adds</h3>
        <Segments options={OPTIONS} value={side} onChange={setSide} labelledBy="coaching-switch" className="w-fit rounded-full bg-accent p-1" itemClassName="min-h-10" />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Example: a made-up 18-second practice run about sleep</p>
      {/* both sides share one grid cell, so switching never changes the height */}
      <div className="mt-4 grid" aria-live="polite">
        <div className="sea-side" data-on={side === "with"} inert={side !== "with"}>
          <div className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_15rem]">
            <div className="bubble from-coach bg-accent px-6 py-5">
              <p className="text-xl font-semibold tracking-[-0.03em]">What to work on</p>
              <ol className="rows mt-3">
                {sampleFeedback.improvements.map((item, i) => (
                  <li key={item.area}>
                    <p className={i ? "font-semibold" : "text-xl font-semibold"}>{i ? "Shorten your long pause" : "Breathe instead of saying “um”"}</p>
                    <p className="mt-1">{item.tip}</p>
                  </li>
                ))}
              </ol>
            </div>
            <dl className="rows self-start">
              {numbers.map(([n, label, rating]) => (
                <div key={label} className="flex items-baseline justify-between gap-3">
                  <dt className="order-last text-right text-sm"><span className="block text-muted-foreground">{label}</span><span className="font-medium">{rating}</span></dt>
                  <dd className="text-3xl leading-none font-bold text-brand tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="sea-side" data-on={side === "raw"} inert={side !== "raw"}>
          <p className="bubble from-you on-teal bg-teal px-6 py-5 text-lg">
            {sampleTranscript.words.map((w, i) => <span key={i} className={fillers.has(w.start) ? "text-muted-foreground" : undefined}>{w.text} </span>)}
          </p>
          <p className="max-w-[52ch]">This is every word, and still no idea what to fix. It can’t tell you how fast you spoke, where you stopped, or what to try next.</p>
        </div>
      </div>
    </div>
  );
}
