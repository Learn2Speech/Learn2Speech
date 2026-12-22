"use client"; // checks the login and remembers "seen" in the browser
// The first-run welcome: a popup on the home page the first time a new account arrives (lib/onboarding
// decides who). Three steps (record, get feedback, redo), then "Record your first run" (the short path:
// recording in the browser, no file needed), "See a sample result" (the tutorial's made-up example) or Skip.
// Shown once: any way of closing it (a button, Esc, clicking outside) counts as seen. The dialog keeps focus
// inside itself while open and has no movement with reduced motion (DIALOG_CLASS).
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { createClient } from "@/lib/supabase";
import { shouldWelcome, WELCOME_KEY } from "@/lib/onboarding/onboarding";

const STEPS = [
  { title: "Record a practice run", text: "Talk for a minute or two, about anything. Even 30 seconds shows your habits." },
  { title: "Get feedback", text: "Your pace, filler words and pauses, plus a coach's tips, usually within a few minutes." },
  { title: "Redo it", text: "Record it again and see both takes side by side." },
];

export default function Welcome() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const key = `${WELCOME_KEY}:${user.id}`;
      try { if (localStorage.getItem(key)) return; } catch { /* storage blocked: fall back to the account flag */ }
      const seen = user.user_metadata?.welcome;
      // only ask about recordings when the rest says this could be a first run
      let hasRecordings = false;
      if (shouldWelcome({ createdAt: user.created_at, seen }, false)) {
        const { count, error } = await supabase.from("recordings").select("id", { count: "exact", head: true });
        if (error) return; // can't tell: don't show it rather than show it to someone who's past it
        hasRecordings = (count ?? 0) > 0;
      }
      if (cancelled) return;
      if (shouldWelcome({ createdAt: user.created_at, seen }, hasRecordings)) setUserId(user.id);
      else try { localStorage.setItem(key, "1"); } catch { /* fine */ }
    })();
    return () => { cancelled = true; };
  }, []);

  function close() {
    if (!userId) return;
    try { localStorage.setItem(`${WELCOME_KEY}:${userId}`, "1"); } catch { /* fine */ }
    // saved on the account too, so another device doesn't show it again; not waited for
    void createClient().auth.updateUser({ data: { welcome: new Date().toISOString() } });
    setUserId(null);
  }

  return <WelcomeDialog open={userId !== null} onClose={close} />;
}

// The popup itself (no login logic), so it can be shown on its own
export function WelcomeDialog({ open, onClose: close }: { open: boolean; onClose: () => void }) {
  const record = useRef<HTMLAnchorElement>(null);
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent showCloseButton={false} className={cn(DIALOG_CLASS, "sm:max-w-lg")}
        initialFocus={record}
        // it opened by itself, so there's no button to return to: focus goes to the page content
        finalFocus={() => document.getElementById("main") ?? true}>
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold tracking-[-0.03em]">Welcome to Learn2Speech</DialogTitle>
          <DialogDescription className="text-base">Here&apos;s how it works, in three steps.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-x-3">
              <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-semibold text-teal-foreground tabular-nums dark:bg-teal-mark dark:text-background">{i + 1}</span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">
          Not ready to record? The sample is a made-up example, so you can see what a result looks like first.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button type="button" variant="ghost" onClick={close} className="h-12 px-4 text-base sm:mr-auto">Skip</Button>
          <Link href="/demo" onClick={close} className={buttonVariants({ variant: "outline", className: "h-12 px-5 text-base" })}>
            See a sample
          </Link>
          <Link ref={record} href="/record" onClick={close} className={buttonVariants({ className: "h-12 px-5 text-base" })}>
            Record your first run
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
