"use client";
// Live filler counter: the on/off switch shown before recording. What it does is behind the "?"; once on, one
// short line says we keep nothing. Where the audio goes (the device or the browser's speech service) is in the Privacy Policy.
// Starts on for Impromptu and off for free practice (see use-live-fillers.ts); the switch changes it.
import HelpTip from "@/components/help/help-tip";
import type {LiveFillers} from "@/components/live-fillers/use-live-fillers";
import SwitchToggle from "@/components/ui/switch-toggle";


export default function LiveFillerToggle({live, locked}: {live: LiveFillers; locked: boolean}) {
    if (live.support === null) return null; // still checking
    if (live.support === "none") {
        return <p className="text-sm text-muted-foreground">The live filler counter isn&apos;t available in this browser. Try Chrome or Edge.</p>;
    }
    return (
        <div className="max-w-[60ch]">
            <div className="flex items-center gap-1">
            <SwitchToggle on={live.enabled} onChange={live.toggle} disabled={locked || live.preparing} describedBy={live.enabled ? "live-filler-where" : undefined}
                className="text-left text-base"
                label={live.preparing ? "Getting the live filler counter ready..." : "Live filler counter"} />
            <HelpTip topic="live" />
            </div>
            {live.enabled && <p id="live-filler-where" className="text-sm text-muted-foreground">We never save what it hears.</p>}
        </div>
    );
}
