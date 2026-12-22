"use client"; // a popup form that saves with the browser's login
// Progress page: the "Your goals" row (what's set, or "None yet") with a button that opens the goals form.
// Saved in the account's user_metadata.goals (see lib/goals/goals.ts for why, and how the server re-checks it).
// Every box is optional: an empty box means no goal for that number.
import HelpTip from "@/components/help/help-tip";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { AuthMessage } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { createClient } from "@/lib/supabase";
import { describeGoals, hasGoals, LIMITS, parseGoalsInput, type Goals, type GoalsInput } from "@/lib/goals/goals";

const toInput = (g: Goals): GoalsInput => ({
  paceLow: g.pace ? String(g.pace.low) : "", paceHigh: g.pace ? String(g.pace.high) : "",
  maxFillers: g.maxFillers === null ? "" : String(g.maxFillers), maxPauses: g.maxPauses === null ? "" : String(g.maxPauses),
});

export default function GoalsRow({ goals }: { goals: Goals }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<GoalsInput>(() => toInput(goals));
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();
  const set = hasGoals(goals);

  function openForm() {
    setForm(toInput(goals)); // start from what's saved, not from an abandoned edit
    setErrorMessage("");
    setOpen(true);
  }

  async function save(value: Goals | null) {
    setSaving(true);
    setErrorMessage("");
    const { error } = await createClient().auth.updateUser({ data: { goals: value } });
    setSaving(false);
    if (error) return setErrorMessage("Couldn't save your goals. Please try again.");
    setOpen(false);
    router.refresh(); // the page reads the goals again
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseGoalsInput(form);
    if ("error" in parsed) return setErrorMessage(parsed.error);
    save(hasGoals(parsed.goals) ? parsed.goals : null);
  }

  const field = (key: keyof GoalsInput) => ({
    value: form[key], inputMode: "decimal" as const, autoComplete: "off",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
    className: "h-11 text-base tabular-nums",
  });

  return (
    <section aria-labelledby="goals-heading" className="flex flex-col items-start justify-between gap-5 rounded-[1.75rem] bg-accent p-6">
      <div>
        <div className="mb-2 flex items-center gap-1"><h2 id="goals-heading" className="text-xl font-semibold">Your goals</h2><HelpTip topic="goals" /></div>
        <p className="text-pretty text-muted-foreground">
          {set ? describeGoals(goals) : "None yet. Set your own targets and every result will say whether you hit them."}
        </p>
      </div>
      <Button type="button" variant="outline" onClick={openForm} className="h-11 bg-background px-4">
        {set ? <><Pencil /> Edit goals</> : <><Plus /> Set goals</>}
      </Button>

      <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
        <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Your goals</DialogTitle>
            <DialogDescription className="text-base">
              Every result will say whether that take hit them, old recordings too. Leave a box empty for no goal.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate className="space-y-5">
            <fieldset>
              <legend className="text-sm font-medium">Pace, in words a minute</legend>
              <div className="mt-2 flex items-center gap-3">
                <Label htmlFor="goal-pace-low" className="sr-only">Slowest pace</Label>
                <Input id="goal-pace-low" placeholder="130" {...field("paceLow")} />
                <span aria-hidden="true" className="text-muted-foreground">to</span>
                <Label htmlFor="goal-pace-high" className="sr-only">Fastest pace</Label>
                <Input id="goal-pace-high" placeholder="150" {...field("paceHigh")} />
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Most speeches sit at 120 to 160. A speech with a typed topic keeps its own target.
              </p>
            </fieldset>
            <div>
              <Label htmlFor="goal-fillers" className="text-sm font-medium">Most filler words a minute</Label>
              <Input id="goal-fillers" placeholder="2" {...field("maxFillers")} className="mt-2 h-11 w-28 text-base tabular-nums" />
              <p className="mt-1.5 text-sm text-muted-foreground">Results call 2 or fewer &ldquo;Few fillers&rdquo;. 0 to {LIMITS.fillers.max}.</p>
            </div>
            <div>
              <Label htmlFor="goal-pauses" className="text-sm font-medium">Most long pauses a minute</Label>
              <Input id="goal-pauses" placeholder="4" {...field("maxPauses")} className="mt-2 h-11 w-28 text-base tabular-nums" />
              <p className="mt-1.5 text-sm text-muted-foreground">Results call 4 or fewer &ldquo;Steady flow&rdquo;. 0 to {LIMITS.pauses.max}.</p>
            </div>
            {errorMessage && <AuthMessage kind="error">{errorMessage}</AuthMessage>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {set && (
                <Button type="button" variant="ghost" onClick={() => save(null)} disabled={saving} className="h-12 px-4 text-base sm:mr-auto">
                  Clear goals
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving} className="h-12 px-6 text-base sm:ml-auto">Cancel</Button>
              <Button type="submit" disabled={saving} className="h-12 px-6 text-base">{saving ? "Saving..." : "Save goals"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
