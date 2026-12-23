// Top of the home page: what the app is for, in words, and beside it the same thing shown. You give a speech (the teal
// bubble plays an example) and you get feedback (the pale bubble counts along and gives a tip).
import Link from "next/link";
import { Mic, Upload } from "lucide-react";
import LiveDemo from "@/components/home/live-demo";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import { buttonVariants } from "@/components/ui/button";
import Magnetic from "@/components/ui/magnetic";

export default function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-7xl gap-12 px-6 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
      <div>
        <h1 className="text-4xl leading-[1.05] font-bold text-balance sm:text-5xl">
          <span className="block">Practice your speech.</span> <span className="block">Get feedback in minutes.</span>
        </h1>
        <p className="mt-6 max-w-[42ch] text-lg text-muted-foreground">
          Learn2Speech is a public speaking coach in your browser. Record or upload a speech, and it counts your filler words and
          long pauses, measures your pace, and tells you what to fix.
        </p>
        {/* prefetch={false}: these pages need a login, see the note in components/site-nav.tsx */}
        <div className="mt-8 flex flex-wrap gap-3">
          <Magnetic>
            <Link href="/record" prefetch={false} className={buttonVariants({ size: "lg", className: "h-13 px-7" })}>
              <Mic /> Record a speech
            </Link>
          </Magnetic>
          <Link href="/upload" prefetch={false} className={buttonVariants({ size: "lg", variant: "outline", className: "h-13 px-7" })}>
            <Upload /> Upload a file
          </Link>
        </div>
        {/* the tutorial needs no account: it walks through a sample result */}
        <p className="mt-5 text-muted-foreground">
          Just looking? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Try the tutorial</Link>, no account needed.
        </p>
      </div>
      <LiveDemo metrics={sampleMetrics} durationMs={sampleTranscript.durationMs} words={sampleTranscript.words} tip={sampleFeedback.improvements[0].tip} />
    </section>
  );
}
