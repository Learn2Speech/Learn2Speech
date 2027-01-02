// /unsubscribe?u=&t=: the link at the bottom of every reminder email. One button turns the emails off (a
// button rather than on page load, so email link scanners can't unsubscribe people by opening the link).
// Works logged out: the link's signature is checked by app/api/reminders/unsubscribe.
import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/page-header";
import UnsubscribeButton from "@/components/reminders/unsubscribe-button";

export const metadata: Metadata = { title: "Unsubscribe" };

async function Form({ searchParams }: { searchParams: Promise<{ u?: string; t?: string }> }) {
  const { u = "", t = "" } = await searchParams;
  return <UnsubscribeButton u={String(u)} t={String(t)} />;
}

export default function UnsubscribePage({ searchParams }: { searchParams: Promise<{ u?: string; t?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-[44rem] px-6 py-12 sm:py-20">
      <PageHeader title="Practice reminder emails" description="Stop getting practice reminders from Learn2Speech." />
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
