"use client";
// Script mode. ScriptBar: the "Script" row inside Options on Record and Upload: "Add", or the word count with Edit and Remove.
// ScriptReader: "Show my script", a fold on the Record page itself, so it can be opened and read while recording.
import HelpTip from "@/components/help/help-tip";
import {Pencil, Plus, X} from "lucide-react";
import {Button} from "@/components/ui/button";
import Fold from "@/components/ui/fold";
import {countWords} from "@/lib/script/compare-script";

export default function ScriptBar({script, onEdit, onRemove, fromMemory}: {
    script: string | null;
    onEdit: () => void;
    onRemove: () => void;
    fromMemory?: boolean; // the final take from Memorize mode: the take is from memory
}) {
    return (
        <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-0.5"><p className="font-medium">Script</p><HelpTip topic="script" /></div>
                <p className="text-sm text-muted-foreground tabular-nums">
                    {script ? <>{countWords(script)} words{fromMemory && ", from memory"}</> : "Compare what you planned with what you say"}
                </p>
            </div>
            <div className="flex shrink-0 gap-1">
                <Button type="button" variant="outline" onClick={onEdit} aria-label={script ? "Edit script" : "Add a script"} className="h-11 px-4">{script ? <><Pencil /> Edit</> : <><Plus /> Add</>}</Button>
                {script && <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label="Remove script" title="Remove script" className="size-11"><X /></Button>}
            </div>
        </div>
    );
}

// closed by default so the clock stays in view
export function ScriptReader({script}: {script: string}) {
    return (
        <Fold title="Show my script" note={`${countWords(script)} words`} className="w-full max-w-2xl rounded-[1.25rem] bg-accent px-5 py-1.5 text-left">
            <div tabIndex={0} role="region" aria-label="Your script" className="mb-2 max-h-72 overflow-y-auto rounded-2xl pr-2 text-lg leading-relaxed whitespace-pre-line outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{script}</div>
        </Fold>
    );
}
