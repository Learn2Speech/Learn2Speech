"use client"; // plays sounds in the browser and remembers the mute switch
// Interface sounds: short, quiet sounds made on the fly with the Web Audio API (no sound files to download).
// Two ingredients: note() is a soft tone, click() is a tiny burst of filtered noise, which is what makes a wheel or a
// switch sound like a real object. Every sound sits on something you can see happen (a press, the topic wheel
// passing a topic, a message appearing), so nothing depends on hearing it. Never on hover, typing or scrolling.
// On by default (the product owner's call); the speaker button in the top bar mutes them, remembered on this device.
// A button or link can ask for a sound with data-sound="..." ("none" for silence); other buttons get "tap", and
// on/off switches a rising or falling pair. data-pitch (0 to 1) makes a "tick" higher.
// While the microphone is recording everything is silent (holdSounds), so no sound ends up in someone's speech.
// Browsers only allow sound after a click or tap, which is when these play.
import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import IconSwap from "@/components/ui/icon-swap";

const KEY = "l2s-sound";
type Sound = "tap" | "tick" | "start" | "stop" | "select" | "pop" | "on" | "off" | "wheel" | "land" | "drop" | "success" | "done" | "error";

let ctx: AudioContext | null = null;
let held = false; // true while recording
let noise: AudioBuffer | null = null;
let fallbackOn = true; // used when localStorage is blocked (private mode), so muting still works this visit
const listeners = new Set<() => void>();

function soundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return fallbackOn;
  }
}

function setSoundOn(on: boolean) {
  fallbackOn = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((listener) => listener());
}

// lets the toggle re-render when the setting changes here or in another tab
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// one short note: frequency glides from `from` to `to`, volume rises in 4 ms and fades out by `length`
function note(at: number, from: number, to: number, length: number, volume: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// one short knock: a burst of noise with everything but the pitch around `frequency` filtered out
function click(at: number, frequency: number, length: number, volume: number) {
  if (!ctx) return;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 1.4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(at);
  source.stop(at + length);
}

// Silence everything while the microphone records
export function holdSounds(on: boolean) {
  held = on;
}

// pitch (0 to 1) matters for "tick" (the slider: faster pace sounds higher) and "wheel" (rises toward the landing)
export function playSound(sound: Sound, pitch = 0.5) {
  if (held || !soundOn() || typeof AudioContext === "undefined") return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  const t = ctx.currentTime;
  switch (sound) {
    case "tap": note(t, 520, 380, 0.06, 0.05); break; // a soft low "pop"
    case "tick": click(t, 2400 + pitch * 1600, 0.018, 0.07); note(t, 900 + pitch * 700, 850 + pitch * 700, 0.03, 0.02, "triangle"); break;
    case "select": note(t, 440, 620, 0.06, 0.04); break; // going somewhere: a small step up
    case "pop": note(t, 300, 560, 0.08, 0.05); break; // a bubble or menu opens
    case "on": note(t, 520, 520, 0.05, 0.04); note(t + 0.05, 780, 780, 0.07, 0.04); break;
    case "off": note(t, 620, 620, 0.05, 0.04); note(t + 0.05, 415, 415, 0.07, 0.04); break;
    // the topic wheel: a wooden clack as each topic passes, then a thud and two bell notes where it stops
    case "wheel": click(t, 1500 + pitch * 900, 0.03, 0.22); note(t, 260 + pitch * 160, 180 + pitch * 110, 0.045, 0.05); break;
    case "land": click(t, 700, 0.05, 0.2); note(t, 210, 130, 0.12, 0.09); note(t + 0.06, 587, 587, 0.25, 0.04); note(t + 0.15, 880, 880, 0.4, 0.04); break;
    case "drop": click(t, 900, 0.04, 0.16); note(t, 330, 220, 0.11, 0.07); break; // a file lands in the bubble
    case "start": note(t, 440, 440, 0.07, 0.05); note(t + 0.07, 660, 660, 0.09, 0.05); break; // rising: recording on
    case "stop": note(t, 660, 660, 0.07, 0.05); note(t + 0.07, 440, 440, 0.09, 0.05); break; // falling: recording off
    case "success": note(t, 659, 659, 0.12, 0.045); note(t + 0.09, 988, 988, 0.28, 0.045); break;
    // your feedback is ready: the one longer sound, since people look away while they wait
    case "done": [523, 659, 784, 1047].forEach((f, i) => note(t + i * 0.11, f, f, i === 3 ? 0.6 : 0.25, 0.055)); break;
    case "error": note(t, 230, 210, 0.09, 0.07, "triangle"); note(t + 0.11, 185, 165, 0.13, 0.07, "triangle"); break; // two low knocks
  }
}

// Listens once for the whole site, so every button (and link styled as one) gets its sound
// without each page wiring it up. Range sliders tick at most every 50 ms and only every 4 steps.
// Red messages shake as they appear (.shake in globals.css), and the shake brings its own sound.
export default function UiSounds() {
  useEffect(() => {
    let lastTick = 0;
    let lastValue = NaN;
    function press(target: EventTarget | null) {
      const el = (target as Element).closest<HTMLElement>("button, a.group\\/button, [data-sound]");
      if (!el || el.matches(":disabled") || el.dataset.sound === "none") return;
      // a switch still says what it was before this press
      const toggled = el.getAttribute("role") === "switch" ? (el.ariaChecked === "true" ? "off" : "on") : undefined;
      playSound((el.dataset.sound as Sound | undefined) ?? toggled ?? "tap", Number(el.dataset.pitch ?? 0.5));
    }
    const onPress = (e: PointerEvent) => press(e.target);
    // Enter and Space press buttons too, without a pointer
    const onKeyPress = (e: MouseEvent) => { if (e.detail === 0 && e.isTrusted) press(e.target); };
    const onMotion = (e: AnimationEvent) => { if (e.animationName === "shake") playSound("error"); };
    function onSlide(e: Event) {
      const input = e.target as HTMLInputElement;
      if (input.type !== "range") return;
      const value = Number(input.value);
      const now = performance.now();
      if (now - lastTick < 50 || Math.abs(value - lastValue) < 4) return;
      lastTick = now;
      lastValue = value;
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      playSound("tick", (value - min) / (max - min));
    }
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("click", onKeyPress, true); // capture: before React updates the switch
    document.addEventListener("animationstart", onMotion);
    document.addEventListener("input", onSlide);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("click", onKeyPress, true);
      document.removeEventListener("animationstart", onMotion);
      document.removeEventListener("input", onSlide);
    };
  }, []);
  return null;
}

// The speaker button in the top bar
export function SoundToggle() {
  // server render assumes "on"; the browser then reads the saved choice
  const on = useSyncExternalStore(subscribe, soundOn, () => true);
  function toggle() {
    setSoundOn(!on);
    if (!on) playSound("tap"); // the press happened while muted, so confirm "sound is on" now
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="max-sm:size-11"
      aria-label="Interface sounds"
      aria-pressed={on}
      onClick={toggle}
    >
      <IconSwap swapped={!on} from={Volume2} to={VolumeX} />
    </Button>
  );
}
