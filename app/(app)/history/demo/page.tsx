// The sample result every demo "upload" lands on. Nothing is analyzed.
import Link from "next/link";
import { ArrowLeft, Upload } from "lucide-react";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import ResultsView from "@/components/results/results-view";
import { buttonVariants } from "@/components/ui/button";

export default function DemoResultPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10">
      <Link href="/history" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All recordings
      </Link>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight break-all">sleep-speech-practice.mp3</h1>
          <p className="text-muted-foreground">Sample result · {Math.round(sampleTranscript.durationMs / 1000)} seconds</p>
        </div>
        <Link href="/upload" className={buttonVariants()}>
          <Upload /> Upload another speech
        </Link>
      </div>
      <ResultsView metrics={sampleMetrics} feedback={sampleFeedback} transcript={sampleTranscript} />
    </main>
  );
}
