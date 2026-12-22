// /support: how Learn2Speech stays free, and how to help pay for it. A Server Component, no scripts or trackers.
// Donations: the button only appears once NEXT_PUBLIC_DONATE_URL is set (in Vercel), after an adult or a fiscal
// sponsor has opened the donation account. Sponsors: add real ones to SPONSORS; they are plain links, never ad
// scripts, so the "no ads or tracking" promise in /privacy stays true.
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Support us" };

const SPONSORS: { name: string; url: string }[] = [];
const EMAIL = "learn2speechteam@gmail.com";
const DONATE_URL = process.env.NEXT_PUBLIC_DONATE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_DONATE_URL : null;

const BODY = "mt-3 space-y-4 leading-relaxed text-muted-foreground";

export default function SupportPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-20">
        <div>
          <h1 className="text-4xl leading-[1.02] font-bold sm:text-6xl">Support Learn2Speech</h1>
          <p className="mt-4 text-lg text-muted-foreground sm:text-xl">It&apos;s free for speakers. Help us keep it that way.</p>
          <a href={`mailto:${EMAIL}?subject=Sponsoring%20Learn2Speech`} className={buttonVariants({ size: "lg", className: "mt-8 h-12 px-6" })}>
            Email us about sponsoring
          </a>
        </div>
        <section aria-labelledby="costs" className="bubble from-coach on-teal bg-teal p-7 sm:p-12">
          <h2 id="costs" className="text-2xl font-semibold">What it costs</h2>
          <p aria-hidden="true" className="mt-6 text-[clamp(6rem,14vw,10rem)] leading-[0.8] font-extrabold tracking-[-0.05em]">$0</p>
          <p className="mt-8 text-lg leading-relaxed">You pay nothing. We do: every analysis uses a paid service to turn your speech into text and another to write your coaching. It&apos;s a few cents or less each time, and it adds up as more people practice.</p>
        </section>
      </div>

      <div className="mt-16 grid gap-12 sm:mt-20 lg:gap-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,4fr)_minmax(0,4fr)]">
        <section aria-labelledby="sponsor">
          <h2 id="sponsor" className="text-2xl leading-tight font-semibold">Sponsor us</h2>
          <div className={BODY}>
            <p>For schools, parent groups, speech and debate boosters, civic clubs and local businesses. Learn2Speech is built by students and won 3rd place in the 2026 Congressional App Challenge.</p>
            <p>Sponsors get their name and a link on this page. We don&apos;t run ad networks, and sponsors never get anyone&apos;s recordings or personal information.</p>
          </div>
        </section>

        <section aria-labelledby="donate">
          <h2 id="donate" className="text-2xl leading-tight font-semibold">Donate</h2>
          <div className={BODY}>
            {DONATE_URL ? (
              <>
                <p>Any amount pays for more practice runs. If you&apos;re under 18, ask a parent first.</p>
                <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 px-6 text-foreground" })}>
                  Donate<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </>
            ) : (
              <p>Donations aren&apos;t open yet. For now, the best help is telling a teacher, coach or club about us.</p>
            )}
          </div>
        </section>

        <section aria-labelledby="sponsors">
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
