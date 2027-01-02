"use client"; // the highlight slides when the choice changes
// A row of choices where one is picked (History's Type filter, the Contact page's topics). The teal highlight slides to the
// new choice, so you see where it went.
import { useSlidingPill } from "@/components/motion";
import { cn } from "@/lib/utils";

export default function Segments<T extends string>({ options, value, onChange, labelledBy, className, itemClassName }: {
  options: readonly (readonly [T, string])[]; // value, label
  value: T;
  onChange: (value: T) => void;
  labelledBy?: string;
  className?: string;
  itemClassName?: string;
}) {
  const { ref, pill } = useSlidingPill<HTMLDivElement>(value);
  return (
    <div ref={ref} role="group" aria-labelledby={labelledBy} className={cn("group/pill relative isolate", className)}>
      {options.map(([option, label]) => (
        <button key={option} type="button" data-sound="select" data-on={option === value} aria-pressed={option === value} onClick={() => onChange(option)}
          className={cn("pill-item relative z-10 rounded-full px-3.5 pointer-coarse:min-h-11 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            option !== value && "text-muted-foreground hover:text-foreground", itemClassName)}>
          {label}
        </button>
      ))}
      <span ref={pill} aria-hidden="true" className="pill" />
    </div>
  );
}
