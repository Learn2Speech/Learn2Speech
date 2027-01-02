// /tips: the hub for the speaking tips, one card per subject. The pages themselves come from lib/tips/tips.ts.
import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "@/components/contact/contact-form";
import { ChevronRight } from "lucide-react";
import PageHeader from "@/components/page-header";
import { TIP_GROUPS } from "@/components/nav-links";
import { TIPS } from "@/lib/tips/tips";

export const metadata: Metadata = {
  title: "Speaking tips",
  description: "Public speaking tips for class presentations, debate, Model UN, job interviews and impromptu speeches, plus pace, pauses and filler words.",
  alternates: { canonical: "/tips" },
};

// the filler words page came first and keeps its own address, so it has no entry in TIPS
const UM = "How to stop saying um: pause silently instead, and practice where ums slip in.";

export default function TipsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 sm:py-20">
      <PageHeader title="Speaking tips" description="Pick what you're working on." />
      {TIP_GROUPS.map((group) => (
        <section key={group.name} className="mt-14 first-of-type:mt-0">
          <h2 className="mb-2 text-2xl font-semibold">{group.name}</h2>
          <ul className="grid gap-x-12 md:grid-cols-2">
            {group.pages.map(({ title, href }) => {
              const tip = TIPS.find((t) => href === `/tips/${t.slug}`);
              return (
                <li key={href} className="border-b">
                  <Link href={href} data-sound="select" className="group flex h-full items-center gap-4 rounded-2xl py-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <span className="min-w-0 flex-1">
                    <h3 className="text-xl font-semibold underline-offset-4 group-hover:underline">{tip?.name ?? title}</h3>
                    <p className="mt-1 text-muted-foreground">{tip?.answer ?? UM}</p>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section id="suggest" aria-labelledby="suggest-title" className="mt-16 max-w-3xl scroll-mt-24 rounded-[1.75rem] bg-accent p-6 sm:p-9">
        <h2 id="suggest-title" className="text-2xl font-semibold">Suggest a tip</h2>
        <p className="mt-2 mb-6 text-muted-foreground">Know something that works? Send it in. We read each one and may reword it, and we don&apos;t put your name on it.</p>
        <ContactForm tip />
      </section>
    </main>
  );
}
