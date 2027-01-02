"use client";
// Script mode: the popup where the speaker pastes (or edits) the script they plan to say.
// Styled like the topic popup (components/topic/topic-dialog.tsx), a bit wider for the text box.
import {useState} from "react";
import {Button} from "@/components/ui/button";
import {toOptionsButton} from "@/components/record/practice-options";
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from "@/components/ui/dialog";
import CharacterCount from "@/components/ui/character-count";
import {Label} from "@/components/ui/label";
import {cleanScript, countWords} from "@/lib/script/compare-script";
import {MAX_SCRIPT_LENGTH} from "@/lib/script/types";

export default function ScriptDialog({open, initial, onSave, onDismiss, description}: {
    open: boolean;
    description?: string; // replaces the usual line about comparing it with what you said
    initial: string;
    onSave: (script: string | null) => void; // null = no script
    onDismiss: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) onDismiss(); }}>
            <DialogContent showCloseButton={false}
                finalFocus={toOptionsButton}
                className="gap-6 rounded-[1.75rem] p-6 sm:p-8 sm:max-w-2xl">
                {/* its own component, so the text starts fresh each time the popup opens */}
                <ScriptForm initial={initial} onSave={onSave} onCancel={onDismiss} description={description} />
            </DialogContent>
        </Dialog>
    );
}

function ScriptForm({initial, onSave, onCancel, description}: {initial: string; onSave: (script: string | null) => void; onCancel: () => void; description?: string}) {
    const [draft, setDraft] = useState(initial);
    const words = countWords(draft);
    const enough = words >= 5 && draft.length <= MAX_SCRIPT_LENGTH;
    return (
        <form onSubmit={(e) => { e.preventDefault(); if (enough) onSave(cleanScript(draft)); }} className="grid gap-6">
            <DialogHeader>
                <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Your script</DialogTitle>
                <DialogDescription className="text-base">
                    {description ?? "Paste what you plan to say. After you speak, we'll show what you skipped, what you added and which parts you rushed."}
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
                <Label htmlFor="speech-script" className="text-sm font-medium">Script</Label>
                <textarea id="speech-script" value={draft} onChange={(e) => setDraft(e.target.value)} dir="auto"
                    rows={12} aria-describedby="speech-script-count"
                    placeholder="Good morning everyone. Today I want to talk about..."
                    className="max-h-[50vh] min-h-48 w-full resize-y rounded-lg border-2 border-input bg-card px-4 py-3 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
                <CharacterCount id="speech-script-count" length={draft.length} max={MAX_SCRIPT_LENGTH} before={`${words} ${words === 1 ? "word" : "words"} · `} />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={onCancel} className="h-12 px-6 text-base">Cancel</Button>
                <Button type="submit" disabled={!enough} className="h-12 px-6 text-base">Save script</Button>
            </div>
        </form>
    );
}
