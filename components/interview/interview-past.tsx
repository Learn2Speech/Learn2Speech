"use client";
// Under the interview setup: your last finished rounds (Review opens the summary) and "Delete my interview
// practice", which removes every interview round, answer and flag of yours (app/api/interview). Interview rounds
// aren't tied to a recording, so this is the way to delete them without deleting the account.
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import LocalDate from "@/components/local-date";
import { INTERVIEW_LEVELS, INTERVIEW_TYPES } from "@/lib/interview/bank";
import type { PastInterview } from "@/lib/interview/load";

export default function InterviewPast({ past, hasAny }: { past: PastInterview[]; hasAny: boolean }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function remove() {
    setDeleting(true);
    setError("");
    const response = await fetch("/api/interview", { method: "DELETE" }).catch(() => null);
    setDeleting(false);
    if (!response?.ok) { setError("Couldn't delete your interview practice. Please try again."); return; }
    setOpen(false);
    router.replace("/interview");
    router.refresh();
  }

  if (!hasAny) return null;
  return (
    <section className="mt-4 space-y-4 border-t border-foreground pt-6" aria-labelledby="past-interviews">
      <h2 id="past-interviews" className="text-xl font-semibold">Your past rounds</h2>
      {past.length > 0 ? (
        <ul className="divide-y divide-border">
          {past.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
              <span>
                <span className="font-medium">{INTERVIEW_TYPES[r.type].label}</span>
                <span className="block text-sm text-muted-foreground">
                  {INTERVIEW_LEVELS[r.difficulty].label} · {r.asked} questions · <LocalDate iso={r.createdAt} />
                </span>
              </span>
              <Link href={`/interview?round=${r.id}`} className="font-medium underline underline-offset-2">
                Review<span className="sr-only"> the {INTERVIEW_TYPES[r.type].label} round</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">None finished yet.</p>}
      <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setOpen(true)}>
        <Trash2 /> Delete my interview practice
      </Button>
      <Dialog open={open} onOpenChange={(value) => { if (!deleting) setOpen(value); }}>
        <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Delete your interview practice?</DialogTitle>
            <DialogDescription className="text-base">
              This permanently deletes every interview round, the text of your answers, the coach&apos;s feedback and your flagged
              interview questions. Your speeches aren&apos;t touched. You can&apos;t undo it.
            </DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-12 px-6 text-base" onClick={() => setOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" className="h-12 px-6 text-base" onClick={remove} disabled={deleting}>
              {deleting ? "Deleting..." : "Yes, delete it"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
