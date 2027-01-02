"use client"; // needs state, the login check and the clipboard
// The /contact form, and with `tip` the "Suggest a tip" form on /tips. Logged in: the message goes to app/api/contact, which filters junk, saves it and emails the
// team, then a thank-you replaces the form. Logged out: a "Log in to send" link instead (keeps bots out and
// tells us who to reply to). The email address with a Copy button is there for everyone.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Copy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import IconSwap from "@/components/ui/icon-swap";
import { Label } from "@/components/ui/label";
import Segments from "@/components/ui/segments";
import { playSound } from "@/components/ui-sounds";
import { AuthMessage } from "@/components/auth/auth-card";
import CharacterCount from "@/components/ui/character-count";
import { OFFLINE } from "@/lib/form-checks";
import { createClient } from "@/lib/supabase";
import { FEEDBACK_KINDS, MAX_MESSAGE_LENGTH, quickFeedbackProblem, TIP_PREFIX, type FeedbackKind } from "@/lib/contact/quick-check";

const EMAIL = "learn2speechteam@gmail.com";
const HINTS: Record<FeedbackKind, string> = {
  Feedback: "What do you like? What would make it better?",
  "Report a problem": "What page, what you tried, and what happened instead.",
  Question: "Ask us anything about Learn2Speech.",
  Sponsoring: "Tell us about your school, club or business.",
};

export default function ContactForm({ tip = false }: { tip?: boolean }) {
  const prefix = tip ? TIP_PREFIX : "";
  const maxLength = MAX_MESSAGE_LENGTH - prefix.length;
  const [kind, setKind] = useState<FeedbackKind>("Feedback");
  const [message, setMessage] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null); // null while checking
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const thanksRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const again = useRef(false); // "Send another" was pressed

  // the form (and the Send button that had focus) is gone: move keyboard focus to the thank-you
  // and the other way: "Send another" removes itself, so focus the message box (not on first load)
  useEffect(() => {
    if (sent) thanksRef.current?.focus();
    else if (again.current) messageRef.current?.focus();
  }, [sent]);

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
        body: JSON.stringify({ kind, message: prefix + message }),
      }).catch(() => { throw new Error(OFFLINE); });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Couldn't send it. Please try again, or email us.");
      setSent(true);
      playSound("success");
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
        <div ref={thanksRef} tabIndex={-1} role="status" className="rise-in rounded-[1.25rem] bg-background p-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50" style={{ animationDelay: "0ms" }}>
          <CircleCheck aria-hidden="true" className="pop-in size-10 text-green-800 dark:text-green-400" />
          <p className="mt-4 text-2xl font-semibold">{tip ? "Thanks for the tip!" : "Thanks for the feedback!"}</p>
          <p className="mt-2 text-lg text-muted-foreground">{tip ? "Our team will read it before adding anything to these pages." : "It's been sent to our team. If it needs an answer, we'll reply to the email on your account."}</p>
          <Button onClick={() => { again.current = true; setSent(false); }} className="mt-5 h-12 px-6 text-base">Send another</Button>
        </div>
      ) : (
        <form onSubmit={send} className="grid gap-6">
          {!tip && (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">What is it about?</legend>
              <Segments options={FEEDBACK_KINDS.map((k) => [k, k] as const)} value={kind} onChange={setKind}
                className="grid grid-cols-2 gap-1 rounded-[1.6rem] bg-card p-1 sm:flex sm:w-fit" itemClassName="min-h-11" />
            </fieldset>
          )}

          {!(tip && signedIn === false) && (
            <div className="grid gap-2">
              <Label htmlFor="contact-message">{tip ? "Your tip" : "Your message"}</Label>
              <textarea id="contact-message" ref={messageRef} required rows={6} dir="auto" aria-describedby="contact-count" value={message}
                onChange={(e) => { setMessage(e.target.value); setError(""); }} placeholder={tip ? "What helps you when you speak, and for what kind of speech?" : HINTS[kind]}
                className="w-full rounded-2xl border-2 border-input bg-card px-4 py-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
              <CharacterCount id="contact-count" length={message.trim().length} max={maxLength} />
            </div>
          )}

          {/* paper behind the red: on the tint around this form it's too faint to read in dark mode */}
          {error && <div className="rounded-2xl bg-background"><AuthMessage kind="error">{error}</AuthMessage></div>}
          {/* the tip form hides the address block below, so an "email us" error has to bring the address */}
          {tip && error.includes("email us") && <p className="text-sm text-muted-foreground">Our email: <a href={`mailto:${EMAIL}`} className="font-medium break-all text-foreground underline underline-offset-4">{EMAIL}</a></p>}

          {signedIn === false ? (
            <div className="grid gap-2">
              <Link href={`/login?from=${tip ? "tips" : "contact"}`} className={buttonVariants({ size: "lg", className: "h-12 w-fit px-6" })}>Log in to send</Link>
              <p className="text-sm text-muted-foreground">Sending from this page needs an account, so we know who sent it.{!tip && " Or email us below."}</p>
            </div>
          ) : (
            <Button type="submit" size="lg" disabled={sending || signedIn === null || message.trim().length > maxLength} className="h-12 w-fit px-6">
              {sending ? "Sending..." : tip ? "Send tip" : "Send"}
            </Button>
          )}
        </form>
      )}

      {!tip && (
        <div className="pt-2">
          <p className="text-muted-foreground">Rather use email? Write to us:</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <a href={`mailto:${EMAIL}`} className="text-lg font-medium break-all underline underline-offset-4">{EMAIL}</a>
            <Button type="button" variant="outline" onClick={copy}>
              <IconSwap swapped={copied === "copied"} from={Copy} to={Check} />
              <span aria-live="polite">{copied === "copied" ? "Copied" : copied === "failed" ? "Couldn't copy" : "Copy address"}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
