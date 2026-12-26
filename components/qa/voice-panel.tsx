"use client";
// The coach's voice panel: speak out loud or not, and which voice. Natural voices (AssemblyAI) sound human; the
// device's own voices are free and private but robotic. Every voice has a "Hear" button. The choice is saved as a
// setting (qa_voice_id), so it follows the account. Opened from the session's top bar and from Settings.
import { useId, useState } from "react";
import { Check, Play, Square } from "lucide-react";
import type { CoachVoice } from "@/components/qa/use-coach-voice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SwitchToggle from "@/components/ui/switch-toggle";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { cn } from "@/lib/utils";

export default function VoicePanel({ voice, open, onOpenChange }: { voice: CoachVoice; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const noteId = useId();
  const hear = (id: string) => {
    if (playing === id) { voice.stop(); setPlaying(null); return; }
    setPlaying(id);
    void voice.preview(id).finally(() => setPlaying((p) => (p === id ? null : p)));
  };
  const close = (next: boolean) => { if (!next) { voice.stop(); setPlaying(null); } onOpenChange(next); };
  const rows = [
    ...voice.voices.map((v) => ({ id: v.id, name: v.name, note: v.note, group: "natural" as const })),
    ...voice.devices.slice(0, 8).map((d) => ({ id: `device:${d.name}`, name: d.name.replace(/^(Microsoft|Google|Apple)\s+/, "").replace(/\s*-\s*English.*$/, ""), note: d.lang, group: "device" as const })),
  ];
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className={cn(DIALOG_CLASS, "max-h-[90dvh] overflow-y-auto sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle>Coach&apos;s voice</DialogTitle>
          <DialogDescription>Pick who asks your questions. Press Hear to try one.</DialogDescription>
        </DialogHeader>
        <div>
          <SwitchToggle on={voice.on} onChange={voice.setOn} label="Speak out loud" describedBy={noteId} className="text-base" />
          <p id={noteId} className="pl-14 text-sm text-muted-foreground">Off: the coach&apos;s words show as text only.</p>
        </div>
        {voice.notice && <p role="status" className="rounded-2xl bg-pair px-4 py-3 text-sm">{voice.notice}</p>}
        {(["natural", "device"] as const).map((group) => {
          const list = rows.filter((r) => r.group === group);
          if (!list.length) return null;
          return (
            <fieldset key={group} className="space-y-2">
              <legend className="mb-1 font-semibold">{group === "natural" ? "Natural voices" : "On this device"}</legend>
              <p className="text-sm text-muted-foreground">
                {group === "natural" ? "Sound human. Made by AssemblyAI from the coach's words only, never from your voice." : "Free and private, but sound robotic."}
              </p>
              <ul className="space-y-1.5">
                {list.map((r) => {
                  const chosen = voice.choice === r.id || (group === "device" && voice.choice === "device" && r === list[0]);
                  return (
                    <li key={r.id} className={cn("flex items-center gap-2 rounded-2xl pr-1.5", chosen ? "bg-accent" : "hover:bg-accent/50")}>
                      <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                        <input type="radio" name="qa-voice" className="sr-only" checked={chosen} onChange={() => voice.choose(r.id)} />
                        <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-full border", chosen ? "border-transparent bg-teal text-teal-foreground dark:bg-teal-mark dark:text-background" : "border-foreground/30")}>
                          {chosen && <Check className="size-3.5" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium">{r.name}</span>
                          <span className="block text-sm text-muted-foreground">{r.note}</span>
                        </span>
                      </label>
                      <Button variant="ghost" size="sm" className="h-10" aria-label={`${playing === r.id ? "Stop" : "Hear"} ${r.name}`} onClick={() => hear(r.id)}>
                        {playing === r.id ? <Square /> : <Play />} {playing === r.id ? "Stop" : "Hear"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          );
        })}
        <Button className="h-12 px-6 text-base" onClick={() => close(false)}>Done</Button>
      </DialogContent>
    </Dialog>
  );
}
