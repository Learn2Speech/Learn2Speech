"use client"; // a popup form that saves with the browser's login
// Progress page: the "Reminders" row under "Your goals", with a form to turn practice reminder emails on or
// off, pick the day, and add an upcoming speech date. Off until the person ticks the box (opt-in); saved in
// user_metadata.reminders with the browser's time zone and when they agreed (lib/reminders/reminders.ts).
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Pencil } from "lucide-react";
import { AuthMessage } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { createClient } from "@/lib/supabase";
import { addDays, dayKey } from "@/lib/streak/streak";
import { DAY_NAMES, QUIET_DAYS, SPEECH_DAYS_AHEAD, describeReminders, validDateKey, type Reminders } from "@/lib/reminders/reminders";

export default function RemindersRow({ reminders, today, email }: {
  reminders: Reminders;
  today: string;       // in their saved time zone (or UTC): hides a speech date that has passed
  email: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(reminders.email);
  const [day, setDay] = useState(reminders.day);
  const [speech, setSpeech] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [localToday, setLocalToday] = useState(today);
  const router = useRouter();

  function openForm() {
    const now = dayKey(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
    setLocalToday(now);
    setOn(reminders.email);
    setDay(reminders.day);
    setSpeech(reminders.speechDate && reminders.speechDate >= now ? reminders.speechDate : "");
    setErrorMessage("");
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (speech && (!validDateKey(speech) || speech < localToday || speech > addDays(localToday, SPEECH_DAYS_AHEAD))) {
      return setErrorMessage(`Pick a speech date between today and ${SPEECH_DAYS_AHEAD} days from now, or leave it empty.`);
    }
    setSaving(true);
    setErrorMessage("");
    const value: Reminders = {
      email: on,
      day,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      speechDate: speech || null,
      // the record of the opt-in: kept while emails stay on, cleared when they're turned off
      consentedAt: on ? (reminders.email && reminders.consentedAt ? reminders.consentedAt : new Date().toISOString()) : null,
    };
    const { error } = await createClient().auth.updateUser({ data: { reminders: value } });
    setSaving(false);
    if (error) return setErrorMessage("Couldn't save your reminders. Please try again.");
    setOpen(false);
    router.refresh();
  }

  return (
    <section aria-labelledby="reminders-heading" className="-mt-12 mb-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b py-5">
      <div className="min-w-0 flex-1">
        <h2 id="reminders-heading" className="text-sm font-medium text-muted-foreground">Reminders</h2>
        <p className="text-lg leading-snug">{describeReminders(reminders, today)}</p>
      </div>
      <Button type="button" variant="outline" onClick={openForm} className="h-10 shrink-0 border-foreground/30!">
        {reminders.email ? <><Pencil /> Change reminders</> : <><Bell /> Set up reminders</>}
      </Button>

      <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
        <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Practice reminders</DialogTitle>
            <DialogDescription className="text-base">
              A short email when you haven&apos;t practiced for a while, or before a speech. Never more than one a week.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate className="space-y-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="font-medium">Email me practice reminders</span>
                <span className="block text-sm text-muted-foreground">
                  {email ? <>To {email}. </> : null}Every email has a one-click unsubscribe link.
                </span>
              </span>
            </label>
            {on && (
              <>
                <div>
                  <Label htmlFor="reminder-day" className="text-sm font-medium">Day</Label>
                  <select id="reminder-day" value={day} onChange={(e) => setDay(Number(e.target.value))}
                    className="mt-2 h-11 w-full rounded-md border border-input bg-transparent px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-56 dark:bg-input/30">
                    {DAY_NAMES.map((name, i) => <option key={name} value={i}>{name}</option>)}
                  </select>
                  <p className="mt-1.5 text-sm text-muted-foreground">Only sent if you haven&apos;t practiced in the {QUIET_DAYS} days before.</p>
                </div>
                <div>
                  <Label htmlFor="reminder-speech" className="text-sm font-medium">Next speech date (optional)</Label>
                  <div className="mt-2 flex items-center gap-2">
                    <Input id="reminder-speech" type="date" value={speech} min={localToday} max={addDays(localToday, SPEECH_DAYS_AHEAD)}
                      onChange={(e) => setSpeech(e.target.value)} className="h-11 w-full text-base sm:w-56" />
                    {speech && <Button type="button" variant="ghost" onClick={() => setSpeech("")} className="h-11 px-3">Clear</Button>}
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">We&apos;ll email you 2 days before, instead of that week&apos;s reminder.</p>
                </div>
              </>
            )}
            {errorMessage && <AuthMessage kind="error">{errorMessage}</AuthMessage>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving} className="h-12 border-foreground/30! px-6 text-base">Cancel</Button>
              <Button type="submit" disabled={saving} className="h-12 px-6 text-base">{saving ? "Saving..." : "Save"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
