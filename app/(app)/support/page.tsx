// /support: how Learn2Speech stays free, and how to help pay for it. A Server Component, no scripts or trackers.
// Donations: the button only appears once NEXT_PUBLIC_DONATE_URL is set (in Vercel), after an adult or a fiscal
// sponsor has opened the donation account. Sponsors: add real ones to SPONSORS; they are plain links, never ad
// scripts, so the "no ads or tracking" promise in /privacy stays true.
import type { Metadata } from "next";
import PageHeader from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Support us" };

const SPONSORS: { name: string; url: string }[] = [];
const EMAIL = "learn2speechteam@gmail.com";
const DONATE_URL = process.env.NEXT_PUBLIC_DONATE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_DONATE_URL : null;

const SECTION = "grid gap-3 border-t border-foreground pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16";
const BODY = "max-w-[65ch] space-y-4 text-lg leading-relaxed text-muted-foreground";

export default function SupportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <PageHeader title="Support Learn2Speech" description="It's free for speakers. Help us keep it that way." />
          <a href={`mailto:${EMAIL}?subject=Sponsoring%20Learn2Speech`} className={buttonVariants({ size: "lg", className: "h-12 px-6" })}>
            Email us about sponsoring
          </a>
        </div>
        <p aria-hidden="true" className="text-[clamp(6rem,18vw,12rem)] leading-[0.8] font-black tracking-[-0.04em] text-(--brand)">$0</p>
      </div>

      <div className="mt-20 space-y-14">
        <section aria-labelledby="costs" className={SECTION}>
          <h2 id="costs" className="text-2xl leading-tight font-semibold">What it costs</h2>
          <div className={BODY}>
            <p>You pay nothing. We do: every analysis uses a paid service to turn your speech into text and another to write your coaching. It&apos;s a few cents or less each time, and it adds up as more people practice.</p>
          </div>
        </section>

        <section aria-labelledby="sponsor" className={SECTION}>
          <h2 id="sponsor" className="text-2xl leading-tight font-semibold">Sponsor us</h2>
          <div className={BODY}>
            <p>For schools, parent groups, speech and debate boosters, civic clubs and local businesses. Learn2Speech is built by students and won 3rd place in the 2026 Congressional App Challenge.</p>
            <p>Sponsors get their name and a link on this page. We don&apos;t run ad networks, and sponsors never get anyone&apos;s recordings or personal information.</p>
          </div>
        </section>

        <section aria-labelledby="donate" className={SECTION}>
          <h2 id="donate" className="text-2xl leading-tight font-semibold">Donate</h2>
          <div className={BODY}>
            {DONATE_URL ? (
              <>
                <p>Any amount pays for more practice runs. If you&apos;re under 18, ask a parent first.</p>
                <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 border-foreground/30! px-6 text-foreground" })}>
                  Donate<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </>
            ) : (
              <p>Donations aren&apos;t open yet. For now, the best help is telling a teacher, coach or club about us.</p>
            )}
          </div>
        </section>

        <section aria-labelledby="sponsors" className={SECTION}>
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
