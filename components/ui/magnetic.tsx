"use client"; // follows the mouse
// The button inside leans a few pixels toward the mouse. Only for the home page's main button: it's a wink, not a pattern.
// Mouse only (not touch), off with reduced motion. The outer span stays still, so the lean can't chase itself.
import { useRef } from "react";
import { reducedMotion } from "@/components/motion";

const LEAN = 6; // px at the edge

export default function Magnetic({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLSpanElement>(null);
  function lean(e: React.PointerEvent<HTMLSpanElement>) {
    if (e.pointerType !== "mouse" || !inner.current || reducedMotion()) return;
    const box = e.currentTarget.getBoundingClientRect();
    const part = (at: number, start: number, size: number) => Math.max(-1, Math.min(1, ((at - start) / size - 0.5) * 2)) * LEAN;
    inner.current.style.translate = `${part(e.clientX, box.x, box.width)}px ${part(e.clientY, box.y, box.height)}px`;
  }
  return (
    <span className="inline-flex" onPointerMove={lean} onPointerLeave={() => { if (inner.current) inner.current.style.translate = ""; }}>
      <span ref={inner} className="inline-flex transition-[translate] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]">{children}</span>
    </span>
  );
}
