"use client"; // switches that change right away
// The Settings page's own controls. Each one reads and writes the same setting as the control on the page it belongs to.
import { useId, useState } from "react";
import { AudioLines, Minus, Plus } from "lucide-react";
import { useCoachVoice } from "@/components/qa/use-coach-voice";
import VoicePanel from "@/components/qa/voice-panel";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { setSetting, useSetting } from "@/components/settings/use-setting";
import { useWeeklyGoal } from "@/components/streak/use-weekly-goal";
import Segments from "@/components/ui/segments";
import SwitchToggle from "@/components/ui/switch-toggle";
import { formatClock, LENGTH_STEP, MAX_LENGTH, MIN_LENGTH } from "@/lib/impromptu/topics";
import type { SettingName } from "@/lib/settings/settings";
import { MAX_WEEKLY_GOAL, MIN_WEEKLY_GOAL } from "@/lib/streak/streak";

export const BOX = "divide-y rounded-[1.75rem] bg-accent px-6 [&>*]:py-5";
export const ROW = "flex flex-wrap items-center justify-between gap-x-6 gap-y-3";
const THEMES = [["light", "Light"], ["dark", "Dark"], ["system", "Match my device"]] as const;

function Switch({ name, label, hint, startsOn = true }: { name: SettingName; label: string; hint: string; startsOn?: boolean }) {
  const id = useId();
  const value = useSetting(name);
  const on = value === null ? startsOn : value === "on";
  return (
    <div>
      <SwitchToggle on={on} onChange={(next) => setSetting(name, next ? "on" : "off")} describedBy={id} className="text-left text-base" label={label} />
      <p id={id} className="pl-14 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

function Stepper({ label, hint, value, shown, step, min, max, onChange }: {
  label: string; hint: string; value: number; shown: string; step: number; min: number; max: number; onChange: (value: number) => void;
}) {
  const id = useId();
  const button = "flex size-11 items-center justify-center rounded-full outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";
  return (
    <div className={ROW}>
      <div>
        <p id={id} className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <div role="group" aria-labelledby={id} className="inline-flex max-w-full flex-wrap items-center justify-center rounded-[1.75rem] bg-background p-1">
        {/* aria-disabled, not disabled: at the limit the button keeps keyboard focus */}
        <button type="button" data-sound={value <= min ? "none" : "tick"} aria-label={`Lower: ${label}`} aria-disabled={value <= min} onClick={() => { if (value > min) onChange(value - step); }} className={button}><Minus className="size-4" /></button>
        <span aria-live="polite" className="min-w-20 text-center text-sm font-medium tabular-nums">{shown}</span>
        <button type="button" data-sound={value >= max ? "none" : "tick"} aria-label={`Raise: ${label}`} aria-disabled={value >= max} onClick={() => { if (value < max) onChange(value + step); }} className={button}><Plus className="size-4" /></button>
      </div>
    </div>
  );
}

export function LookSettings() {
  const { setTheme } = useTheme();
  const theme = (useSetting("theme") ?? "system") as (typeof THEMES)[number][0];
  return (
    <div className={BOX}>
      <div className={ROW}>
        <p id="theme-label" className="font-medium">Light or dark</p>
        <Segments options={THEMES} value={theme} labelledBy="theme-label" onChange={(next) => { setTheme(next); setSetting("theme", next); }}
          className="flex flex-wrap gap-1 rounded-[1.6rem] bg-background p-1" itemClassName="min-h-11 max-sm:px-2.5" />
      </div>
      <Switch name="sound" label="Button sounds" hint="Short, quiet sounds when you press things. Always silent while you record." />
    </div>
  );
}

export function PracticeSettings() {
  const length = Number(useSetting("speech_length")) || 120;
  return (
    <div className={BOX}>
      <Stepper label="Impromptu speech length" hint="What the clock starts at. You can still change it for each speech."
        value={length} shown={formatClock(length)} step={LENGTH_STEP} min={MIN_LENGTH} max={MAX_LENGTH} onChange={(next) => setSetting("speech_length", String(next))} />
      <Switch name="think_first" label="30 seconds to think first" hint="Impromptu gives you time to plan before it starts recording." />
      <Switch name="live_fillers_impromptu" label="Live filler counter in Impromptu" hint="Counts your ums while you speak." />
      {/* why "on" may not mean on: components/live-fillers/use-live-fillers.ts */}
      <Switch name="live_fillers_free" startsOn={false} label="Live filler counter in Record"
        hint="Either counter only starts by itself if your browser can listen without sending your voice anywhere. Otherwise, turn it on when you record." />
      <Switch name="space_shortcut" label="Space bar starts and stops recording" hint="Only on a keyboard, on Record and Impromptu." />
      <Switch name="qa_offer" label="Q&A with your results" hint="A coach can ask you follow-up questions about a speech." />
      <QaVoice />
    </div>
  );
}

// The Q&A coach's voice: which one, and whether it speaks at all (the same panel as on the Q&A page)
function QaVoice() {
  const voice = useCoachVoice();
  const [open, setOpen] = useState(false);
  const name = !voice.on ? "Off" : voice.voices.find((v) => v.id === voice.choice)?.name
    ?? (voice.choice.startsWith("device:") ? voice.choice.slice(7) : "This device's voice");
  return (
    <div className={ROW}>
      <div>
        <p className="text-base font-medium">Q&amp;A coach&apos;s voice</p>
        <p className="text-sm text-muted-foreground">{name}</p>
      </div>
      <Button variant="outline" className="border-foreground/30!" onClick={() => setOpen(true)}><AudioLines /> Change</Button>
      <VoicePanel voice={voice} open={open} onOpenChange={setOpen} />
    </div>
  );
}

export function WeeklyGoal({ savedGoal }: { savedGoal: number }) {
  const { goal, changeGoal, errorMessage } = useWeeklyGoal(savedGoal);
  return (
    <div className={BOX}>
      <div>
        <Stepper label="Weekly practice goal" hint="How many practices you aim for each week." value={goal} shown={`${goal} a week`} step={1}
          min={MIN_WEEKLY_GOAL} max={MAX_WEEKLY_GOAL} onChange={changeGoal} />
        {errorMessage && <p role="alert" className="mt-2 text-sm text-destructive">{errorMessage}</p>}
      </div>
    </div>
  );
}
