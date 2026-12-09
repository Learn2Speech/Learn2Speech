"use client";
// What the Upload and Record pages show while a video is prepared on the device: the latest frame with the
// body outline drawn on it (so the wait shows the feature working), a big teal percentage, the step, an
// honest progress bar (frames read / total), and Stop. Screen readers hear each new step, not every frame.
import {useEffect, useRef} from "react";
import {Button} from "@/components/ui/button";
import {drawPose} from "@/lib/video/draw-pose";
import type {PrepProgress} from "@/lib/video/prepare-video";

const STEP: Record<PrepProgress["stage"], string> = {
    shrink: "Shrinking your video",
    audio: "Pulling out the sound",
    body: "Reading body language",
    frames: "Picking still frames",
};

export default function VideoPrepScreen({progress, fileName, onStop}: {progress: PrepProgress; fileName: string; onStop: () => void}) {
    const videoRef = useRef<HTMLCanvasElement>(null);
    const poseRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const preview = progress.preview;
        const frame = videoRef.current, overlay = poseRef.current;
        if (!preview || !frame || !overlay) return;
        const {width, height} = preview.canvas;
        for (const c of [frame, overlay]) { if (c.width !== width * 2) { c.width = width * 2; c.height = height * 2; } }
        frame.getContext("2d")?.drawImage(preview.canvas, 0, 0, frame.width, frame.height);
        const ctx = overlay.getContext("2d");
        if (ctx) drawPose(ctx, preview.pose);
    }, [progress]);

    const hasPreview = progress.stage === "body" || progress.stage === "frames";
    return (
        <div className="grid gap-6">
            <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-lg bg-(--video-ground)" aria-hidden="true">
                <canvas ref={videoRef} className={`block h-auto w-full ${hasPreview ? "" : "aspect-video"}`} />
                <canvas ref={poseRef} className="absolute inset-0 h-full w-full" />
            </div>
            {/* only the step is announced, not every frame count */}
            <p role="status" className="sr-only">{STEP[progress.stage]}</p>
            <div>
                <p aria-hidden="true" className="text-[clamp(4rem,12vw,7rem)] leading-[0.8] font-black tracking-[-0.04em] text-(--brand) tabular-nums">
                    {progress.percent}%
                </p>
                <p aria-hidden="true" className="mt-3 text-xl font-semibold">{STEP[progress.stage]}</p>
                <p className="mt-1 text-muted-foreground">
                    {progress.stage === "body" && progress.framesTotal
                        ? `Frame ${progress.framesDone?.toLocaleString()} of ${progress.framesTotal.toLocaleString()} · on your device`
                        : "On your device. Nothing is uploaded yet."}
                </p>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                <div className="h-full rounded-full bg-(--brand) transition-[width] duration-300" style={{width: `${progress.percent}%`}} />
            </div>
            <p className="flex items-baseline justify-between gap-4 border-t border-foreground pt-3 text-sm">
                <span className="min-w-0 truncate font-medium">{fileName}</span>
                <span className="text-muted-foreground">Then: upload, transcript, feedback</span>
            </p>
            <Button type="button" variant="outline" onClick={onStop} className="h-12 w-fit border-foreground/30! px-6 text-base">Stop</Button>
        </div>
    );
}
