// Home page: six stops along the Acoustic Seascape (components/home/sea), or the same six as one ordinary page with
// "Read all at once". The words live here, as plain HTML; the sea behind them is loaded afterwards.
// Anyone can see it; Upload and History need an account.
import type { Metadata } from "next";
import Link from "next/link";
import { Mic, Plus, Upload } from "lucide-react";
import Waveform from "@/components/brand/waveform";
import LiveDemo from "@/components/home/live-demo";
import PaceSpecimen from "@/components/home/pace-specimen";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";
import CoachingSwitch from "@/components/home/sea/coaching-switch";
import Parts from "@/components/home/sea/parts";
import Sandbox from "@/components/home/sea/sandbox";
import SeaShell from "@/components/home/sea/sea-shell";
import { HOME_VIEW_SCRIPT } from "@/components/home/sea/view-script";
import "@/components/home/sea/sea.css";
import { NewTag } from "@/components/site-nav";
import { OTHER_WAYS, OWN_SPEECH, WARM_UP } from "@/components/nav-links";
import Magnetic from "@/components/ui/magnetic";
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

// The stops, in order. Their names are on the rail at the bottom of the screen.
const STOPS = [
  { id: "welcome", name: "Welcome" },
  { id: "sample", name: "Try a sample" },
  { id: "delivery", name: "Your delivery" },
  { id: "practice", name: "Practice" },
  { id: "award", name: "Award, privacy" },
  { id: "start", name: "Start" },
];

const LINK = "font-medium text-foreground underline underline-offset-4";
const H2 = "text-3xl leading-[1.05] font-bold text-balance sm:text-5xl";
const LEAD = "mt-4 max-w-[46ch] text-lg text-foreground/85 max-sm:mt-3 max-sm:text-base";

// One stop. The hold keeps the words still on screen while the world moves behind them (sea.css).
function Stop({ at, children }: { at: number; children: React.ReactNode }) {
  return (
    <section id={STOPS[at].id} data-stop={at} aria-label={STOPS[at].name}>
      <div className="sea-words-hold"><div className="sea-words">{children}</div></div>
    </section>
  );
}

export default function Home() {
  return (
    <main className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }} />
      {/* picks the layout before anything is drawn (components/home/sea/view.ts) */}
      <script dangerouslySetInnerHTML={{ __html: HOME_VIEW_SCRIPT }} />
      <SeaShell stops={STOPS}>
        <Stop at={0}>
          <div className="max-w-2xl">
            <h1 className="text-[2.25rem] leading-[1.02] font-bold tracking-[-0.03em] text-balance sm:text-6xl 2xl:text-7xl">
              Build the confidence behind every great speech.
            </h1>
            <p className="mt-5 max-w-[42ch] text-lg text-foreground/85 sm:text-xl">Practice on your own and see how you really sound.</p>
            {/* prefetch={false}: these pages need a login, see the note in components/site-nav.tsx */}
            <div className="mt-7 flex flex-wrap gap-3 max-sm:gap-2">
              <Magnetic>
                <Link href="/record" prefetch={false} className={buttonVariants({ size: "lg", className: "h-13 px-7 max-sm:px-3.5 max-sm:text-[0.9rem]" })}><Mic /> Record a speech</Link>
              </Magnetic>
              <Link href="/upload" prefetch={false} className={buttonVariants({ size: "lg", variant: "outline", className: "h-13 px-7 max-sm:px-3.5 max-sm:text-[0.9rem]" })}><Upload /> Upload a file</Link>
            </div>
            {/* the tutorial needs no account: it walks through a sample result */}
            <p className="mt-5 text-foreground/85">Just looking? <Link href="/demo" className={LINK}>Try the tutorial</Link>, no account needed.</p>
          </div>
        </Stop>

        <Stop at={1}>
          <Parts label="What to try" names={["Make a card", "Watch an example"]} intro={
            <>
              <h2 className={H2}>Try it before you sign up.</h2>
              <p className={LEAD}>Pick a kind of speech and see what your feedback could look like. Or watch an example speech being counted.</p>
            </>
          }>
            <Sandbox />
            <div><LiveDemo metrics={sampleMetrics} durationMs={sampleTranscript.durationMs} words={sampleTranscript.words} tip={sampleFeedback.improvements[0].tip} /></div>
          </Parts>
        </Stop>

        <Stop at={2}>
          <Parts label="About your delivery" names={["Coaching", "Pace", "How it works"]} intro={
            <>
              <h2 className={H2}>How you say it, measured.</h2>
              {/* the slogan doesn't say what the app is, so this does */}
              <p className={LEAD}>Learn2Speech is a public speaking coach in your browser. It counts your filler words and long pauses, measures your pace, and tells you what to fix.</p>
            </>
          }>
            <div className="sea-panel"><CoachingSwitch /></div>
            <div className="sea-panel">
              {/* the "um" said out loud: what a filler looks like, beside what speed does. Decoration. */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
                <p aria-hidden="true" className="bubble from-you mb-2 bg-teal px-7 pt-3 pb-6 text-8xl leading-[0.8] font-extrabold tracking-[-0.05em] text-teal-foreground select-none max-sm:text-6xl"><span className="um-in">um</span></p>
                <div className="min-w-0 flex-1 basis-64">
                  <h3 className="text-2xl font-semibold">See what your pace does.</h3>
                  <p className="mt-2 max-w-[52ch] text-muted-foreground">Drag the slider. Fast speech squeezes the words together, slow speech lets them out.</p>
                </div>
              </div>
              <div className="mt-5"><PaceSpecimen metrics={sampleMetrics} words={sampleTranscript.words} /></div>
            </div>
            <div className="sea-panel">
              <h3 className="mb-5 text-2xl font-semibold">How it works</h3>
              {/* a real sequence, so numbered */}
              <ol className="grid gap-8 xl:grid-cols-3 xl:gap-6">
                {STEPS.map((step, i) => (
                  <li key={step.title} className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal font-semibold text-teal-foreground dark:bg-teal-mark dark:text-background">{i + 1}</span>
                      <h4 className="text-lg leading-tight font-semibold">{step.title}</h4>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
                    <figure className="mt-auto pt-4">
                      <figcaption className="mb-1.5 text-sm text-muted-foreground">Example</figcaption>
                      <div className="rounded-[1.25rem] bg-accent p-4 text-sm">{step.example}</div>
                    </figure>
                  </li>
                ))}
              </ol>
            </div>
          </Parts>
        </Stop>

        <Stop at={3}>
          <div className="sea-split">
            <div>
              <h2 className={H2}>Find the practice you need.</h2>
              <p className={LEAD}>Warm up first, then practice your own speech or try something new. Want to read first? Try our <Link href="/tips" className={LINK}>speaking tips</Link>.</p>
              {/* Topic of the day: the same impromptu question for everyone, before signing up */}
              <div className="mt-6"><TodaysTopic /></div>
            </div>
            <ul className="sea-panel sea-slim grid gap-x-3 gap-y-1 sm:grid-cols-2">
              {[WARM_UP, ...OWN_SPEECH, ...OTHER_WAYS].map(({ title, href, Icon, hint, isNew }) => (
                <li key={href}>
                  <Link href={href} prefetch={false} data-sound="select" className="flex min-h-14 items-center gap-4 rounded-2xl px-3 py-2.5 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring sm:py-4">
                    <Icon aria-hidden="true" className="size-6 shrink-0 text-brand" />
                    <span>
                      <span className="flex items-center gap-2 text-lg leading-tight font-semibold">{title}{isNew && <NewTag />}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Stop>

        <Stop at={4}>
          <div className="sea-split">
            <div>
              <h2 className={H2}>3rd place, 2026 Congressional App Challenge.</h2>
              <p className={LEAD}>We built Learn2Speech as students, for anyone with a speech coming up. <Link href="/about" className={LINK}>Why we built it</Link>.</p>
            </div>
            <div className="sea-slim on-teal rounded-[1.75rem] bg-teal p-7">
              <h2 className="text-2xl font-bold text-balance">Your recordings stay yours.</h2>
              <p className="mt-3 text-muted-foreground">Every recording, transcript and piece of feedback is locked to your account. Even someone who guesses a link can&apos;t see it.</p>
              <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                <Link href="/privacy" className={LINK}>Privacy Policy</Link>
                <Link href="/terms" className={LINK}>Terms and Conditions</Link>
                <Link href="/accessibility" className={LINK}>Accessibility</Link>
              </p>
            </div>
          </div>
        </Stop>

        <Stop at={5}>
          <div className="sea-split">
            <div className="lg:self-end">
              <h2 className={H2}>Your next speech starts here.</h2>
              <p className={LEAD}>Thirty seconds is enough to hear something new about how you talk.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/signup" className={buttonVariants({ size: "lg", className: "h-13 px-7" })}>Create a free account</Link>
                <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline", className: "h-13 px-7" })}>Log in</Link>
              </div>
            </div>
            <div className="sea-panel sea-slim">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                <h2 className="text-2xl font-semibold">Questions</h2>
                <p className="text-muted-foreground">Something else? <Link href="/contact" className={LINK}>Ask us</Link>.</p>
              </div>
              {/* questions as a chat. The open one is the one you asked: it turns teal, with the answer under it.
                  <details name> is the browser's own "one open at a time", so it needs no script. */}
              <div className="mt-4 space-y-2">
                {FAQ.map((item) => (
                  <details key={item.q} name="questions" className="group">
                    <summary data-sound="pop" className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-[1.5rem] bg-accent px-5 py-2.5 font-medium outline-none transition-colors duration-200 group-open:bg-teal group-open:text-teal-foreground focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      {item.q}
                      <Plus aria-hidden="true" className="size-5 shrink-0 transition-transform duration-200 ease-out group-open:rotate-45" />
                    </summary>
                    <p className="px-5 pt-3 pb-3">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </Stop>
      </SeaShell>
      {/* first visit after signing up: the welcome (shows only for new accounts, once) */}
      <Welcome />
    </main>
  );
}
