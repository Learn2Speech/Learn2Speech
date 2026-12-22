// /warm-up: a short routine before speaking: breathe, warm up the voice, check the time, set up, go.
// Open to everyone (no login), nothing saved. Steps and timer: lib/warm-up/warm-up.ts.
import type { Metadata } from "next";
import PageHeader from "@/components/page-header";
import WarmUp from "@/components/warm-up/warm-up";

export const metadata: Metadata = { title: "Warm up" };

export default function WarmUpPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12 max-sm:py-10">
      <PageHeader title="Warm up" description="Five short steps before you speak, about three minutes. Nothing is saved." />
      <WarmUp />
    </main>
  );
}
