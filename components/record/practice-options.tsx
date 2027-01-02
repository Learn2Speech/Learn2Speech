"use client";
// Everything about a practice run that isn't needed before pressing Record, behind one "Options" button: the script,
// the live filler counter, the microphone test, the Space shortcut, thinking time on Impromptu, and how many runs are left.
// Record, Impromptu and Upload pass in their own rows. What's switched on is said beside the button, so nothing is on in secret.
import {useRef, useState} from "react";
import {SlidersHorizontal} from "lucide-react";
import Drawer from "@/components/ui/drawer";
import {Button} from "@/components/ui/button";
import {RunsBar} from "@/components/usage/runs-left";
import type {UsageLeft} from "@/lib/limits";

// where keyboard focus goes back to when a popup that was opened from in here closes
export const toOptionsButton = () => document.querySelector<HTMLElement>("[data-options-button]") ?? true;

export default function PracticeOptions({on, usage, disabled, children}: {
    on?: React.ReactNode; // what's switched on, in a few words: "Script on"
    usage: UsageLeft | null | undefined;
    disabled?: boolean;
    // rows that open a popup of their own wrap it in leaveTo: this closes first, so there's only ever one popup
    children: (leaveTo: (next: () => void) => () => void) => React.ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const next = useRef<(() => void) | null>(null);
    const leaveTo = (go: () => void) => () => { next.current = go; setOpen(false); };
    return (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <Drawer open={open} onOpenChange={setOpen} title="Options"
                onClosed={() => { const go = next.current; next.current = null; go?.(); }}
                trigger={<Button type="button" variant="ghost" disabled={disabled} data-options-button className="h-11 px-4 text-base"><SlidersHorizontal /> Options</Button>}>
                {children(leaveTo)}
                {usage && !usage.blocked && <RunsBar usage={usage} />}
            </Drawer>
            {on && <div className="text-sm text-muted-foreground">{on}</div>}
        </div>
    );
}
