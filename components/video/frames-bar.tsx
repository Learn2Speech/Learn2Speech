"use client";
// Video practice: the one-line "Still frames for feedback" row above the main button, so the choice from the
// first-video popup can always be changed on the page. Same shape as the topic and script rows.
import {Button} from "@/components/ui/button";
import {cn} from "@/lib/utils";

export default function FramesBar({on, onChange, locked, className}: {on: boolean; onChange: (on: boolean) => void; locked?: boolean; className?: string}) {
    return (
        <div className={cn("flex w-full items-center justify-between gap-4", className)}>
            <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-muted-foreground">Still frames for Claude</p>
                <p className="text-lg leading-snug">{on ? "Up to 4, not saved" : "Off: numbers only"}</p>
            </div>
            {!locked && (
                <Button type="button" variant="outline" aria-pressed={on} onClick={() => onChange(!on)} className="h-10 shrink-0 border-foreground/30!">
                    {on ? "Turn off" : "Turn on"}
                </Button>
            )}
        </div>
    );
}
