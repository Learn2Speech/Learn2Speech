"use client";
// Script mode: the one-line "Script" row on Record (free practice) and Upload, under the topic row.
// No script: an "Add a script" button. With one: its word count, Edit / Remove, and a
// "Show my script" fold-out the speaker can read from while recording.
import HelpTip from "@/components/help/help-tip";
import {Pencil, Plus, X} from "lucide-react";
import {Button} from "@/components/ui/button";
import {countWords} from "@/lib/script/compare-script";
import {cn} from "@/lib/utils";

export default function ScriptBar({script, onEdit, onRemove, locked, fromMemory, className}: {
    script: string | null;
    onEdit: () => void;
    onRemove: () => void;
    locked?: boolean;
    fromMemory?: boolean; // the final take from Memorize mode: no fold-out, the take is from memory
    className?: string;
}) {
    return (
        <div className={cn("w-full", className)}>
            <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-0.5"><p className={cn("font-medium", script && "text-sm text-muted-foreground")}>Script</p><HelpTip topic="script" /></div>
                    {script && <p className="text-lg leading-snug"><span className="font-semibold tabular-nums">{countWords(script)}</span> words{fromMemory && " · from memory"}</p>}
                </div>
                {!locked && (
                    <div className="flex shrink-0 gap-1">
                        {script ? (
                            <>
                                <Button type="button" variant="outline" onClick={onEdit} className="h-10"><Pencil /> Edit</Button>
                                <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label="Remove script" title="Remove script" className="size-10"><X /></Button>
                            </>
                        ) : (
                            <Button type="button" variant="outline" onClick={onEdit} aria-label="Add a script" className="h-10"><Plus /> Add</Button>
                        )}
                    </div>
                )}
            </div>
            {script && !fromMemory && (
                // readable while recording; collapsed by default so the clock stays in view
                <details className="mt-3 w-full rounded-2xl bg-accent px-4 py-3">
                    <summary className="cursor-pointer font-medium">Show my script</summary>
                    <div className="mt-3 max-h-72 overflow-y-auto pr-2 text-lg leading-relaxed whitespace-pre-line">{script}</div>
                </details>
            )}
        </div>
    );
}
