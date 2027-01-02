// /support: how Learn2Speech stays free, and how to help pay for it. A Server Component, no scripts or trackers.
// Donations: the button only appears once NEXT_PUBLIC_DONATE_URL is set (in Vercel), after an adult or a fiscal
// sponsor has opened the donation account. Sponsors: add real ones to SPONSORS; they are plain links, never ad
// scripts, so the "no ads or tracking" promise in /privacy stays true.
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { DONATE_URL } from "@/lib/donate";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Support us" };

const SPONSORS: { name: string; url: string }[] = [];
const EMAIL = "learn2speechteam@gmail.com";
// Computers get a Gmail draft in a new tab: a mailto: link opens whatever the device has set for email, which can be
// a slow tab with no draft in it. Phones keep mailto:, so their own mail app opens.
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}&su=Sponsoring%20Learn2Speech`;
const MAILTO = `mailto:${EMAIL}?subject=Sponsoring%20Learn2Speech`;
const CTA = "mt-8 h-12 px-6";

const BOX = "rounded-[1.75rem] bg-accent p-7 sm:p-9";
const BODY = "mt-3 max-w-[60ch] space-y-4 text-lg leading-relaxed text-muted-foreground";

export default function SupportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-20">
        <div>
          <h1 className="text-4xl leading-[1.02] font-bold sm:text-6xl">Support Learn2Speech</h1>
          <p className="mt-4 text-lg text-muted-foreground sm:text-xl">It&apos;s free for speakers. Help us keep it that way.</p>
          <a href={GMAIL} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "lg", className: cn(CTA, "pointer-coarse:hidden") }))}>
            Email us about sponsoring<span className="sr-only"> (opens Gmail in a new tab)</span>
          </a>
          <a href={MAILTO} className={cn(buttonVariants({ size: "lg", className: cn(CTA, "pointer-fine:hidden") }))}>
            Email us about sponsoring
          </a>
          {/* plain text, not a link: for anyone without Gmail, one click selects the whole address */}
          <p className="mt-3 text-muted-foreground">
            <span className="pointer-coarse:hidden">Opens Gmail. Using other email? Write to </span><span className="pointer-fine:hidden">Or write to </span><span className="block font-medium wrap-break-word text-foreground select-all">{EMAIL}</span>
          </p>
        </div>
        <section aria-labelledby="costs" className="bubble from-coach on-teal bg-teal p-7 sm:p-12">
          <h2 id="costs" className="text-2xl font-semibold">What it costs</h2>
          <p aria-hidden="true" className="mt-6 text-[clamp(6rem,14vw,10rem)] leading-[0.8] font-extrabold tracking-[-0.05em]">$0</p>
          <p className="mt-8 text-lg leading-relaxed">You pay nothing. We do: every analysis uses a paid service to turn your speech into text and another to write your coaching. It&apos;s a few cents or less each time, and it adds up as more people practice.</p>
        </section>
      </div>

      <div className="mt-12 grid gap-4 sm:mt-16 lg:grid-cols-2">
        <section aria-labelledby="sponsor" className={cn(BOX, "lg:row-span-2")}>
          <h2 id="sponsor" className="text-2xl leading-tight font-semibold">Sponsor us</h2>
          <div className={BODY}>
            <p>For schools, parent groups, speech and debate boosters, civic clubs and local businesses. Learn2Speech is built by students and won 3rd place in the 2026 Congressional App Challenge.</p>
            <p>Sponsors get their name and a link on this page. We don&apos;t run ad networks, and sponsors never get anyone&apos;s recordings or personal information.</p>
          </div>
        </section>

        <section aria-labelledby="donate" className={BOX}>
          <h2 id="donate" className="text-2xl leading-tight font-semibold">Donate</h2>
          <div className={BODY}>
            {DONATE_URL ? (
              <>
                <p>Any amount pays for more practice runs. If you&apos;re under 18, ask a parent first.</p>
                <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 bg-background px-6 text-foreground" })}>
                  Donate<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </>
            ) : (
              <p>Donations aren&apos;t open yet. For now, the best help is telling a teacher, coach or club about us.</p>
            )}
          </div>
        </section>

        <section aria-labelledby="sponsors" className={BOX}>
          <h2 id="sponsors" className="text-2xl leading-tight font-semibold">Our sponsors</h2>
          <div className={BODY}>
            {SPONSORS.length > 0 ? (
              <ul className="space-y-2">
                {SPONSORS.map((s) => (
                  <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">{s.name}</a></li>
                ))}
              </ul>
            ) : (
              <p>No sponsors yet. The first one goes here.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
