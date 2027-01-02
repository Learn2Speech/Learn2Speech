// What every "?" explains (components/help/help-tip.tsx). One line, a picture of the thing itself with made-up numbers, then
// two to four short points. Keep it true: the numbers match lib/limits.ts, lib/metrics/describe.ts and lib/streak/streak.ts.
import { Check, X } from "lucide-react";
import { Gauge, FILLER_BANDS, PAUSE_BANDS, paceBands } from "@/components/results/metrics-cards";
import RunWave from "@/components/usage/run-wave";
import { CardBadge } from "@/components/timer/time-card";
import { wrapUpWindow } from "@/lib/timer/signals";
import { MIN_WORDS, RATE_WINDOW_MS, SILENCE_MS } from "@/lib/game/no-um";
import { USER_DAILY_LIMIT } from "@/lib/limits";
import { FILLER_WORDS } from "@/lib/metrics/fillers";
import { MIN_TAKE_MS, POINTS } from "@/lib/metrics/moments";
import { LONG_END_MS } from "@/lib/metrics/pause-quality";
import { cn } from "@/lib/utils";

type Help = { title: string; lead: string; picture: React.ReactNode; points: [string, string][] };

const BOX = "rounded-[1.25rem] bg-accent p-5";

function GaugePicture({ caption, ...gauge }: React.ComponentProps<typeof Gauge> & { caption: string }) {
  return (
    <div className={BOX}>
      <div className="relative mx-auto flex aspect-[200/112] w-44 items-end justify-center">
        <Gauge {...gauge} />
        <span className="pb-1 text-sm font-semibold">{caption}</span>
      </div>
      <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {[["bg-orange", "you"], ["bg-teal-mark", "on target"], ["bg-foreground/30", "close"], ["bg-foreground/12", "off target"]].map(([color, name]) => (
          <span key={name} className="flex items-center gap-1.5"><span className={cn("size-3 rounded-full", color)} />{name}</span>
        ))}
      </p>
    </div>
  );
}

// a few bars that rise one after another; o = orange (a filler), - = a gap (a long pause)
function BarsPicture({ bars, className, tones }: { bars: number[]; className?: string; tones: (i: number) => string }) {
  return (
    <div className={cn("flex h-20 items-end gap-2", className)}>
      {bars.map((height, i) => <span key={i} className={cn("grow-up flex-1 rounded-full", tones(i))} style={{ height: `${height}%`, animationDelay: `${120 + i * 25}ms` }} />)}
    </div>
  );
}

const WAVE = [40, 75, 55, 90, 60, 80, 45, 0, 0, 0, 70, 95, 50, 85, 65, 40];

const HELP = {
  runs: {
    title: "Runs left today",
    lead: "Each time you ask for feedback, that's one run.",
    picture: <div className={BOX}><RunWave left={USER_DAILY_LIMIT - 3} limit={USER_DAILY_LIMIT} /><p className="mt-3 text-center text-sm">3 used, {USER_DAILY_LIMIT - 3} left</p></div>,
    points: [
      ["What counts:", "recordings, impromptu speeches, uploads and trying again. Recording without asking for feedback is free."],
      ["When they come back:", "each run comes back 24 hours after you used it, not all at midnight."],
      ["Why there's a limit:", "every run costs us a little money, and Learn2Speech is free for you."],
    ],
  },
  topic: {
    title: "Adding a topic",
    lead: "Tell the coach what your speech is about, and its tips fit that speech.",
    picture: (
      <div className="space-y-1 text-sm">
        <p className="bubble from-you on-teal ml-10 bg-teal px-5 py-3">Why school should start later</p>
        <p className="bubble from-coach mr-10 bg-accent px-5 py-3">Say your position in the first sentence.</p>
      </div>
    ),
    points: [
      ["With a topic:", "you also hear whether you stayed on it, and your pace is judged for that kind of speech."],
      ["Kind of speech:", "pick one, such as a debate or a toast, to choose the pace target yourself. You don't need a topic for it."],
      ["Without either:", "you get general feedback. That's fine too."],
    ],
  },
  script: {
    title: "Adding a script",
    lead: "Paste what you planned to say, and we compare it with what you really said.",
    picture: (
      <div className={cn(BOX, "space-y-4")}>
        <p className="font-semibold">You said 92% of your script.</p>
        <div><p className="text-sm font-medium">Skipped</p><p className="mt-1 border-l-2 border-destructive/50 pl-3">“Most get seven.”</p></div>
        <div><p className="text-sm font-medium">Added</p><p className="mt-1 border-l-2 border-brand pl-3">“And that hurts grades.”</p></div>
      </div>
    ),
    points: [
      ["Skipped:", "in your script, but we didn't hear it."],
      ["Added:", "you said it, but it wasn't in your script."],
      ["While recording:", "you can open your script and read from it."],
    ],
  },
  live: {
    title: "Live filler counter",
    lead: "Counts your ums and uhs on screen while you talk, so you catch them as they happen.",
    picture: (
      <div className={cn(BOX, "flex items-center justify-between gap-4")}>
        <p className="text-lg">So, <span className="rounded-full bg-highlight/30 px-2">um</span>, my first point is</p>
        <span className="pop-in text-5xl font-bold text-brand" style={{ animationDelay: "350ms", animationFillMode: "backwards" }}>1</span>
      </div>
    ),
    points: [
      ["It's a rough count:", "your browser does the listening. The count in your results is the careful one."],
      ["Distracting?", "Turn it off. Your feedback is the same either way."],
      ["We never save what it hears.", "Some browsers send the sound to their own speech service to do the listening."],
    ],
  },
  pace: {
    title: "Pace",
    lead: "How many words you say in a minute.",
    picture: <GaugePicture value={148} min={60} max={220} bands={paceBands({ low: 120, high: 160 })} caption="148 a minute" />,
    points: [
      ["Most speeches:", "120 to 160 words a minute is easy to follow."],
      ["With a topic:", "the target changes to fit that kind of speech."],
      ["Too fast?", "Pause for a breath after each main point."],
    ],
  },
  fillers: {
    title: "Filler words",
    lead: "Sounds like “um” and “uh” that fill a gap while you think.",
    picture: <GaugePicture value={3} min={0} max={12} bands={FILLER_BANDS} caption="3 a minute" />,
    points: [
      ["The dial shows fillers per minute,", "so a long speech isn't judged harder than a short one. 2 or fewer is few."],
      ["Minutes run from your first word to your last,", "so silence before you start doesn't count. Under 30 seconds there's no rate: too short to be fair."],
      ["Under the dial:", "your most-used filler word, once you have 5 or more and one word is at least half of them and twice the next."],
      ["Not counted:", "words like “like” and “you know”, because they're often used correctly."],
    ],
  },
  pauses: {
    title: "Long pauses",
    lead: "Silences longer than one second between words.",
    picture: <GaugePicture value={5} min={0} max={12} bands={PAUSE_BANDS} caption="5 a minute" />,
    points: [
      ["Some are good:", "a pause after a big point lets it sink in. 4 or fewer a minute is steady."],
      ["Too many", "can sound like you lost your place."],
      ["Where they fell:", "at a sentence end (usually fine, if not too long), after a comma, or mid-sentence (can sound like hesitation). Read from the transcript's punctuation, which can be wrong."],
    ],
  },
  timeline: {
    title: "Where it happened",
    lead: "Your whole recording from start to end, left to right.",
    picture: (
      <div className="on-teal rounded-[1.25rem] bg-teal p-5">
        <BarsPicture bars={WAVE} className="items-center gap-1.5" tones={(i) => (i === 3 || i === 12 ? "bg-highlight" : "bg-teal-mark")} />
        <p className="mt-3 flex justify-between text-sm"><span>orange: a filler word</span><span>gap: a long pause</span></p>
      </div>
    ),
    points: [
      ["Look for groups.", "Fillers close together usually mean you weren't sure what came next. Practice that part."],
      ["The bars", "show where you were speaking, not how loud you were."],
      ["The lighter band", "is your longest stretch with no filler word and no long pause: your best moment."],
    ],
  },
  moments: {
    title: "Hear the difference",
    lead: "Two short clips from your own recording: one that went well and one to work on.",
    picture: (
      <div className="space-y-2 text-sm">
        <p className={BOX}><span className="font-semibold">Best:</span> &ldquo;My first point is sleep.&rdquo;</p>
        <p className={BOX}><span className="font-semibold">Roughest:</span> &ldquo;And, <span className="rounded-full bg-highlight/30 px-2">um</span>, the, <span className="rounded-full bg-highlight/30 px-2">uh</span>, second&rdquo;</p>
      </div>
    ),
    points: [
      ["Best:", "from your longest stretch with no filler word or long pause."],
      ["Roughest:", `the 10 seconds with the most slips. A filler word counts ${POINTS.filler}, a pause in the middle of a sentence ${POINTS.pause}, a pause over ${LONG_END_MS / 1000} seconds ${POINTS.longPause}, and an unclear word ${POINTS.unclear}. One “um” is never enough to be called rough.`],
      ["Poems and dramatic readings:", "pauses are part of the reading, so they don't count."],
      ["Short takes:", `under ${MIN_TAKE_MS / 1000} seconds there's nothing to pick from.`],
    ],
  },
  streak: {
    title: "Streaks and weekly goals",
    lead: "Two ways to see how often you practice.",
    picture: (
      <div className={cn(BOX, "flex justify-between")}>
        {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
          <span key={i} className="grid justify-items-center gap-1.5 text-sm font-medium">
            {day}
            <span className={cn("grow-up flex size-8 items-center justify-center rounded-full", i > 0 && i < 4 ? "bg-teal text-teal-foreground dark:bg-teal-mark dark:text-background" : "bg-foreground/10")} style={{ animationDelay: `${120 + i * 35}ms` }}>
              {i > 0 && i < 4 && <Check className="size-4" strokeWidth={3} />}
            </span>
          </span>
        ))}
      </div>
    ),
    points: [
      ["Streak:", "how many days in a row you finished a practice run."],
      ["Weekly goal:", "how many runs you want to do in a week. Change it with − and +."],
      ["What counts:", "finished recordings of 15 seconds or more."],
    ],
  },
  goals: {
    title: "Your own goals",
    lead: "Pick your own targets, and every result says whether you hit them.",
    picture: (
      <div className={cn(BOX, "space-y-2")}>
        <p className="flex items-center gap-2"><Check className="size-5 text-green-800 dark:text-green-400" /> 2 or fewer fillers a minute</p>
        <p className="flex items-center gap-2"><X className="size-5 text-destructive" /> 130 to 150 words a minute</p>
      </div>
    ),
    points: [
      ["They're extra:", "the dials and the coach still use the usual targets."],
      ["Change them any time.", "Your older results are checked again with the new goals."],
    ],
  },
  trend: {
    title: "How we compare your takes",
    lead: "Your newest takes against the ones just before them.",
    picture: <div className={BOX}><BarsPicture bars={[90, 85, 95, 60, 55, 50]} className="justify-between *:max-w-4" tones={(i) => (i > 2 ? "bg-teal-mark" : "bg-foreground/25")} /><p className="mt-3 flex justify-between text-sm"><span>before</span><span>newest</span></p></div>,
    points: [
      ["Up to 5 against 5,", "using the middle value, so with more takes one odd one matters less."],
      ["Better pace", "means closer to your target, not just slower."],
      ["Kept apart:", "practice, impromptu and script runs, because they aren't equally hard."],
    ],
  },
  duplicates: {
    title: "Duplicates",
    lead: "The same audio, uploaded more than once.",
    picture: (
      <div className={cn(BOX, "space-y-3")}>
        <p className="font-medium">Debate take 1</p>
        <p className="flex items-center gap-2 font-medium opacity-60">Debate take 1 <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">Duplicate</span></p>
      </div>
    ),
    points: [
      ["They don't count twice", "in your charts."],
      ["Hiding them", "only cleans up this list. Nothing is deleted."],
    ],
  },
  signals: {
    title: "Time signals",
    lead: "Cards on the clock that show how your time is going, the way a timekeeper holds them up.",
    picture: (
      <div className={cn(BOX, "flex flex-wrap justify-center gap-3")}>
        <CardBadge card="green" word="Halfway" />
        <CardBadge card="yellow" word="Wrap up" />
        <CardBadge card="red" word="Time" />
      </div>
    ),
    points: [
      ["Green circle:", "you're halfway."],
      ["Yellow triangle:", `${wrapUpWindow(120)} seconds left (${wrapUpWindow(60)} or ${wrapUpWindow(30)} in shorter speeches). Start wrapping up.`],
      ["Red stop sign:", "your time is up."],
      ["They're only signals:", "they don't change when the recording stops, and they make no sound."],
    ],
  },
  noum: {
    title: "The No-um game",
    lead: "Keep talking. The first filler word ends your run.",
    picture: <div className={cn(BOX, "text-center")}><p className="text-4xl font-bold tabular-nums">0:42</p><p className="mt-2 text-sm">Ended on “um”</p></div>,
    points: [
      ["Filler words:", `only ${FILLER_WORDS.join(", ")}. "Like" and "so" don't count, because they are often normal words.`],
      ["No staying quiet:", `the run also ends after ${SILENCE_MS / 1000} seconds with no new words, or with fewer than ${MIN_WORDS} words in ${RATE_WINDOW_MS / 1000} seconds.`],
      ["As far as your browser heard:", "browsers miss some ums, and can take a moment to confirm one."],
      ["Your best score", "stays in this browser. Nothing is recorded or saved online."],
    ],
  },
} satisfies Record<string, Help>;

export type HelpTopic = keyof typeof HELP;
export const HELP_TOPICS: Record<HelpTopic, Help> = HELP;
