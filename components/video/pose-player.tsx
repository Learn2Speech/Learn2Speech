"use client";
// The interactive video on a video recording's results page. The body outline (head, torso, arms, legs,
// joints, dotted centre line) is drawn on a layer over the video, moving with the speaker. When a flag
// starts, the video pauses (if "Stop at each moment" is on) and that part turns red (or green for a good
// moment, something to keep doing); small live numbers (angles, lean, stance) sit beside each part. Clicking the part,
// a flag mark on the timeline, or a flag in the list opens its feedback.
//
// Keyboard: Space plays and pauses, N and P go to the next and previous moment. Enter on a flag opens it.
// Every flag is also a real button in the list, so nothing depends on clicking the drawing.
// Reduced motion: the red part doesn't blink; the player still pauses at flags.
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {ChevronLeft, ChevronRight, Download, Pause, Play} from "lucide-react";
import {Button} from "@/components/ui/button";
import VideoSwitch from "@/components/video/video-switch";
import {frameAt, type PoseTrack} from "@/lib/body/pose";
import {partsLabel, formatTime} from "@/lib/body/copy";
import type {BodyPart, NotedFlag} from "@/lib/body/types";
import {drawPose, partAt} from "@/lib/video/draw-pose";
import {cn} from "@/lib/utils";

// Reads the gzipped tracking file from its 10-minute link (DecompressionStream is built into browsers)
async function loadPose(url: string): Promise<PoseTrack> {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error("pose not found");
    const text = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).text();
    return JSON.parse(text) as PoseTrack;
}

export default function PosePlayer({src, poseSrc, downloadSrc, flags, durationMs}: {
    src: string;
    poseSrc: string;
    downloadSrc: string;
    flags: NotedFlag[];
    durationMs: number;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [pose, setPose] = useState<PoseTrack | null>(null);
    const [poseFailed, setPoseFailed] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [stopAtFlags, setStopAtFlags] = useState(true);
    const [showOutline, setShowOutline] = useState(true);
    const [showNumbers, setShowNumbers] = useState(true);
    const activeAt = useRef(0); // when the open flag was opened, for the short blink
    const lastTime = useRef(0);
    const stoppedAt = useRef<string | null>(null); // so a flag doesn't stop the video twice in a row
    const reducedMotion = useRef(false);

    const active = flags.find((f) => f.id === activeId) ?? null;
    const activeIndex = active ? flags.indexOf(active) : -1;

    useEffect(() => {
        reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let cancelled = false;
        loadPose(poseSrc).then((p) => { if (!cancelled) setPose(p); }).catch(() => { if (!cancelled) setPoseFailed(true); });
        return () => { cancelled = true; };
    }, [poseSrc]);

    // parts lit right now: red for things to fix, green for good moments (red wins), plus the open one
    const colorsAt = useCallback((ms: number) => {
        const red = new Set<BodyPart>(), green = new Set<BodyPart>();
        const now = flags.filter((f) => (ms >= f.startMs && ms <= f.endMs) || f === active);
        for (const f of now) if (f.tone !== "good") f.parts.forEach((p) => red.add(p));
        for (const f of now) if (f.tone === "good") f.parts.forEach((p) => { if (!red.has(p)) green.add(p); });
        return {red, green, any: new Set<BodyPart>([...red, ...green])};
    }, [flags, active]);

    const openFlag = useCallback((flag: NotedFlag, seek = true) => {
        const video = videoRef.current;
        if (video) {
            video.pause();
            if (seek) video.currentTime = flag.startMs / 1000;
        }
        stoppedAt.current = flag.id;
        activeAt.current = performance.now();
        setActiveId(flag.id);
    }, []);

    // the drawing loop: runs while the page is open, cheap when nothing changes
    useEffect(() => {
        let raf = 0;
        const loop = () => {
            raf = requestAnimationFrame(loop);
            const video = videoRef.current, canvas = canvasRef.current;
            if (!video || !canvas) return;
            const ms = video.currentTime * 1000;
            // a flag starting while playing: stop there
            if (!video.paused && stopAtFlags) {
                const hit = flags.find((f) => lastTime.current < f.startMs && ms >= f.startMs && stoppedAt.current !== f.id);
                if (hit) openFlag(hit, false);
            }
            lastTime.current = ms;
            const dpr = window.devicePixelRatio || 1;
            const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            if (!pose || !showOutline) { ctx.clearRect(0, 0, w, h); return; }
            const since = performance.now() - activeAt.current;
            const pulse = active && !reducedMotion.current && since < 1800 ? (Math.sin((since / 300) * Math.PI) + 1) / 2 : 0;
            const {red, green} = colorsAt(ms);
            drawPose(ctx, frameAt(pose, ms), red, pulse, {green, labels: showNumbers});
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [pose, showOutline, showNumbers, stopAtFlags, flags, colorsAt, openFlag, active]);

    function toggle() {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
            // keep playing from a flag: let it run past this flag's start
            if (active) stoppedAt.current = active.id;
            void video.play();
        } else {
            video.pause();
        }
    }

    function keepPlaying() {
        setActiveId(null);
        const video = videoRef.current;
        if (video) void video.play();
    }

    function step(dir: 1 | -1) {
        if (!flags.length) return;
        const now = (videoRef.current?.currentTime ?? 0) * 1000;
        const next = activeIndex >= 0
            ? flags[activeIndex + dir]
            : dir === 1 ? flags.find((f) => f.startMs > now + 100) : [...flags].reverse().find((f) => f.startMs < now - 100);
        if (next) openFlag(next);
    }

    function onCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current;
        const ms = (videoRef.current?.currentTime ?? 0) * 1000;
        const frame = pose && showOutline ? frameAt(pose, ms) : null;
        if (canvas && frame) {
            const rect = canvas.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
            const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
            const part = partAt(frame, canvas.width, canvas.height, x, y, colorsAt(ms).any);
            if (part) {
                const flag = (active?.parts.includes(part) ? active : null)
                    ?? flags.find((f) => f.parts.includes(part) && ms >= f.startMs && ms <= f.endMs);
                if (flag) { openFlag(flag, false); return; }
            }
        }
        toggle();
    }

    function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current;
        const ms = (videoRef.current?.currentTime ?? 0) * 1000;
        const frame = pose && showOutline ? frameAt(pose, ms) : null;
        if (!canvas || !frame) return;
        const rect = canvas.getBoundingClientRect();
        const part = partAt(frame, canvas.width, canvas.height, ((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height, colorsAt(ms).any);
        canvas.style.cursor = part ? "pointer" : "default";
    }

    function onKeyDown(e: React.KeyboardEvent) {
        const tag = (e.target as HTMLElement).tagName;
        if (e.key === " " && tag !== "BUTTON" && tag !== "INPUT") { e.preventDefault(); toggle(); }
        else if ((e.key === "n" || e.key === "N") && tag !== "INPUT") { e.preventDefault(); step(1); }
        else if ((e.key === "p" || e.key === "P") && tag !== "INPUT") { e.preventDefault(); step(-1); }
    }

    // the video's own shape (from the tracking file), so the outline lines up exactly
    const ratio = pose ? pose.w / pose.h : 16 / 9;
    const total = durationMs || 1;
    const sortedMarks = useMemo(() => flags.map((f, i) => ({f, i, left: Math.min(100, (f.startMs / total) * 100)})), [flags, total]);

    return (
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
            <div role="group" aria-label="Video with body outline. Space plays and pauses, N and P go to the next and previous moment." tabIndex={0}
                onKeyDown={onKeyDown} className="min-w-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <div className="relative mx-auto overflow-hidden rounded-lg bg-(--video-ground)"
                    style={{aspectRatio: String(ratio), width: `min(100%, calc(70vh * ${ratio}))`}}>
                    <video ref={videoRef} src={src} playsInline preload="metadata" className="absolute inset-0 h-full w-full"
                        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime * 1000)}
                        onSeeked={(e) => {
                            // after any jump, flags can stop the video again (a jump to a flag's start won't re-trigger it)
                            lastTime.current = e.currentTarget.currentTime * 1000;
                            stoppedAt.current = null;
                            setTime(lastTime.current);
                        }} />
                    {/* the drawing is extra: everything it shows is also in the list beside it */}
                    <canvas ref={canvasRef} aria-hidden="true" onClick={onCanvasClick} onPointerMove={onPointerMove} className="absolute inset-0 h-full w-full" />
                    {active && !playing && (
                        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/65 px-3 py-1 text-sm font-semibold text-white">
                            Paused {formatTime(active.startMs)}
                        </span>
                    )}
                    {poseFailed && (
                        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/65 px-3 py-1 text-sm text-white">Outline couldn&apos;t load</span>
                    )}
                </div>

                {/* controls: play, time, scrubber with a mark at each flag */}
                <div className="mt-4 flex items-center gap-3">
                    <Button type="button" size="icon" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="size-11 shrink-0">
                        {playing ? <Pause /> : <Play />}
                    </Button>
                    <div className="relative min-w-0 flex-1 pt-5">
                        {sortedMarks.map(({f, i, left}) => (
                            <button key={f.id} type="button" onClick={() => openFlag(f)}
                                aria-label={`${f.tone === "good" ? "Good moment" : "Flag"} ${i + 1} at ${formatTime(f.startMs)}: ${partsLabel(f.parts)}, ${f.title}`}
                                className="absolute top-0 flex size-6 -translate-x-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                style={{left: `${left}%`}}>
                                <span className={cn("size-3 rounded-full", f.tone === "good" ? "bg-(--good)" : "bg-destructive", f.id === activeId && "ring-2 ring-foreground ring-offset-1 ring-offset-background")} />
                            </button>
                        ))}
                        <input type="range" min={0} max={total} step={100} value={Math.min(time, total)} aria-label="Video position"
                            aria-valuetext={`${formatTime(time)} of ${formatTime(total)}`}
                            onChange={(e) => { const v = videoRef.current; if (v) { v.currentTime = Number(e.target.value) / 1000; setActiveId(null); } }}
                            className="h-6 w-full cursor-pointer accent-(--orange)" />
                    </div>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{formatTime(time)} / {formatTime(total)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1">
                    <VideoSwitch id="stop-at-flags" label="Stop at each moment" checked={stopAtFlags} onChange={setStopAtFlags} />
                    <VideoSwitch id="show-outline" label="Show outline" checked={showOutline} onChange={setShowOutline} />
                    <VideoSwitch id="show-numbers" label="Show angles" checked={showNumbers} onChange={setShowNumbers} disabled={!showOutline} />
                    <a href={downloadSrc} className="flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline">
                        <Download className="size-4" /> Download video
                    </a>
                </div>
            </div>

            <div className="min-w-0 space-y-6">
                {/* the open flag; aria-live so opening one is read out */}
                <div aria-live="polite">
                    {active ? (
                        <div className="rounded-lg border bg-card p-5">
                            <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
                                {active.tone === "good" ? "Good moment" : "To fix"} · {activeIndex + 1} of {flags.length} · {formatTime(active.startMs)}
                            </p>
                            <p className={cn("mt-2 text-2xl font-semibold", active.tone === "good" ? "text-(--good)" : "text-destructive")}>{partsLabel(active.parts)}</p>
                            <p className="mt-1 text-lg font-semibold">
                                {active.title}{active.repeats > 1 && <span className="font-normal text-muted-foreground"> · {active.repeats} times in all</span>}
                            </p>
                            <p className="mt-3 text-muted-foreground">{active.why}</p>
                            <p className="mt-4 font-semibold">{active.tone === "good" ? "Keep doing this" : "Try this"}</p>
                            <p className="text-muted-foreground">{active.fix}</p>
                            <Button type="button" onClick={keepPlaying} className="mt-5 h-12 w-full text-base">Keep playing</Button>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                                <Button type="button" variant="outline" onClick={() => step(-1)} disabled={activeIndex <= 0} className="h-11 border-foreground/30!">
                                    <ChevronLeft /> Previous
                                </Button>
                                <Button type="button" variant="outline" onClick={() => step(1)} disabled={activeIndex >= flags.length - 1} className="h-11 border-foreground/30!">
                                    Next <ChevronRight />
                                </Button>
                            </div>
                        </div>
                    ) : flags.length ? (
                        <p className="text-muted-foreground">Play the video: it stops at each moment. Red parts are things to fix, green parts are things you did well. Click a lit part, or a moment below, to see more.</p>
                    ) : (
                        <p className="text-muted-foreground">No flags in this video. Play it to see your outline.</p>
                    )}
                </div>

                {flags.length > 0 && (
                    <div>
                        <h3 className="border-b border-foreground pb-2 text-lg font-semibold">
                            All moments <span className="font-normal text-muted-foreground">· {flags.filter((f) => f.tone !== "good").length} to fix, {flags.filter((f) => f.tone === "good").length} good</span>
                        </h3>
                        <ul className="divide-y">
                            {flags.map((f) => (
                                <li key={f.id}>
                                    <button type="button" onClick={() => openFlag(f)} aria-current={f.id === activeId ? "true" : undefined}
                                        className={cn("flex min-h-11 w-full items-baseline gap-3 rounded-md px-2 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:bg-muted",
                                            f.id === activeId && "ring-2 ring-primary")}>
                                        <span className="w-10 shrink-0 text-sm text-muted-foreground tabular-nums">{formatTime(f.startMs)}</span>
                                        <span>
                                            <span aria-hidden="true" className={cn("mr-2 inline-block size-2.5 rounded-full", f.tone === "good" ? "bg-(--good)" : "bg-destructive")} />
                                            <span className="sr-only">{f.tone === "good" ? "Good: " : "To fix: "}</span>
                                            <span className="font-semibold">{partsLabel(f.parts)}</span> · {f.title}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
