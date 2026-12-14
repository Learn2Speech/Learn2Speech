"use client"; // needs state, the login check and the clipboard
// The /contact form. Logged in: the message goes to app/api/contact, which filters junk, saves it and emails the
// team, then a thank-you replaces the form. Logged out: a "Log in to send" link instead (keeps bots out and
// tells us who to reply to). The email address with a Copy button is there for everyone.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Copy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-card";
import { createClient } from "@/lib/supabase";
import { FEEDBACK_KINDS, MAX_MESSAGE_LENGTH, quickFeedbackProblem, type FeedbackKind } from "@/lib/contact/quick-check";

const EMAIL = "learn2speechteam@gmail.com";
const HINTS: Record<FeedbackKind, string> = {
  Feedback: "What do you like? What would make it better?",
  "Report a problem": "What page, what you tried, and what happened instead.",
  Question: "Ask us anything about Learn2Speech.",
  Sponsoring: "Tell us about your school, club or business.",
};

export default function ContactForm() {
  const [kind, setKind] = useState<FeedbackKind>("Feedback");
  const [message, setMessage] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null); // null while checking
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const thanksRef = useRef<HTMLDivElement>(null);

  // the form (and the Send button that had focus) is gone: move keyboard focus to the thank-you
  useEffect(() => { if (sent) thanksRef.current?.focus(); }, [sent]);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const problem = quickFeedbackProblem(message);
    if (problem) return setError(problem);
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Couldn't send it. Please try again, or email us.");
      setSent(true);
      setMessage("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send it. Please try again, or email us.");
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied("copied");
    } catch {
      setCopied("failed"); // clipboard blocked: the address is on screen to select by hand
    }
    setTimeout(() => setCopied("idle"), 2500);
  }

  return (
    <div className="grid gap-8">
      {sent ? (
        // role="status": screen readers announce the thank-you. rise-in: it slides up as the form goes (off with reduced motion)
        <div ref={thanksRef} tabIndex={-1} role="status" className="rise-in rounded-lg border border-green-600/30 bg-green-600/10 p-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50" style={{ animationDelay: "0ms" }}>
          <CircleCheck aria-hidden="true" className="pop-in size-10 text-green-700 dark:text-green-400" />
          <p className="mt-4 text-2xl font-semibold">Thanks for the feedback!</p>
          <p className="mt-2 text-lg text-muted-foreground">It&apos;s been sent to our team. If it needs an answer, we&apos;ll reply to the email on your account.</p>
          <Button variant="outline" onClick={() => setSent(false)} className="mt-5 h-11 border-foreground/30! px-5">Send another</Button>
        </div>
      ) : (
        <form onSubmit={send} className="grid gap-6">
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">What is it about?</legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg border bg-secondary p-1 sm:flex sm:w-fit">
              {FEEDBACK_KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
                  className={`min-h-11 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${kind === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  {k}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-2">
            <Label htmlFor="contact-message">Your message</Label>
            <textarea id="contact-message" required maxLength={MAX_MESSAGE_LENGTH} rows={6} value={message}
              onChange={(e) => { setMessage(e.target.value); setError(""); }} placeholder={HINTS[kind]}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
          </div>

          {error && <AuthMessage kind="error">{error}</AuthMessage>}

          {signedIn === false ? (
            <div className="grid gap-2">
              <Link href="/login?from=contact" className={buttonVariants({ size: "lg", className: "h-12 w-fit px-6" })}>Log in to send</Link>
              <p className="text-sm text-muted-foreground">Sending from this page needs an account, so we know who to reply to. Or email us below.</p>
            </div>
          ) : (
            <Button type="submit" size="lg" disabled={sending || signedIn === null} className="h-12 w-fit px-6">
              {sending ? "Sending..." : "Send"}
            </Button>
          )}
        </form>
      )}

      <div className="border-t pt-5">
        <p className="text-muted-foreground">Rather use email? Write to us:</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <a href={`mailto:${EMAIL}`} className="text-lg font-medium break-all underline underline-offset-4">{EMAIL}</a>
          <Button type="button" variant="outline" onClick={copy}>
            {copied === "copied" ? <Check /> : <Copy />}
            <span aria-live="polite">{copied === "copied" ? "Copied" : copied === "failed" ? "Couldn't copy" : "Copy address"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
