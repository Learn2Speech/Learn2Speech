// The Q&A coach: our logo (the speech bubble with sound bars) with a blue glow behind it. Its five states show what
// is happening: idle, speaking (bars talk), listening (the glow follows your voice), thinking (bars ripple) and
// reacting (one small pop). Motion and the glow's pulse live in globals.css (.coach) and stop with reduced motion;
// the state is also said in words by the session, so nothing depends on seeing this. Decorative: aria-hidden.
import type { Mood } from "@/lib/qa/feedback";
import { cn } from "@/lib/utils";

export type CoachState = "idle" | "speaking" | "listening" | "thinking" | "reacting";

const BARS = [
  { x: 140, y: 110, h: 60 },
  { x: 184, y: 80, h: 120 },
  { x: 228, y: 50, h: 180 },
  { x: 272, y: 90, h: 100 },
  { x: 316, y: 120, h: 40 },
];

// mood: how the coach takes an answer (lib/qa/feedback.ts moodOf): a hop for a great one, a nod for a good one, a
// thoughtful tilt for one that needs work. Shown once when it's set; the session also says it in words.
export default function Coach({ state, mood, level = 0, className }: { state: CoachState; mood?: Mood | null; level?: number; className?: string }) {
  return (
    <div aria-hidden="true" data-state={state} data-mood={mood ?? undefined} style={{ "--level": Math.min(1, Math.max(0, level)) } as React.CSSProperties}
      className={cn("coach relative grid place-items-center", className)}>
      <div className="coach-aura absolute inset-[6%] rounded-full bg-aura blur-2xl" />
      <svg viewBox="0 0 440 360" className="coach-body relative w-[62%]">
        <rect width="440" height="300" rx="80" fill="var(--brand)" />
        <path d="M180 299 L180 360 L240 299 Z" fill="var(--brand)" />
        <g fill="var(--background)">
          {BARS.map((b) => <rect key={b.x} className="coach-bar" x={b.x} y={b.y} width="24" height={b.h} rx="12" />)}
        </g>
      </svg>
    </div>
  );
}
