// Top of the home page: the headline and buttons, and beside them the product as a conversation. You speak (the teal
// bubble plays the example speech) and the coach answers (the pale bubble counts along).
import Link from "next/link";
import { Mic, Upload } from "lucide-react";
import LiveDemo from "@/components/home/live-demo";
import { sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import { buttonVariants } from "@/components/ui/button";
import Magnetic from "@/components/ui/magnetic";

export default function Hero() {
  const seconds = Math.round(sampleTranscript.durationMs / 1000);
  return (
    <section className="mx-auto grid w-full max-w-7xl gap-12 px-6 pt-8 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
      <div>
        <h1 className="text-5xl leading-[1.05] font-bold sm:text-6xl">
          {sampleMetrics.fillerCount} filler words in {seconds} seconds.
        </h1>
        <p className="mt-6 max-w-[42ch] text-lg text-muted-foreground">
          That&apos;s an example. Record or upload a practice run and Learn2Speech finds every um, uh and long pause in yours,
          and measures your pace.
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
      <LiveDemo metrics={sampleMetrics} durationMs={sampleTranscript.durationMs} words={sampleTranscript.words} />
    </section>
  );
}
