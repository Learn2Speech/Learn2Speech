"use client";
// The award strip: a thin teal band above the top bar on the home page, the emblem on the left and the award
// in white caps beside it, centered. White on teal is 7.6:1 (light) and 11:1 (dark), so it passes AA.
// The emblem is our own drawing (a seal with a domed building and a star), not the challenge's official logo.
import { usePathname } from "next/navigation";

export default function AwardLine() {
  // home page only; drop this check to show the strip on every page
  if (usePathname() !== "/") return null;
  return (
    <div className="bg-teal print:hidden">
      <p className="mx-auto flex max-w-7xl items-center justify-center gap-2.5 px-6 py-2 text-center text-white antialiased">
        {/* Our own emblem, drawn here (not the official Congressional App Challenge logo): a seal with a
            domed civic building and a star. Decorative, so hidden from screen readers; the text says it all. */}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"
          strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0">
          <circle cx="12" cy="12" r="11" />
          <circle cx="12" cy="12" r="9.2" strokeWidth="0.6" strokeDasharray="0.6 1.4" />
          <path fill="currentColor" stroke="none" d="M12 3.6l.55 1.15 1.25.17-.9.88.22 1.25L12 6.45l-1.12.6.22-1.25-.9-.88 1.25-.17z" />
          <path d="M8.6 11.2a3.4 3.4 0 0 1 6.8 0M12 7.8v-.6M7.4 11.2h9.2M6.6 17.6h10.8M7.2 16.2h9.6" />
          <path d="M8.4 11.8v4.4M10.2 11.8v4.4M12 11.8v4.4M13.8 11.8v4.4M15.6 11.8v4.4" />
        </svg>
        <span className="text-xs leading-tight font-semibold tracking-wider uppercase sm:text-sm">
          2026 Congressional App Challenge <span className="whitespace-nowrap">3rd Place Winner</span>
        </span>
      </p>
    </div>
  );
}
