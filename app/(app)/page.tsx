// Home page, built from speech bubbles: what the app does (said and shown), the three steps, the giant "um"
// and the pace slider, common questions as a chat, and the privacy promise.
// Anyone can see it; Upload and History need an account.
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import Waveform from "@/components/brand/waveform";
import Hero from "@/components/home/hero";
import PaceSpecimen from "@/components/home/pace-specimen";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import Reveal from "@/components/reveal";
import Welcome from "@/components/onboarding/welcome";
import TodaysTopic from "@/components/daily/todays-topic";
import { buttonVariants } from "@/components/ui/button";

// what Google shows for the home page, in the words people search with
export const metadata: Metadata = {
  title: { absolute: "Learn2Speech: public speaking practice with feedback" },
  description: "Want help speaking? Practice public speaking online: record or upload a speech and get tips on your pace, filler words and pauses.",
  alternates: { canonical: "/" },
};

// tells Google the site's name is "Learn2Speech" (it keeps suggesting "learn2speak")
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Learn2Speech",
  alternateName: "Learn 2 Speech",
  url: "https://www.learn2speech.com/",
};

// Each step comes with a small example of what it looks like, so nobody has to imagine it.
const STEPS = [
  {
    title: "Record a run-through",
    text: "Record right here in your browser, or use your phone's voice recorder. Even 30 seconds shows your habits.",
    example: (
      <div className="flex items-center gap-4">
        <span className="size-3 shrink-0 rounded-full bg-(--brand)" />
        <span className="font-medium tabular-nums">0:18</span>
        <Waveform className="h-16 flex-1 items-center" barClassName="rounded-full bg-(--brand)" />
      </div>
    ),
  },
  {
    title: "Send it in",
    text: "Recorded here? One click. Otherwise upload an mp3, wav or m4a, up to 50 MB. It's stored privately in your account.",
    example: (
      <div>
        <p className="flex justify-between gap-4 font-medium">
          <span>practice-run.m4a</span>
          <span className="text-muted-foreground">Uploaded</span>
        </p>
        <div className="mt-3 h-1.5 rounded-full bg-(--brand)" />
      </div>
    ),
  },
  {
    title: "Fix what matters most",
    text: "Read your numbers, see where fillers and pauses landed, and work through the coach's suggestions.",
    example: (
      <dl className="space-y-4">
        {sampleFeedback.improvements.map((item) => (
          <div key={item.area}>
            <dt className="font-semibold">{item.area}</dt>
            <dd className="text-muted-foreground">{item.tip}</dd>
          </div>
        ))}
      </dl>
    ),
  },
];

// Questions a new visitor is likely to have. Every answer is something the app really does.
const FAQ = [
  { q: "What kind of file can I upload?", a: "An mp3, wav or m4a recording, up to 50 MB. A voice memo from your phone works. The first 10 minutes are analyzed." },
  { q: "Who can see my recordings?", a: "Only you. Each recording, transcript and piece of feedback is locked to your account, and you can delete any of them." },
  { q: "How long does it take?", a: "Often just seconds for a short speech. Longer recordings can take a few minutes, and the result is saved to your History either way." },
  { q: "Where does the feedback come from?", a: "Our own code measures your pace, filler words and pauses from the timed transcript. An AI model (Claude) then reads those numbers and your words and writes the coaching." },
  { q: "Do I need an account to look around?", a: "No. The tutorial walks through a sample result with no account. You need a free account to upload your own recording." },
];

export default function Home() {
  return (
    <main className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }} />
      <Hero />
      {/* Topic of the day: the same impromptu question for everyone, before signing up */}
      <TodaysTopic />

      {/* a tinted band across the whole page, so the sections don't float on one empty background */}
      <section className="bg-accent">
        <div className="mx-auto max-w-7xl px-6 py-12 sm:py-16">
          <div className="grid gap-x-14 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
            <h2 className="text-3xl font-bold sm:text-4xl">How it works</h2>
            {/* the slogan above doesn't say what the app is, so this does */}
            <p className="max-w-[60ch] text-lg text-muted-foreground">
              Learn2Speech is a public speaking coach in your browser. It counts your filler words and long pauses,
              measures your pace, and tells you what to fix.
            </p>
          </div>
          {/* a real sequence, so numbered. The last step, the one you came for, gets the most room. */}
          <Reveal className="mt-10">
            <ol className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-x-10 lg:gap-y-0">
              {STEPS.map((step, i) => (
                <li key={step.title} className="lg:row-span-4 lg:grid lg:grid-rows-subgrid">
                  {/* the line runs on to the next number; subgrid keeps the three examples level */}
                  <div aria-hidden="true" className="flex items-center gap-4">
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-teal text-2xl font-bold text-teal-foreground dark:bg-teal-mark dark:text-background">{i + 1}</span>
                    {i < STEPS.length - 1 && <span className="h-1 flex-1 rounded-full bg-teal-mark/40 max-lg:hidden lg:-mr-6" />}
                  </div>
                  <h3 className="mt-5 text-2xl font-semibold">{step.title}</h3>
                  <p className="mt-2 text-muted-foreground">{step.text}</p>
                  <figure className="flex flex-col pt-6">
                    <figcaption className="mb-2 text-sm text-muted-foreground">Example</figcaption>
                    <div className="bubble from-coach flex flex-1 flex-col justify-center bg-background p-6">{step.example}</div>
                  </figure>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* the giant "um" said out loud, beside the pace slider: what a filler looks like, then what speed does */}
      <section className="mx-auto grid max-w-7xl gap-10 overflow-x-clip px-6 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14">
        <Reveal>
          {/* decoration. pointer-events-none: its tall line box would swallow clicks around it */}
          <div aria-hidden="true" className="pointer-events-none relative isolate mx-auto w-full max-w-sm select-none lg:max-w-none">
            {/* the sound rings (the um-wave rule in globals.css) */}
            <span className="um-wave" />
            <span className="um-wave" />
            <span className="um-wave" />
            <p className="bubble from-you bg-teal px-6 pt-10 pb-16 text-center text-[clamp(7rem,34vw,11rem)] leading-[0.8] font-extrabold tracking-[-0.05em] text-teal-foreground lg:text-[clamp(9rem,17vw,15rem)]">
              <span className="um-in">um</span>
            </p>
          </div>
        </Reveal>
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">See what your pace does.</h2>
          <p className="mt-3 mb-6 max-w-[52ch] text-lg text-muted-foreground">Drag the slider. Fast speech squeezes the words together, slow speech lets them out.</p>
          <PaceSpecimen metrics={sampleMetrics} words={sampleTranscript.words} />
        </div>
      </section>

      {/* questions as a chat. The open one is the one you asked: it turns teal and gets its tail, with the answer under it.
          <details name> is the browser's own "one open at a time", so it needs no script.
          The privacy promise fills the column beside them (on phones it comes after them). */}
      <section className="mx-auto grid max-w-7xl gap-x-14 gap-y-6 px-6 py-12 sm:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">Questions</h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Something else? <Link href="/contact" className="font-medium text-foreground underline underline-offset-4">Ask us</Link>.
          </p>
        </div>
        <div className="space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {FAQ.map((item, i) => (
            <details key={item.q} name="questions" open={i === 0} className="group">
              <summary data-sound="pop" className="bubble from-you mb-0! flex cursor-pointer list-none items-center justify-between gap-4 bg-accent px-6 py-5 text-lg font-medium dark:not-group-open:bg-muted outline-none transition-colors duration-200 group-open:mb-5! group-open:bg-teal group-open:text-teal-foreground after:hidden! group-open:after:block! hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-3 focus-visible:ring-offset-background sm:text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus aria-hidden="true" className="size-5 shrink-0 transition-transform duration-200 ease-out group-open:rotate-45" />
              </summary>
              {/* flow-root keeps the bubble's bottom margin inside, so the opening animation doesn't cut off its tail */}
              <div className="flow-root"><p className="bubble from-coach say w-fit max-w-[92%] bg-accent px-6 py-5 text-lg">{item.a}</p></div>
            </details>
          ))}
        </div>
        <div className="on-teal self-start rounded-[1.75rem] bg-teal p-8 max-lg:mt-6 sm:p-10">
          <h2 className="text-3xl font-bold text-balance">Your recordings stay yours.</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Every recording, transcript and piece of feedback is locked to your account. Even someone who guesses
            a link can&apos;t see it.
          </p>
          <Link href="/signup" className={buttonVariants({ size: "lg", className: "mt-7 h-13 px-7" })}>
            Create a free account
          </Link>
        </div>
      </section>
      {/* first visit after signing up: the welcome (shows only for new accounts, once) */}
      <Welcome />
    </main>
  );
}
