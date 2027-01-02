// /about: what Learn2Speech is, who made it, and a link to our Congressional App Challenge video.
// A plain link instead of an embedded player, so YouTube loads nothing (and sets no cookies) until someone clicks.
import type { Metadata } from "next";
import Link from "next/link";
import Fold from "@/components/ui/fold";
import { ExternalLink, Play } from "lucide-react";
import Waveform from "@/components/brand/waveform";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";

export const metadata: Metadata = {
  title: "About",
  description: "Learn2Speech is a public speaking practice app made by two students. See who it is for, what feedback you get and what happens to your recordings.",
};

const VIDEO_URL = "https://www.youtube.com/watch?v=4IKF0R3xr6Y";

// same section shape as the Privacy Policy page: a heading, then a paragraph and/or bullet points
const SECTIONS: { heading: string; body?: string; points?: string[] }[] = [
  {
    heading: "Who we are",
    body: "Learn2Speech was made by Rian Desai and Akshith Magesh for the 2026 Congressional App Challenge in Virginia's 2nd District.",
  },
  {
    heading: "What the video covers",
    body: "In our 3-minute submission video, we explain the problem Learn2Speech solves, who it's for and how it's built, then demo it live. We sign up, record a short test speech on a phone, upload it, and walk through the results: the metrics, the coaching feedback and the transcript. We finish on the History page, which lists every past recording and only ever shows your own.",
  },
  {
    heading: "Who it's for",
    points: [
      "High schoolers and adults heading into jobs and programs. Many academies and companies in our district rely on strong public speaking.",
      "People learning English. About 59,000 people in our district, 7.52%, were born outside the country.",
      "People with speech impediments.",
      "For all of them, Learn2Speech is a judgment-free place to practice anytime. But it's useful for anyone.",
    ],
  },
  {
    heading: "The data you get back",
    points: [
      "A transcript of everything you said, with your filler words highlighted.",
      "Your speaking pace in words per minute, compared with a comfortable 120 to 160.",
      "How many filler words you used (um, uh, ah, hmm, err, eh) and how often per minute.",
      "Every pause longer than a second, shown on a timeline of your speech.",
      "Coaching feedback: what you did well, plus the 3 to 5 biggest things to fix, each with a tip you can actually try.",
      "A progress chart across all your recordings, and a \"since last time\" comparison with your previous run.",
    ],
  },
  {
    heading: "What happens to your recordings",
    points: [
      "Your recordings and results are stored privately in your account. Only you can see them.",
      "To make your feedback, the audio is sent to AssemblyAI to turn it into text, and the transcript to Anthropic for the coaching.",
      "You can delete any recording at any time, which removes the audio, transcript, numbers and feedback.",
    ],
  },
];

// what happens to a recording, drawn with the home page's example speech
const STAGES = [
  { title: "You speak", picture: <Waveform className="h-20 w-full items-center" barClassName="rounded-full bg-teal-foreground" /> },
  { title: "Every word gets a time", picture: (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-lg font-medium">
      {sampleTranscript.words.slice(0, 4).map((word) => (
        <li key={word.start}>{word.text}<span className="block text-sm font-normal text-muted-foreground tabular-nums">{(word.start / 1000).toFixed(1)}s</span></li>
      ))}
    </ul>
  ) },
  { title: "Our code counts", picture: <p className="text-7xl leading-none font-bold tracking-[-0.04em] tabular-nums">{sampleMetrics.wordsPerMinute}<span className="mt-2 block text-sm font-normal tracking-normal text-muted-foreground">words a minute</span></p> },
  { title: "Claude coaches", picture: <p className="text-lg leading-snug font-medium">{sampleFeedback.improvements[0].tip}</p> },
];

// Centered opening with the video, the problem as two circles drawn to scale, how it works as four pictures, then short sections in two columns.
export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 sm:py-20">
      <div className="mx-auto max-w-3xl sm:text-center">
        <h1 className="text-4xl leading-[1.05] font-bold sm:text-6xl">About Learn2Speech</h1>
        <p className="mt-4 text-lg text-pretty text-muted-foreground sm:text-xl">A speech coach that listens to your practice runs and tells you what to fix.</p>
        <a
          href={VIDEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-8 flex items-center gap-4 rounded-full bg-accent p-3 pr-6 text-left transition-colors hover:bg-secondary max-sm:rounded-[1.75rem] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {/* orange: this is the thing to press on the page */}
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-150 group-active:scale-95">
            <Play aria-hidden="true" className="size-6 translate-x-0.5 fill-current" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Watch our Congressional App Challenge video</span>
            <span className="block text-sm text-muted-foreground">Learn2Speech, Congressional App Challenge 2026 (VA-02), on YouTube</span>
          </span>
          <ExternalLink aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <p className="mt-4 text-muted-foreground">
          You can also look around <a href="https://learn2speech.vercel.app" className="font-medium text-foreground underline underline-offset-4">our first version</a>, the one we entered in the competition.
        </p>
      </div>

      {/* the circles are drawn to scale: their areas compare 77 with 8 (8% of that 77%, about 6 in 100) */}
      <section aria-labelledby="problem" className="mt-16 sm:mt-24">
        <h2 id="problem" className="text-3xl font-bold sm:text-center sm:text-4xl">The problem, by the numbers</h2>
        <div className="mt-10 grid gap-8 sm:grid-cols-[auto_minmax(0,24rem)] sm:items-center sm:justify-center sm:gap-12">
          <p aria-hidden="true" className="relative flex size-72 items-center justify-center rounded-full bg-teal text-8xl font-extrabold tracking-[-0.05em] text-teal-foreground sm:size-96 sm:text-9xl">
            77%
            <span className="absolute right-3 bottom-3 flex size-20 items-center justify-center rounded-full bg-teal-foreground text-2xl font-bold tracking-tight text-teal ring-8 ring-background sm:right-4 sm:bottom-4 sm:size-27 sm:text-4xl dark:bg-foreground">8%</span>
          </p>
          <ul className="space-y-4 text-lg">
            <li>77% of people have some fear of public speaking, making it the number one phobia in the world (Crown Counseling).</li>
            <li className="text-muted-foreground">Only 8% of them ever get professional help, because of cost and access: private speech coaching costs hundreds of dollars.</li>
            <li className="text-muted-foreground">Most speaking anxiety comes from not being prepared, and that&apos;s the part anyone can fix with practice.</li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="how" className="on-teal mt-16 rounded-[1.75rem] bg-teal p-7 sm:mt-24 sm:p-12">
        <h2 id="how" className="text-3xl font-bold sm:text-4xl">How it works</h2>
        <p className="mt-2 text-muted-foreground">Example: an 18-second practice run.</p>
        <ol className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((stage) => (
            <li key={stage.title} className="flex flex-col gap-5">
              <div className="flex items-end sm:h-24">{stage.picture}</div>
              <h3 className="text-xl font-semibold">{stage.title}</h3>
            </li>
          ))}
        </ol>
        <Fold title="What it's built with" className="mt-10 max-w-[75ch]">
        <p className="leading-relaxed text-muted-foreground">
          The app is built with Next.js and TypeScript and runs on Vercel. Supabase handles logins and stores each recording privately, with database rules so you only ever see your own data. AssemblyAI turns your speech into text with a timestamp for every word. Our own code uses those timestamps to measure your pace, filler words and pauses, and Claude, by Anthropic, turns those numbers into coaching feedback.
        </p>
        </Fold>
      </section>

      <div className="mt-16 gap-x-20 sm:mt-24 lg:columns-2">
        {SECTIONS.map((section) => (
          <section key={section.heading} className="mb-14 break-inside-avoid">
            <h2 className="text-2xl font-semibold">{section.heading}</h2>
            <div className="mt-3 leading-relaxed text-muted-foreground">
              {section.body && <p>{section.body}</p>}
              {section.points && (
                <ul className="list-disc space-y-2 pl-5 marker:text-(--brand)">
                  {section.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              )}
            </div>
          </section>
        ))}
      </div>
      <p className="pt-6 text-sm text-muted-foreground">
        Want to try it without an account? Open the <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Tutorial</Link>.
        {" "}More detail in our <Link href="/privacy" className="font-medium text-foreground underline underline-offset-4">Privacy Policy</Link>.
        {" "}Questions: <a href="mailto:learn2speechteam@gmail.com" className="font-medium text-foreground underline underline-offset-4">learn2speechteam@gmail.com</a>
      </p>
    </main>
  );
}
