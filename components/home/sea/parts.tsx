"use client"; // remembers which part is showing
// A stop with more than one thing to try. Walking, one shows at a time and the pills switch between them; in "Read all at
// once" (and without JavaScript) every part is on the page, one under the other. sea.css does the hiding.
import { useState } from "react";
import Segments from "@/components/ui/segments";

export default function Parts({ label, names, intro, children }: { label: string; names: string[]; intro: React.ReactNode; children: React.ReactNode[] }) {
  const [shown, setShown] = useState(names[0]);
  return (
    <div className="sea-split">
      <div>
        {intro}
        <p id={`parts-${label}`} className="sr-only">{label}</p>
        <Segments options={names.map((n) => [n, n] as const)} value={shown} onChange={setShown} labelledBy={`parts-${label}`}
          className="sea-walk-only mt-5 w-fit rounded-full bg-accent p-1" itemClassName="min-h-10 px-4 max-sm:px-3" />
      </div>
      <div className="sea-parts">
        {children.map((child, i) => <div key={names[i]} className="sea-part" data-on={names[i] === shown}>{child}</div>)}
      </div>
    </div>
  );
}
