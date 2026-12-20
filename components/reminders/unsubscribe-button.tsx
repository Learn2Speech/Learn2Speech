"use client"; // the button posts to the unsubscribe API
import { useState } from "react";
import Link from "next/link";
import { AuthMessage } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";

export default function UnsubscribeButton({ u, t }: { u: string; t: string }) {
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState("");
  async function stop() {
    setState("working");
    setError("");
    try {
      const res = await fetch(`/api/reminders/unsubscribe?u=${encodeURIComponent(u)}&t=${encodeURIComponent(t)}`, { method: "POST" });
      if (res.ok) return setState("done");
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't unsubscribe right now. Please try again later.");
    } catch {
      setError("Couldn't reach Learn2Speech. Check your connection and try again.");
    }
    setState("idle");
  }
  if (state === "done") {
    return (
      <div className="mt-8 max-w-[60ch] space-y-4" role="status">
        <p className="text-2xl font-semibold">You won&apos;t get practice reminders any more.</p>
        <p className="text-lg text-muted-foreground">
          Changed your mind? Turn them back on from your <Link href="/progress#reminders-heading" className="font-medium text-foreground underline underline-offset-4">Progress page</Link>.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-8 max-w-[60ch] space-y-4">
      <Button size="lg" onClick={stop} disabled={state === "working" || !u || !t} className="h-12 px-6">
        {state === "working" ? "Working..." : "Stop reminder emails"}
      </Button>
      {(!u || !t) && <p className="text-muted-foreground">This link is missing a part. Turn reminders off on your Progress page instead.</p>}
      {error && <AuthMessage kind="error">{error}</AuthMessage>}
    </div>
  );
}
