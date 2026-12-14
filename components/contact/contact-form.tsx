"use client"; // needs state, the clipboard and opening the email app
// The /contact form: pick what it's about, write a message, and it opens the person's own email app with the
// subject and message filled in. Nothing is sent or saved by us, so there's no new data to store or protect.
// shortcut: mailto needs an email app and caps out around 2,000 characters (hence maxLength 1500); if people
// can't use it, upgrade to a form that saves to a Supabase table (needs a migration and spam protection).
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const EMAIL = "learn2speechteam@gmail.com";
const KINDS = [
  { label: "Feedback", hint: "What do you like? What would make it better?" },
  { label: "Report a problem", hint: "What page, what you tried, and what happened instead." },
  { label: "Question", hint: "Ask us anything about Learn2Speech." },
  { label: "Sponsoring", hint: "Tell us about your school, club or business." },
];

export default function ContactForm() {
  const [kind, setKind] = useState(KINDS[0]);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");

  function send(event: React.FormEvent) {
    event.preventDefault();
    const subject = encodeURIComponent(`Learn2Speech: ${kind.label}`);
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${encodeURIComponent(message.trim())}`;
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
    <form onSubmit={send} className="grid gap-6">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">What is it about?</legend>
        <div className="grid grid-cols-2 gap-1 rounded-lg border bg-secondary p-1 sm:flex sm:w-fit">
          {KINDS.map((k) => (
            <button key={k.label} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
              className={`min-h-11 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${kind === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="contact-message">Your message</Label>
        <textarea id="contact-message" required maxLength={1500} rows={6} value={message}
          onChange={(e) => setMessage(e.target.value)} placeholder={kind.hint}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
        <p className="text-sm text-muted-foreground">This opens your email app with the message filled in. Press send there.</p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" className="h-12 px-6">Open in your email app</Button>
      </div>

      <div className="border-t pt-5">
        <p className="text-muted-foreground">No email app on this device? Write to us from any email:</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <a href={`mailto:${EMAIL}`} className="text-lg font-medium break-all underline underline-offset-4">{EMAIL}</a>
          <Button type="button" variant="outline" onClick={copy}>
            {copied === "copied" ? <Check /> : <Copy />}
            <span aria-live="polite">{copied === "copied" ? "Copied" : copied === "failed" ? "Couldn't copy" : "Copy address"}</span>
          </Button>
        </div>
      </div>
    </form>
  );
}
