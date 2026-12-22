// Today's runs as a sound wave: one bar per run, colored while you still have it. Orange when few are left.
// Decoration: the words and the role="progressbar" around it say the same thing.
import { cn } from "@/lib/utils";

const HEIGHTS = [45, 70, 55, 90, 65, 100, 75, 50, 85, 60]; // % of the row, repeated; fixed so server and browser agree

export default function RunWave({ left, limit }: { left: number; limit: number }) {
  return (
    <div aria-hidden="true" className="flex h-9 items-center gap-1">
      {Array.from({ length: limit }, (_, i) => (
        <span key={i} style={{ height: `${HEIGHTS[i % HEIGHTS.length]}%`, animationDelay: `${i * 18}ms` }}
          className={cn("grow-mid min-w-0 flex-1 rounded-full transition-colors duration-300", i >= left ? "bg-foreground/12" : left <= 3 ? "bg-highlight" : "bg-teal-mark")} />
      ))}
    </div>
  );
}
