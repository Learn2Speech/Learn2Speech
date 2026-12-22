"use client"; // runs a clock and rotates the tips
// What the Upload and Record pages show while a recording is being saved and analyzed, so the wait feels
// short: moving sound bars, which of the two stages we're on, a clock counting up, and a tip that
// changes every few seconds. The stage is real (it comes from the upload code); the bars are
// decoration. The bar animation is the "wave" rule in globals.css.
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";

const STAGES = [
  { title: "Saving your recording", text: "It goes into your private storage. Only you can open it." },
  { title: "Listening to it", text: "Timing every word, counting fillers and pauses, then writing your coaching. This can take a few minutes. With sounds on, you'll hear a chime when it's ready." },
];

// Things worth knowing while you wait: speaking habits to try next time, how we score you, and features
// people miss. Keep each one short (it's read word by word) and true: the numbers match
// lib/metrics/describe.ts and lib/metrics/pauses.ts, the button names match the app.
const TIPS = [
  // speaking
  "Try a short breath instead of an “um” before a new idea.",
  "A planned pause sounds confident. A filled one sounds unsure.",
  "Slow down for your most important sentence. Speed up through the details.",
  "Know your first and last lines by heart. The middle can flex.",
  "End on a clear closing line, not “so yeah, that's it.”",
  "Say a number, then say what it means.",
  "Nervous? Your audience notices far less of it than you feel.",
  "Signpost your points: “first,” “second,” “finally.” Listeners keep track.",
  "Stand or sit up straight. Your voice carries better.",
  "Practice out loud. Reading silently skips the hard part.",
  "Lost your place? Pause, look at your notes, and keep going.",
  "Short sentences are easier to say and easier to follow.",
  "Look up at the end of each sentence, not in the middle.",
  "Practice the hard part three times, not the whole speech ten times.",
  // how we score
  "A comfortable speaking pace is 120 to 160 words per minute.",
  "A silence only counts as a long pause once it passes one second.",
  "Two or fewer fillers a minute counts as “few.”",
  "Fillers are counted per minute, so long speeches aren't punished.",
  // the app
  "Your results are saved to History, so you can leave and come back.",
  "Shorter recordings come back faster.",
  "Press “Redo this speech” on a result to compare two takes side by side.",
  "Add a topic before you record and the coaching is tuned to it.",
  "Paste your script and we'll show what you skipped or added.",
  "Impromptu gives you a surprise topic. Great for debate and interviews.",
  "History charts your pace, fillers and pauses over time.",
];

// every tip once in a random order before any repeats. Waiting only mounts after a click, never on the
// server, so the random order can't cause a hydration mismatch.
function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// bar heights in % of the box; fixed (not random) so the server and browser draw the same thing
const BARS = [30, 55, 80, 45, 95, 60, 35, 70, 100, 50, 75, 40, 90, 55, 30, 65, 85, 45, 70, 35, 60, 95, 50, 25];

// stage: 0 = saving the file, 1 = analyzing it. progress: 0-100 while the file uploads (lib/resumable-upload.ts)
export default function Waiting({ stage, fileName, progress = null }: { stage: 0 | 1; fileName: string; progress?: number | null }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const [tips] = useState(() => shuffled(TIPS));
  const tip = tips[Math.floor(seconds / 7) % tips.length];
  const clock = `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;

  return (
    // role="status": screen readers announce the stage when it changes
    <div role="status">
      <div aria-hidden="true" className="flex h-40 items-center gap-[1.5%] sm:h-56">
        {BARS.map((height, i) => (
          <span
            key={i}
            className="wave-bar flex-1 rounded-full bg-(--brand)"
            style={{ height: `${height}%`, animationDelay: `${i * -110}ms` }}
          />
        ))}
      </div>

      <p className="mt-6 flex items-baseline justify-between gap-4 text-sm">
        <span className="min-w-0 truncate font-medium">{fileName}</span>
        <span className="text-muted-foreground tabular-nums">{clock}</span>
      </p>

      <ol className="mt-6 space-y-5">
        {STAGES.map((item, i) => (
          <li key={item.title} className={`grid grid-cols-[2rem_1fr] gap-x-3 ${i > stage ? "text-muted-foreground" : ""}`}>
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-semibold text-teal-foreground tabular-nums dark:bg-teal-mark dark:text-background">
              {i < stage ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <div>
              <p className="text-xl leading-8 font-semibold">
                {item.title}
                {i < stage && <span className="sr-only"> (done)</span>}
              </p>
              {i === stage && <p className="mt-1 text-muted-foreground">{item.text}</p>}
              {/* how much of the file is up; silent for screen readers (they hear the stage, not every percent) */}
              {i === 0 && stage === 0 && progress !== null && (
                <div aria-hidden="true" className="mt-3 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                    <div className="h-full rounded-full bg-(--brand) transition-[width] duration-300" style={{ width: `${progress}%` }} />
                  </div>
                  <span className="w-10 text-right text-sm text-muted-foreground tabular-nums">{progress}%</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* Our logo "says" the tip: it nods as each new tip starts and the words come in one after another.
          key={tip} restarts both animations. aria-hidden: the tips are extra, and reading a new one every
          6 seconds would be noise. Motion lives in globals.css (.talk, .word-in), off with reduced motion. */}
      <div key={tip} aria-hidden="true" className="mt-8 flex items-end gap-4">
        <LogoMark className="talk h-10 w-auto shrink-0 sm:h-12" />
        <div className="bubble from-coach say flex-1 bg-accent px-6 py-5">
          <p className="text-sm text-muted-foreground">While you wait</p>
          <p className="mt-1 text-xl leading-snug font-semibold text-pretty sm:text-2xl">
            {tip.split(" ").map((word, i) => (
              <span key={i}>
                <span className="word-in" style={{ animationDelay: `${150 + i * 35}ms` }}>{word}</span>{" "}
              </span>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}
