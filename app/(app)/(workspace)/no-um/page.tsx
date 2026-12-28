// /no-um: talk as long as you can; the run ends at your first filler word. Open to everyone (no login), free:
// the browser's speech recognition does the listening (components/game). Rules: lib/game/no-um.ts.
import type { Metadata } from "next";
import NoUmGame from "@/components/game/no-um-game";
import PageHeader from "@/components/page-header";

export const metadata: Metadata = { title: "No-um game" };

export default function NoUmPage() {
  return (
    <main className="w-full py-8 sm:py-10">
      <PageHeader title="No-um game" description="Talk for as long as you can. Your first filler word ends the run." />
      <NoUmGame />
    </main>
  );
}
