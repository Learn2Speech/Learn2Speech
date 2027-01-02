// "Practice drill": one or two short exercises picked by code from this take's numbers (lib/drills), shown
// right under the coach's feedback and the three numbers. Labelled as coming from the numbers, so it reads as an extra to the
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
    <section aria-labelledby="drills-heading">
      <div>
        <h2 id="drills-heading" className="text-2xl font-semibold">{many ? "Practice drills" : "Practice drill"}</h2>
        <p className="mt-2 max-w-[60ch] text-muted-foreground">
          {drills.length
            ? `A short exercise picked from your numbers, to go with the coach's tips above.`
            : tooShort
              ? "Drills need a take of at least 15 seconds."
              : "No drill this time: your pace, filler words and pauses are all in a good range. Keep it up."}
        </p>
      </div>
      {drills.length > 0 && (
        <ol className={`mt-4 grid gap-3 ${many ? "lg:grid-cols-2" : ""}`}>
          {drills.map((drill, i) => (
            // the first drill is the one to do; a second is plain, so there's only one tinted box
            <li key={drill.kind} className={i === 0 ? "rounded-[1.75rem] bg-pair p-5 sm:p-6" : "p-5 sm:p-6"}>
              <h3 className="text-lg font-semibold">{drill.title}</h3>
              <p className="mt-1 text-sm text-foreground/80">{drill.measured}</p>
              <p className="mt-3 max-w-[65ch]">{drill.exercise}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href={href} className={buttonVariants({ variant: "outline", size: "lg", className: i === 0 ? "bg-background" : "" })}>
                  Practice this<span className="sr-only">: {drill.title}</span>
                </Link>
                <span className="flex items-center gap-1.5 text-sm text-foreground/80">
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
