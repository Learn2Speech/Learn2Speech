"use client"; // steps, ticks and the breathing timer live in the browser
// The warm-up routine: the steps as a row of numbered pills (wide screens) above the current step. Each step has a
// short lead, things to tick off and Back / Next; the last one leads straight into practice. Ticks are kept
// only while the page is open. Changing step moves focus to the step's heading, so keyboard and screen reader
// users land on the new content.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Mic, Shuffle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import Breathing, { CIRCLE } from "@/components/warm-up/breathing";
import { STEPS } from "@/lib/warm-up/warm-up";
import { slideIn, useSlidingPill } from "@/components/motion";
import { cn } from "@/lib/utils";

export default function WarmUp() {
  const [index, setIndex] = useState(0);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [breathed, setBreathed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = STEPS[index];
  const count = step.checks.filter((_, c) => ticked[`${step.id}-${c}`]).length;

  // after a step change (not on first load), focus the new heading
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);
  const go = (i: number) => { moved.current = true; setIndex(i); if (i !== index) slideIn(stage.current, i > index ? 1 : -1); };
  const stage = useRef<HTMLDivElement>(null);
  const { ref, pill } = useSlidingPill<HTMLElement>(step.id); // the highlight slides to the step you pick

  const done = (i: number) => {
    const s = STEPS[i];
    if (s.id === "breathe") return breathed;
    if (s.id === "go") return false;
    return s.checks.every((_, c) => ticked[`${s.id}-${c}`]);
  };

  return (
    <div>
      {/* the whole routine at a glance; also a way to jump (phones get "Step 2 of 5" instead) */}
      <nav ref={ref} aria-label="Warm-up steps" className="relative isolate mb-6 max-md:hidden">
        <ol className="flex flex-wrap gap-1">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button type="button" onClick={() => go(i)} data-sound="select" data-on={i === index} aria-current={i === index ? "step" : undefined}
                className="pill-item relative z-10 flex h-11 items-center gap-2 rounded-full pr-4 pl-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span aria-hidden="true" className={cn("flex size-7 items-center justify-center rounded-full tabular-nums",
                  i === index ? "bg-background text-foreground" : done(i) ? "bg-teal text-teal-foreground dark:bg-teal-mark dark:text-background" : "bg-accent")}>
                  {done(i) ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>
                {s.title}
                {done(i) && <span className="sr-only"> (done)</span>}
              </button>
            </li>
          ))}
        </ol>
        <span ref={pill} aria-hidden="true" className="pill" />
      </nav>

      {/* the coach talks you through one step at a time */}
      <section aria-labelledby="warm-up-step" className="bubble from-coach overflow-x-clip bg-accent p-6 sm:p-10">
        <div ref={stage} className="lg:relative lg:flex lg:min-h-96 lg:flex-col lg:justify-center lg:pr-72 xl:pr-[26rem]">
        <p className="text-sm text-muted-foreground md:sr-only">Step {index + 1} of {STEPS.length}</p>
        <h2 id="warm-up-step" ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">{step.title}</h2>
        <p className="mt-2 max-w-[60ch] text-lg text-muted-foreground">{step.lead}</p>

        <div className="mt-8">
          {step.id === "breathe" && <Breathing onDone={() => setBreathed(true)} />}
          {/* wide screens: the breathing circle stays on the later steps and grows with every tick */}
          {step.id !== "breathe" && (
            <div aria-hidden="true" className={cn(CIRCLE, "max-lg:hidden")}>
              <div className="absolute inset-0 rounded-full bg-background" />
              <div className="absolute inset-0 rounded-full bg-teal transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                style={{ transform: `scale(${step.id === "go" ? 1 : 0.7 + (0.3 * count) / step.checks.length})` }} />
              <div className="on-teal relative text-center text-teal-foreground">
                {step.id === "go" ? <Mic className="size-24" strokeWidth={1.75} /> : (
                  <>
                    <p className="text-6xl font-bold tabular-nums">{count}</p>
                    <p className="mt-1 text-lg font-semibold">of {step.checks.length} done</p>
                  </>
                )}
              </div>
            </div>
          )}
          {step.checks.length > 0 && (
            <fieldset>
              <legend className="sr-only">{step.title}: things to do</legend>
              <ul className="space-y-1">
                {step.checks.map((text, c) => {
                  const key = `${step.id}-${c}`;
                  return (
                    <li key={key}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-2xl py-2 text-lg">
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
              <Link href="/impromptu" className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 bg-background px-6 text-base" })}><Shuffle /> Try an impromptu topic</Link>
            </div>
          )}
        </div>

        {/* ticking isn't required: Next always works */}
        <div className="mt-10 flex flex-wrap items-center gap-3">
          {index > 0 && (
            <Button type="button" variant="ghost" onClick={() => go(index - 1)} className="h-12 px-4 text-base"><ArrowLeft /> Back</Button>
          )}
          {index < STEPS.length - 1 && (
            <Button type="button" variant={step.id === "breathe" && !breathed ? "outline" : "default"} onClick={() => go(index + 1)}
              className={cn("h-12 px-6 text-base", step.id === "breathe" && !breathed && "bg-background")}>
              Next: {STEPS[index + 1].title} <ArrowRight />
            </Button>
          )}
        </div>
        </div>
      </section>
    </div>
  );
}
