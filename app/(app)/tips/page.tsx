// /tips: the hub for the speaking tips, one card per subject. The pages themselves come from lib/tips/tips.ts.
import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import { TIPS } from "@/lib/tips/tips";

export const metadata: Metadata = {
  title: "Speaking tips",
  description: "Public speaking tips for class presentations, debate, Model UN, job interviews and impromptu speeches, plus pace, pauses and filler words.",
  alternates: { canonical: "/tips" },
};

// the filler words page came first and keeps its own address
const CARDS = [
  ...TIPS.map(({ slug, name, answer }) => ({ href: `/tips/${slug}`, name, answer })),
  { href: "/how-to-stop-saying-um", name: "Filler words", answer: "How to stop saying um: pause silently instead, and practice where ums slip in." },
];

export default function TipsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 sm:py-20">
      <PageHeader title="Speaking tips" description="Pick what you're working on." />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((card) => (
          <li key={card.href}>
            <Link href={card.href} data-sound="select" className="block h-full rounded-[1.75rem] bg-accent p-6 transition-colors outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50">
              <h2 className="text-xl font-semibold">{card.name}</h2>
              <p className="mt-2 text-muted-foreground">{card.answer}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
