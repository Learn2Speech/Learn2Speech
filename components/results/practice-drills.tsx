// "Practice drill": one or two short exercises picked by code from this take's numbers (lib/drills), shown
// right after the coach's feedback. Labelled as coming from the numbers, so it reads as an extra to the
// coach's tips, not a second opinion. Nothing shows for takes too short to measure.
import Link from "next/link";
import { Timer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Drill } from "@/lib/drills/drills";

export default function PracticeDrills({ drills, href, tooShort }: {
  drills: Drill[];
  href: string;       // where "Practice this" goes: Record, Redo (script mode) or Impromptu
  tooShort: boolean;  // under 15 seconds: say why there's no drill
}) {
  const many = drills.length > 1;
  return (
    <section aria-labelledby="drills-heading" className="grid gap-8 border-t border-foreground pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div>
        <h2 id="drills-heading" className="text-2xl font-semibold sm:text-3xl">{many ? "Practice drills" : "Practice drill"}</h2>
        <p className="mt-3 max-w-[40ch] text-muted-foreground">
          {drills.length
            ? `A short exercise picked from your numbers, to go with the coach's tips above.`
            : tooShort
              ? "Drills need a take of at least 15 seconds."
              : "No drill this time: your pace, filler words and pauses are all in a good range. Keep it up."}
        </p>
      </div>
      {drills.length > 0 && (
        <ol className="divide-y border-b">
          {drills.map((drill, i) => (
            <li key={drill.kind} className="py-6 first:pt-0">
              <h3 className="text-xl font-semibold">{drill.title}</h3>
              <p className="mt-1 text-muted-foreground">{drill.measured}</p>
              <p className="mt-3 max-w-[65ch] text-lg">{drill.exercise}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href={href} className={buttonVariants({ variant: i === 0 ? "default" : "outline", size: "lg", className: i === 0 ? "h-12 px-6" : "h-12 border-foreground/30! px-6" })}>
                  Practice this<span className="sr-only">: {drill.title}</span>
                </Link>
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Timer aria-hidden="true" className="size-4" /> {drill.seconds} seconds
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
