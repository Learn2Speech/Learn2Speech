// /tips/<subject>: one speaking tips page, written in lib/tips/tips.ts.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReadingPage from "@/components/reading-page";
import { buttonVariants } from "@/components/ui/button";
import { findTip, TIPS } from "@/lib/tips/tips";

// short, prebuilt pages: nothing to stream in, so no instant-navigation shell (silences the dev console error)
export const instant = false;

export function generateStaticParams() {
  return TIPS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/tips/[slug]">): Promise<Metadata> {
  const tip = findTip((await params).slug);
  if (!tip) return {};
  return { title: tip.title, description: tip.description, alternates: { canonical: `/tips/${tip.slug}` } };
}

export default async function TipPage({ params }: PageProps<"/tips/[slug]">) {
  const tip = findTip((await params).slug);
  if (!tip) notFound();
  const action = tip.action ?? { href: "/record", label: "Record a speech" };
  return (
    <ReadingPage title={tip.title} updated={tip.answer} sections={tip.sections} tipPage={`/tips/${tip.slug}`}>
      <Link href={action.href} prefetch={false} className={buttonVariants({ size: "lg", className: "h-12 px-6 text-base" })}>{action.label}</Link>
      <span className="mt-4 block">
        It needs a free account. Or read <Link href="/tips" className="font-medium text-foreground underline underline-offset-4">more speaking tips</Link>.
      </span>
    </ReadingPage>
  );
}
