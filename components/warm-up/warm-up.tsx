"use client"; // steps, ticks and the breathing timer live in the browser
// The warm-up routine: a numbered list of the steps (wide screens) next to the current step. Each step has a
// short lead, things to tick off and Back / Next; the last one leads straight into practice. Ticks are kept
// only while the page is open. Changing step moves focus to the step's heading, so keyboard and screen reader
// users land on the new content.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Mic, Shuffle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import Breathing from "@/components/warm-up/breathing";
import { STEPS } from "@/lib/warm-up/warm-up";
import { cn } from "@/lib/utils";

export default function WarmUp() {
  const [index, setIndex] = useState(0);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [breathed, setBreathed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = STEPS[index];

  // after a step change (not on first load), focus the new heading
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);
  const go = (i: number) => { moved.current = true; setIndex(i); };

  const done = (i: number) => {
    const s = STEPS[i];
    if (s.id === "breathe") return breathed;
    if (s.id === "go") return false;
    return s.checks.every((_, c) => ticked[`${s.id}-${c}`]);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      {/* the whole routine at a glance; also a way to jump (phones get "Step 2 of 5" instead) */}
      <nav aria-label="Warm-up steps" className="max-lg:hidden">
        <ol className="border-t border-foreground">
          {STEPS.map((s, i) => (
            <li key={s.id} className="border-b">
              <button type="button" onClick={() => go(i)} aria-current={i === index ? "step" : undefined}
                className={cn("flex w-full items-center gap-4 py-4 text-left text-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  i === index ? "font-semibold" : "text-muted-foreground hover:text-foreground")}>
                <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums",
                  done(i) ? "border-(--brand) bg-(--brand) text-background" : i === index ? "border-foreground" : "border-border")}>
                  {done(i) ? <Check className="size-4" /> : i + 1}
                </span>
                {s.title}
                {done(i) && <span className="sr-only"> (done)</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section aria-labelledby="warm-up-step" className="border-t border-foreground pt-6">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Step {index + 1} of {STEPS.length}</p>
        <h2 id="warm-up-step" ref={heading} tabIndex={-1} className="mt-2 text-3xl font-semibold outline-none sm:text-4xl">{step.title}</h2>
        <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{step.lead}</p>

        <div className="mt-8">
          {step.id === "breathe" && <Breathing onDone={() => setBreathed(true)} />}
          {step.checks.length > 0 && (
            <fieldset>
              <legend className="sr-only">{step.title}: things to do</legend>
              <ul className="space-y-1">
                {step.checks.map((text, c) => {
                  const key = `${step.id}-${c}`;
                  return (
                    <li key={key}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-md py-2 text-lg">
                        <input type="checkbox" checked={!!ticked[key]} onChange={(e) => setTicked((t) => ({ ...t, [key]: e.target.checked }))}
                          className="mt-1.5 size-5 shrink-0 accent-(--primary)" />
                        <span className={cn(ticked[key] && "text-muted-foreground line-through decoration-1")}>{text}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
          {step.id === "go" && (
            <div className="flex flex-wrap gap-3">
              <Link href="/record" className={buttonVariants({ size: "lg", className: "h-12 px-6 text-base" })}><Mic /> Start recording</Link>
              <Link href="/impromptu" className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 border-foreground/30! px-6 text-base" })}><Shuffle /> Try an impromptu topic</Link>
            </div>
          )}
        </div>

        {/* ticking isn't required: Next always works */}
        <div className="mt-10 flex flex-wrap items-center gap-3 border-t pt-6">
          {index > 0 && (
            <Button type="button" variant="ghost" onClick={() => go(index - 1)} className="h-12 px-4 text-base"><ArrowLeft /> Back</Button>
          )}
          {index < STEPS.length - 1 && (
            <Button type="button" variant={step.id === "breathe" && !breathed ? "outline" : "default"} onClick={() => go(index + 1)}
              className={cn("h-12 px-6 text-base", step.id === "breathe" && !breathed && "border-foreground/30!")}>
              Next: {STEPS[index + 1].title} <ArrowRight />
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
