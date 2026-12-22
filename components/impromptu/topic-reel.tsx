"use client"; // runs the reel animation in the browser
// Impromptu: the topic, and the wheel that spins when one is drawn. A column of topics rolls up fast and slows
// down like a real wheel until it lands on the new one. An orange pointer flicks and clacks as each topic passes, so you
// hear the wheel slow down, then the topic settles with a small pop and a bell. The real topic text stays underneath
// (invisible while the wheel turns), so the layout never jumps and screen readers only hear the new topic, once.
// Drawn a few times a session, so it may take 1.6 s (the delight tier in /l2s). With reduced motion the wheel is
// skipped: the topic fades in with just the landing sound. Web Animations API: no library, interruptible (a new
// draw cancels the running wheel and starts from the topic on screen).
import {useEffect, useRef, useState} from "react";
import {playSound} from "@/components/ui-sounds";
import {TOPICS} from "@/lib/impromptu/topics";
import {cn} from "@/lib/utils";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)"; // the house ease (globals.css)
const WHEEL = "cubic-bezier(0.5, 1, 0.89, 1)"; // easeOutQuad: steady friction, so the clacks spread out evenly
const SPIN_MS = 1600;
const FILLERS = 14; // topics that fly past between the old one and the new one

// the old topic, a few others, then the new one (picked from the list by position, so rendering stays pure)
function buildReel(from: string, to: string): string[] {
    const start = Math.max(0, TOPICS.indexOf(to as (typeof TOPICS)[number]));
    const others = Array.from({length: FILLERS}, (_, k) => TOPICS[(start + 7 * (k + 1)) % TOPICS.length] as string)
        .map((t) => (t === to || t === from ? TOPICS[(TOPICS.indexOf(t as (typeof TOPICS)[number]) + 1) % TOPICS.length] : t));
    return [from || others[0], ...others, to];
}

// spinFirst: also spin for the topic this appears with (a fresh draw, not one brought back by a redo)
export default function TopicReel({topic, spinFirst, className}: {topic: string; spinFirst?: boolean; className?: string}) {
    const [shown, setShown] = useState(spinFirst ? "" : topic);
    const [reel, setReel] = useState<string[] | null>(null);
    const [fade, setFade] = useState(false); // reduced motion: fade instead of spin
    // a new topic arrived: set up the reel (adjusting state while rendering, React's pattern for "prop changed")
    if (topic !== shown) {
        setShown(topic);
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setReel(reduce ? null : buildReel(shown, topic));
        setFade(reduce);
    }
    const boxRef = useRef<HTMLParagraphElement>(null);
    const columnRef = useRef<HTMLDivElement>(null);
    const pointerRef = useRef<SVGSVGElement>(null);

    useEffect(() => {
        const box = boxRef.current;
        if (fade && box) {
            playSound("land");
            const a = box.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: EASE});
            return () => a.cancel();
        }
        const column = columnRef.current;
        if (!reel || !column || !box) return;
        const h = box.offsetHeight;
        column.style.setProperty("--row", `${h}px`);
        const steps = reel.length - 1;
        const spin = column.animate(
            [{transform: "translateY(0)"}, {transform: `translateY(${-steps * h}px)`}],
            {duration: SPIN_MS, easing: WHEEL, fill: "forwards"},
        );
        // a clack and a flick of the pointer each time another topic reaches the middle, read off the running
        // animation itself, so sound and picture can't drift apart
        let passed = 0;
        let frame = requestAnimationFrame(function watch() {
            const now = Math.round((spin.effect?.getComputedTiming().progress ?? 0) * steps);
            if (now > passed) {
                passed = now;
                playSound("wheel", now / steps);
                pointerRef.current?.animate([{transform: "rotate(-28deg)"}, {transform: "none"}], {duration: 140, easing: EASE});
            }
            if (now < steps) frame = requestAnimationFrame(watch);
        });
        spin.onfinish = () => {
            setReel(null);
            playSound("land");
            box.animate(
                [{transform: "scale(0.97)"}, {transform: "scale(1.015)", offset: 0.6}, {transform: "none"}],
                {duration: 260, easing: EASE},
            );
        };
        return () => {
            spin.cancel();
            cancelAnimationFrame(frame);
        };
    }, [reel, fade, topic]);

    return (
        <div className="relative">
            {/* the real topic: sizes the box and is what screen readers hear (once, when it changes) */}
            <p ref={boxRef} aria-live="polite" className={cn("origin-left", className, reel && "invisible")}>{topic}</p>
            {reel && (
                // taller than the topic, so the ones before and after peek in at the edges like on a wheel
                <div aria-hidden="true" className="absolute inset-x-0 -top-1.5 -bottom-5 overflow-hidden [mask-image:linear-gradient(transparent,#000_25%,#000_65%,transparent)]">
                    <div ref={columnRef} className="pt-1.5 will-change-transform">
                        {reel.map((t, i) => (
                            <p key={i} className={cn(className, "h-(--row) overflow-hidden", i < reel.length - 1 && "text-muted-foreground")}>{t}</p>
                        ))}
                    </div>
                </div>
            )}
            {/* the wheel's pointer: hangs in the bubble's left padding, only while it turns */}
            {reel && (
                <svg ref={pointerRef} aria-hidden="true" viewBox="0 0 10 12" className="absolute top-1/2 -left-5 h-4 w-3.5 origin-left -translate-y-1/2 fill-highlight sm:-left-7 sm:h-5 sm:w-4">
                    <path d="M0 0 10 6 0 12Z" />
                </svg>
            )}
        </div>
    );
}
