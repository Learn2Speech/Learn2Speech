"use client";
// A number with a - and a + button, its label beside it. Used on Settings and on /timer.
// aria-disabled, not disabled: at the limit the button keeps keyboard focus.
import { useId } from "react";
import { Minus, Plus } from "lucide-react";

const BUTTON = "flex size-11 items-center justify-center rounded-full outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent disabled:opacity-40 disabled:hover:bg-transparent";

export default function Stepper({ label, icon, hint, value, shown, step, min, max, onChange }: {
  label: string; icon?: React.ReactNode; hint?: string; value: number; shown: string; step: number; min: number; max: number; onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        <p id={id} className="flex items-center gap-2 font-medium">{icon}{label}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div role="group" aria-labelledby={id} className="inline-flex max-w-full flex-wrap items-center justify-center rounded-[1.75rem] bg-background p-1">
        <button type="button" data-sound={value <= min ? "none" : "tick"} aria-label={`Lower: ${label}`} aria-disabled={value <= min}
          onClick={() => { if (value > min) onChange(value - step); }} className={BUTTON}><Minus aria-hidden="true" className="size-4" /></button>
        <span aria-live="polite" className="min-w-20 text-center text-sm font-medium tabular-nums">{shown}</span>
        <button type="button" data-sound={value >= max ? "none" : "tick"} aria-label={`Raise: ${label}`} aria-disabled={value >= max}
          onClick={() => { if (value < max) onChange(value + step); }} className={BUTTON}><Plus aria-hidden="true" className="size-4" /></button>
      </div>
    </div>
  );
}
