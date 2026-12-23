"use client";
// Removes one flagged question (results page). Free; the list reloads from the server afterwards.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function RemoveFlagButton({ flagId, question }: { flagId: string; question: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function remove() {
    setBusy(true);
    setFailed(false);
    const response = await fetch("/api/qa/flags", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ flagId, on: false }) }).catch(() => null);
    setBusy(false);
    if (response?.ok) router.refresh(); else setFailed(true);
  }
  return (
    <>
      <Button variant="ghost" size="icon" className="max-sm:size-11" disabled={busy} onClick={remove} aria-label={`Remove the flag from: ${question}`}>
        <X />
      </Button>
      {failed && <span role="alert" className="text-sm text-destructive">Couldn&apos;t remove it. Try again.</span>}
    </>
  );
}
