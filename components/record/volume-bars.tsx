"use client";
// Bars that bounce with your voice while recording. The browser's audio analyser splits the
// microphone sound into pitch bands; each bar's height is how loud one band is right now.
// Nothing here is saved or sent anywhere, it only reads the live microphone.
import {useEffect, useRef} from "react";

const BARS = 16;
const QUIET_AFTER_MS = 5000; // nothing above a murmur for this long = probably a muted or wrong mic
const SOUND = 40; // a band level (0-255) that counts as some sound; speech is usually well above 100

// Safari before 14.1 only has the prefixed name
type WithWebkit = typeof window & {webkitAudioContext?: typeof AudioContext};

// onHeard fires once, after the voice bands have been clearly loud for ~half a second (the mic check uses it).
// onQuiet(true) fires when nothing has been heard for 5 seconds of running audio, and onQuiet(false) as soon
// as sound comes in (and when the bars first appear), so a page can say "we can't hear anything".
export default function VolumeBars({stream, onHeard, onQuiet, onLevel}: {stream: MediaStream; onLevel?: (level: number) => void; onHeard?: () => void; onQuiet?: (quiet: boolean) => void}) {
    const barsRef = useRef<(HTMLSpanElement | null)[]>([]);
    const onHeardRef = useRef(onHeard);
    const onQuietRef = useRef(onQuiet);
    const onLevelRef = useRef(onLevel); // how loud it is right now, 0 to 1, on every frame
    useEffect(() => { onHeardRef.current = onHeard; onQuietRef.current = onQuiet; onLevelRef.current = onLevel; });

    useEffect(() => {
        const Context = window.AudioContext ?? (window as WithWebkit).webkitAudioContext;
        if (!Context) return; // very old browser: no bars, recording still works
        const audio = new Context();
        // iPhone/iPad Safari can start it paused when it isn't made straight from a tap; ask it to run
        if (audio.state === "suspended") void audio.resume().catch(() => {});
        const analyser = audio.createAnalyser();
        analyser.fftSize = 256; // 128 bands of ~190 Hz; bands 1-16 cover the speaking voice
        analyser.smoothingTimeConstant = 0.7; // a little smoothing so bars don't flicker
        audio.createMediaStreamSource(stream).connect(analyser);
        const levels = new Uint8Array(analyser.frequencyBinCount);
        let frame = 0;
        let loudFrames = 0;
        let silentSince = 0; // when the current stretch of silence started (0 = not counting)
        let quiet = false;
        onQuietRef.current?.(false);
        // ~60 times a second: read the levels and resize the bars directly
        // (no React state, so the page doesn't re-render 60 times a second)
        const draw = () => {
            analyser.getByteFrequencyData(levels);
            barsRef.current.forEach((bar, i) => {
                if (bar) bar.style.transform = `scaleY(${Math.max(0.08, levels[i + 1] / 255)})`;
            });
            // 30 loud frames (~0.5 s, not necessarily in a row) so a single click or bump doesn't count as a voice
            const peak = Math.max(...levels.subarray(1, BARS + 1));
            onLevelRef.current?.(peak / 255);
            if (onHeardRef.current && loudFrames < 30 && peak > 140 && ++loudFrames === 30) onHeardRef.current();
            // silence only counts while the audio engine really runs (a paused one reads as silence too)
            const now = performance.now();
            if (peak > SOUND || audio.state !== "running") {
                silentSince = 0;
                if (quiet && peak > SOUND) { quiet = false; onQuietRef.current?.(false); }
            } else if (!silentSince) {
                silentSince = now;
            } else if (!quiet && now - silentSince > QUIET_AFTER_MS) {
                quiet = true;
                onQuietRef.current?.(true);
            }
            frame = requestAnimationFrame(draw);
        };
        draw();
        // when recording stops: stop the loop and release the audio engine
        return () => {
            cancelAnimationFrame(frame);
            void audio.close();
        };
    }, [stream]);

    return <Bars refs={barsRef} />;
}

// The same bars at rest, shown before recording so you know where your voice will show. The microphone is off then.
export const RestingBars = () => <Bars />;

function Bars({refs}: {refs?: React.RefObject<(HTMLSpanElement | null)[]>}) {
    return (
        <div aria-hidden="true" className="flex h-8 items-center gap-1 sm:h-12">
            {Array.from({length: BARS}, (_, i) => (
                <span key={i} ref={(el) => { if (refs) refs.current[i] = el; }}
                    className="h-full w-1 rounded-full bg-teal-mark sm:w-1.5 transition-transform duration-75"
                    style={{transform: "scaleY(0.08)"}} />
            ))}
        </div>
    );
}
