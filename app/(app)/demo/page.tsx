// /demo: the interactive tutorial. It shows a real results page filled with a made-up example
// (components/home/sample-result.ts) and a guide bar that walks through it step by step.
// Safe to leave public: it uses no account, no database, no API keys and makes no requests.
// Everything on it is fixed sample text that ships with the page.
import type { Metadata } from "next";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import ResultsView from "@/components/results/results-view";
import Tour from "@/components/tour";

export const metadata: Metadata = {
  title: "Tutorial",
  description: "See sample speech feedback without an account: speaking pace, filler words, long pauses and coaching tips.",
};

export default function DemoPage() {
  return (
    // room for the guide bar fixed to the bottom is added to <body> in globals.css (sized to the bar)
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">Tutorial: reading your results</h1>
      <p className="mt-2 mb-10 max-w-[70ch] text-lg text-muted-foreground">
        This is a made-up example: an 18-second practice run about sleep. Nothing is uploaded and you don&apos;t need
        an account. Use Next at the bottom to walk through it.
      </p>
      <ResultsView metrics={sampleMetrics} feedback={sampleFeedback} transcript={sampleTranscript} />
      <Tour />
    </main>
  );
}
