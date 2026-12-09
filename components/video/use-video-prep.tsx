"use client";
// Video practice, the browser side: the one-time consent popup, the "still frames" setting, and preparing a
// video on the device (lib/video/prepare-video.ts) with live progress for the analysis screen.
//
// Saved in the browser (listed in the Privacy Policy under Cookies and browser storage):
//   l2s-video-consent  "1" once the speaker agreed to the video terms in the popup
//   l2s-video-frames   "on" or "off": send up to 4 small still frames to Claude (on unless they turn it off)
import {useCallback, useRef, useState, useSyncExternalStore} from "react";
import {Button} from "@/components/ui/button";
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from "@/components/ui/dialog";
import {DIALOG_CLASS} from "@/components/topic/topic-dialog";
import {prepareVideo, VideoPrepError, type PreparedVideo, type PrepProgress} from "@/lib/video/prepare-video";
import {VIDEO_KEEP_DAYS} from "@/lib/video/limits";

const CONSENT_KEY = "l2s-video-consent";
const FRAMES_KEY = "l2s-video-frames";
export const STOPPED = "Stopped.";

function read(key: string) {
    try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { /* private mode: it just asks again next time */ }
    window.dispatchEvent(new StorageEvent("storage", {key}));
}
const subscribe = (onChange: () => void) => {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
};

export function isVideoFile(file: File | null) {
    return !!file && file.type.startsWith("video/");
}

export function useVideoPrep() {
    const framesOn = useSyncExternalStore(subscribe, () => read(FRAMES_KEY) !== "off", () => true);
    const setFramesOn = useCallback((on: boolean) => write(FRAMES_KEY, on ? "on" : "off"), []);
    const [progress, setProgress] = useState<PrepProgress | null>(null);
    const [asking, setAsking] = useState(false);
    const [numbersOnly, setNumbersOnly] = useState(false);
    const answer = useRef<((ok: boolean) => void) | null>(null);
    const abort = useRef<AbortController | null>(null);

    // resolves true once the speaker has agreed (asks only the first time on this device)
    function askConsent(): Promise<boolean> {
        if (read(CONSENT_KEY) === "1") return Promise.resolve(true);
        setNumbersOnly(!framesOn);
        setAsking(true);
        return new Promise((resolve) => { answer.current = resolve; });
    }
    function close(ok: boolean) {
        if (ok) {
            write(CONSENT_KEY, "1");
            setFramesOn(!numbersOnly);
        }
        setAsking(false);
        answer.current?.(ok);
        answer.current = null;
    }

    // null when the speaker cancelled the popup; throws a VideoPrepError (with a message to show) on problems
    async function prepare(file: File): Promise<PreparedVideo | null> {
        if (!(await askConsent())) return null;
        const controller = new AbortController();
        abort.current = controller;
        setProgress({stage: "shrink", percent: 0});
        try {
            return await prepareVideo(file, {sendFrames: read(FRAMES_KEY) !== "off", onProgress: setProgress, signal: controller.signal});
        } catch (err) {
            if (controller.signal.aborted) throw new VideoPrepError(STOPPED);
            throw err;
        } finally {
            setProgress(null);
            abort.current = null;
        }
    }

    const dialog = (
        <Dialog open={asking} onOpenChange={(open) => { if (!open) close(false); }}>
            <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
                <DialogHeader>
                    <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Before your first video</DialogTitle>
                    <DialogDescription className="text-base">Here&apos;s what happens to it.</DialogDescription>
                </DialogHeader>
                <ul className="list-disc space-y-1.5 pl-5 text-base leading-snug text-muted-foreground marker:text-brand">
                    <li>Your video is stored privately. Only you can watch it.</li>
                    <li>Your body is tracked on this device. The video itself never goes to an AI.</li>
                    <li>Up to 4 small still frames go to Claude to write better feedback. They aren&apos;t saved.</li>
                    <li>It&apos;s deleted after {VIDEO_KEEP_DAYS} days (we warn you first), or whenever you delete it.</li>
                </ul>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-medium">
                    <input type="checkbox" checked={numbersOnly} onChange={(e) => setNumbersOnly(e.target.checked)} className="size-5 accent-(--orange)" />
                    Numbers only, no still frames
                </label>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={() => close(false)} className="h-12 border-foreground/30! px-6 text-base">Cancel</Button>
                    <Button type="button" onClick={() => close(true)} className="h-12 px-6 text-base">I agree, continue</Button>
                </div>
            </DialogContent>
        </Dialog>
    );

    return {prepare, progress, cancel: () => abort.current?.abort(), framesOn, setFramesOn, dialog};
}

export type VideoPrep = ReturnType<typeof useVideoPrep>;
