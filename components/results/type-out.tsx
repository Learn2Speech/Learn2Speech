"use client"; // types itself out after it mounts
// The results headline types itself out once, like the coach writing it. The not-yet-typed rest is laid out
// but transparent, so lines wrap exactly as the finished sentence and nothing below jumps. Screen readers get
// the whole sentence at once (sr-only); reduced motion shows it straight away.
import { useEffect, useState } from "react";

export default function TypeOut({ text }: { text: string }) {
  const [shown, setShown] = useState(0); // starts empty so the full sentence never flashes before typing
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(text.length);
    const perChar = Math.min(28, 1600 / text.length); // long summaries still finish in about 1.6 s
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const n = Math.min(text.length, Math.floor((now - start) / perChar));
      setShown(n);
      if (n < text.length) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);
  const typing = shown < text.length;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, shown)}
        {typing && <span className="type-caret" />}
        <span className="text-transparent print:text-inherit">{text.slice(shown)}</span>
      </span>
    </>
  );
}
