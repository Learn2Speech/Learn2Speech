"use client";
// Live filler counter: the on/off switch, inside Options on Record and Impromptu. What it does is behind the "?". Once it's on,
// LiveFillerOn says so on the page itself, with the line that we keep nothing. Where the audio goes (the device or the browser's speech service) is in the Privacy Policy.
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
        <div>
            <div className="flex items-center gap-1">
                <SwitchToggle on={live.enabled} onChange={live.toggle} disabled={locked || live.preparing} describedBy="live-filler-about"
                    className="text-left text-base"
                    label={live.preparing ? "Getting the live filler counter ready..." : "Live filler counter"} />
                <HelpTip topic="live" />
            </div>
            <p id="live-filler-about" className="text-sm text-muted-foreground">Counts your ums while you speak. We never save what it hears.</p>
        </div>
    );
}

// On the page, not in Options: something is listening, so it's always said
export function LiveFillerOn({live}: {live: LiveFillers}) {
    if (!live.enabled) return null;
    return <p className="text-sm text-muted-foreground">Live filler counter on. We never save what it hears.</p>;
}
