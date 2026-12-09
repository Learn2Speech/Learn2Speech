"use client";
// The award strip: a thin teal band above the top bar on the home page, the emblem on the left and the award
// in white caps beside it, centered. White on teal is 7.6:1 (light) and 11:1 (dark), so it passes AA.
// The emblem is a placeholder until the rules for using it are checked; swap the dashed circle for the
// real image then (next/image, with alt text naming the emblem, 24px tall).
import { usePathname } from "next/navigation";

export default function AwardLine() {
  // home page only; drop this check to show the strip on every page
  if (usePathname() !== "/") return null;
  return (
    <div className="bg-teal print:hidden">
      <p className="mx-auto flex max-w-7xl items-center justify-center gap-2.5 px-6 py-2 text-center text-white antialiased">
        {/* PLACEHOLDER: emblem goes here once its use is cleared. Hidden from screen readers until then. */}
        <span
          aria-hidden="true"
          data-placeholder="congress-emblem"
          className="size-6 shrink-0 rounded-full border border-dashed border-white/70"
        />
        <span className="text-xs leading-tight font-semibold tracking-wider uppercase sm:text-sm">
          2026 Congressional App Challenge <span className="whitespace-nowrap">3rd Place Winner</span>
        </span>
      </p>
    </div>
  );
}
