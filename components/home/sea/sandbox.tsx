"use client"; // the card changes as you pick
// "Make a sample card": pick a kind of speech, type a topic, and the sound particles in the sea gather into a made-up
// feedback card (lib/home/example-card.ts). Everything happens in the browser: nothing typed is sent, saved or read.
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Segments from "@/components/ui/segments";
import { reducedMotion } from "@/components/motion";
import { useSea } from "@/components/home/sea/context";
import { EXAMPLE_LABELS, EXAMPLE_TYPES, MAX_EXAMPLE_TOPIC, exampleCard, type ExampleType } from "@/lib/home/example-card";

const FORMING_MS = 850;
const OPTIONS = EXAMPLE_TYPES.map((t) => [t, EXAMPLE_LABELS[t]] as const);

export default function Sandbox() {
  const sea = useSea(), { setCard } = sea;
  const [type, setType] = useState<ExampleType>("persuasive");
  const [typed, setTyped] = useState("");
  const [topic, setTopic] = useState("");
  const [forming, setForming] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const card = exampleCard(type, topic);

  function form() {
    // on small screens the card can be below the fold
    if (sea.walking) box.current?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    clearTimeout(timer.current);
    if (!sea.alive()) return setForming(false); // no particles to wait for
    setForming(true);
    sea.regather();
    timer.current = setTimeout(() => setForming(false), FORMING_MS);
  }

  return (
    <div>
      <div className="sea-panel">
      <h3 className="sea-read-only mb-4 text-2xl font-semibold">Make a sample card</h3>
      <p id="sandbox-type" className="text-sm font-medium">What kind of speech?</p>
      <Segments options={OPTIONS} value={type} labelledBy="sandbox-type" onChange={(t) => { setType(t); form(); }}
        className="mt-2 flex w-fit flex-wrap gap-1 rounded-[1.5rem] bg-accent p-1" itemClassName="min-h-10 max-sm:px-3" />
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); setTopic(typed); form(); }}>
        <label htmlFor="sandbox-topic" className="text-sm font-medium">What’s it about? <span className="font-normal text-muted-foreground">(optional)</span></label>
        <div className="mt-2 flex gap-2 max-sm:flex-col">
          <Input id="sandbox-topic" value={typed} maxLength={MAX_EXAMPLE_TOPIC} autoComplete="off" enterKeyHint="done" placeholder="Should phones be banned at school?"
            aria-describedby="sandbox-note" className="min-w-0 sm:flex-1 bg-background" onChange={(e) => { setTyped(e.target.value); sea.excite(0.3); }} />
          <Button type="submit" variant="outline" className="h-11 px-5 text-base">Make my card</Button>
        </div>
        <p id="sandbox-note" className="mt-2 text-sm text-muted-foreground">What you type stays on this page. Nothing is sent.</p>
      </form>
      </div>

      <div ref={(el) => { box.current = el; setCard(el); }} data-forming={forming} className="sea-card mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="min-w-0 font-semibold wrap-anywhere">{card.title}</p>
          <p className="text-sm text-muted-foreground">{card.title === card.label ? "" : card.label}</p>
        </div>
        <p className="mt-3 text-sm font-medium">What to work on</p>
        <p className="mt-0.5 text-2xl leading-tight font-semibold tracking-[-0.03em] text-balance">{card.fix}</p>
        <p className="mt-2">{card.tip}</p>
        <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
          {[[card.wpm, `words a minute (aim for ${card.target})`], [card.fillers, "filler words"], [card.pauses, card.pauses === 1 ? "long pause" : "long pauses"]].map(([n, label]) => (
            <div key={label} className="flex items-baseline gap-2">
              <dd className="order-first text-xl font-bold text-brand tabular-nums">{n}</dd><dt className="text-sm text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">A made-up example. We haven’t heard you or read your topic.</p>
      </div>
      <p role="status" className="sr-only">{forming ? "" : `Example card for ${card.title}. What to work on: ${card.fix}.`}</p>
    </div>
  );
}
