"use client";
// What the speech is, in two pills: its topic (opens the topic popup) and what kind of speech it is. The kind sets the pace
// target and what the coach looks for (lib/topic/speech-types.ts). Left on "Any kind", the coach works it out from the
// topic, or uses the usual range when there is none. Used on Record and Upload; locked while recording.
import {MessageSquareText, Pencil, Plus, X} from "lucide-react";
import HelpTip from "@/components/help/help-tip";
import {Button} from "@/components/ui/button";
import PillSelect from "@/components/ui/pill-select";
import {DEFAULT_PACE, isSpeechType, SPEECH_TYPES, type SpeechType} from "@/lib/topic/speech-types";

export default function SpeechSetup({topic, onChange, onRemove, speechType, onSpeechType, locked}: {
    topic: string | null;
    onChange: () => void;
    onRemove: () => void;
    speechType: SpeechType | null; // null = let the coach work it out
    onSpeechType: (type: SpeechType | null) => void;
    locked?: boolean;
}) {
    const pace = speechType ? SPEECH_TYPES[speechType].pace : topic ? null : DEFAULT_PACE;
    // while recording: what it is, in plain words, with nothing to press
    if (locked) {
        if (!topic && !speechType) return null;
        return (
            <p className="max-w-[40ch] text-lg font-semibold break-words">
                {topic ?? SPEECH_TYPES[speechType!].label}
                {topic && speechType && <span className="block text-sm font-normal text-muted-foreground">{SPEECH_TYPES[speechType].label}</span>}
            </p>
        );
    }
    return (
        <div role="group" aria-label="Your speech" className="flex w-full flex-col items-center gap-2">
            <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-2">
                <div className="flex max-w-full min-w-0 items-center rounded-full bg-accent">
                    <Button type="button" variant="outline" onClick={onChange} data-topic-button
                        aria-label={topic ? `Topic: ${topic}. Change it` : "Add a topic"} className="h-11 min-w-0 shrink gap-2 px-4 text-base">
                        {topic ? <MessageSquareText className="text-brand" /> : <Plus />}
                        <span className="truncate">{topic ?? "Add a topic"}</span>
                        {topic && <Pencil className="size-3.5! text-muted-foreground" />}
                    </Button>
                    {topic && (
                        <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label="Remove the topic" title="Remove the topic" className="size-11"><X /></Button>
                    )}
                </div>
                <div className="flex max-w-full min-w-0 items-center gap-1">
                    <PillSelect aria-label="Kind of speech" value={speechType ?? ""} className="min-w-0"
                        onChange={(e) => onSpeechType(isSpeechType(e.target.value) ? e.target.value : null)}>
                        <option value="">Any kind of speech</option>
                        {Object.entries(SPEECH_TYPES).map(([id, {label}]) => <option key={id} value={id}>{label}</option>)}
                    </PillSelect>
                    <HelpTip topic="topic" />
                </div>
            </div>
            <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
                {pace ? `Pace target: ${pace.low} to ${pace.high} words a minute` : "The coach sets your pace target from your topic"}
            </p>
        </div>
    );
}
