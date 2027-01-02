"use client"; // a switch that follows your account
// History: an optional "Keep chart in view" switch that pins the progress chart under the top bar while the
// list scrolls. Off by default, and only on wide screens (lg+): on phones a pinned chart would cover most of
// the screen, so the switch isn't shown there. Remembered with your account.
import { useRef, useState } from "react";
import { setSetting, useSetting } from "@/components/settings/use-setting";
import Fold from "@/components/ui/fold";
import SwitchToggle from "@/components/ui/switch-toggle";
import { useBarHeight } from "@/components/use-bar-height";
import { cn } from "@/lib/utils";

// toolbar: shown on the left of the switch row (History puts "Start chart fresh" there)
export default function PinnableChart({ canPin, toolbar, children }: { canPin: boolean; toolbar?: React.ReactNode; children: React.ReactNode }) {
  const pinned = useSetting("pin_chart") === "on" && canPin;
  const [open, setOpen] = useState<boolean | null>(null); // null until opened or closed by hand: pinned starts open
  const box = useRef<HTMLDivElement>(null);
  useBarHeight(box, "--pin-h", pinned); // so Tab never leaves a focused row hidden behind the pinned chart
  return (
    <div ref={box} className={cn("mb-10 flex flex-col", pinned && "lg:sticky lg:top-16 lg:z-10 lg:bg-background lg:pb-4")}>
      <Fold title="Progress chart" open={open ?? pinned} onToggle={(e) => setOpen(e.currentTarget.open)} className="border-y py-1">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
          <div>{toolbar}</div>
          {canPin && <SwitchToggle on={pinned} onChange={(on) => setSetting("pin_chart", on ? "on" : "off")} label="Keep chart in view" className="max-lg:hidden" />}
        </div>
        {children}
      </Fold>
    </div>
  );
}
