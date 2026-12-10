"use client";
// An on/off switch in the same style as the live filler counter's: orange track when on (it can be pressed),
// a knob that slides across, at least 44px tall. Used by the camera switch and the player's switches.
import {cn} from "@/lib/utils";

export default function VideoSwitch({label, checked, onChange, disabled, hint, id}: {
    label: string;
    checked: boolean;
    onChange: (on: boolean) => void;
    disabled?: boolean;
    hint?: string; // one short line under it
    id: string;
}) {
    return (
        <div>
            <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
                aria-describedby={hint ? `${id}-hint` : undefined}
                className="group flex min-h-11 cursor-pointer items-center gap-3 rounded-md text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
                <span aria-hidden="true"
                    className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150",
                        checked ? "border-transparent bg-primary" : "border-foreground/30 bg-secondary")}>
                    <span className={cn("absolute left-0.5 size-5 rounded-full bg-background shadow-sm transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                        checked ? "translate-x-5" : "translate-x-0")} />
                </span>
                <span>{label}</span>
                <span aria-hidden="true" className="text-muted-foreground">{checked ? "On" : "Off"}</span>
            </button>
            {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted-foreground">{hint}</p>}
        </div>
    );
}
