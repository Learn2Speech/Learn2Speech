"use client"; // reads and changes a setting
// "Want Q&A with your results?", asked on Record, Impromptu and Upload before the speech, and what the results page does
// with the answer. One account setting (qa_offer), so it's asked once and remembered. Nobody has to answer:
// until they do, results offer Q&A as before.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { setSetting, subscribeSettings, readSetting, useSetting } from "@/components/settings/use-setting";
import { Button } from "@/components/ui/button";
import Segments from "@/components/ui/segments";

const ANSWERS = [["on", "Yes"], ["off", "No"]] as const;

export default function QaAsk() {
  const answer = useSetting("qa_offer");
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
      <p id="qa-ask" className="font-medium">Want Q&amp;A with your results?</p>
      <Segments options={ANSWERS} value={(answer ?? "") as "on" | "off"} onChange={(next) => setSetting("qa_offer", next)}
        labelledBy="qa-ask" className="flex gap-1 rounded-full bg-accent p-1" itemClassName="min-h-9 min-w-14" />
    </div>
  );
}

// The results page's Q&A box. After a "No" it's one line that can turn it back on. `keep` = this recording already has
// rounds or flagged questions, which are never hidden.
export function QaIfWanted({ keep, children }: { keep: boolean; children: React.ReactNode }) {
  // null on the server and until the browser has been read, so the box never shows and then vanishes
  const answer = useSyncExternalStore(subscribeSettings, () => readSetting("qa_offer") ?? "unasked", () => null);
  const box = useRef<HTMLDivElement>(null);
  const turnedOn = useRef(false);
  // "Turn it on" removes itself: move keyboard focus to the box that replaced it
  useEffect(() => {
    if (turnedOn.current && answer === "on") box.current?.focus();
    turnedOn.current = false;
  }, [answer]);
  if (keep) return children;
  if (answer === null) return null;
  if (answer === "off") {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground print:hidden">
        Q&amp;A is off.
        <Button variant="ghost" className="h-11 text-foreground" onClick={() => { turnedOn.current = true; setSetting("qa_offer", "on"); }}>Turn it on</Button>
      </p>
    );
  }
  return <div ref={box} tabIndex={-1} className="rounded-[1.75rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{children}</div>;
}
