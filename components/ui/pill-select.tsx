// One choice from more than four, drawn as a pill. A real <select>, so phones show their own picker and the keyboard and
// screen readers work by themselves. For four choices or fewer use Segments.
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PillSelect({ children, className, icon, ...props }: React.ComponentProps<"select"> & { icon?: React.ReactNode }) {
  return (
    <span className={cn("relative inline-flex max-w-full min-w-0 items-center", className)}>
      {icon && <span aria-hidden="true" className="pointer-events-none absolute left-4 [&_svg]:size-4">{icon}</span>}
      <select {...props}
        className={cn("h-11 w-full cursor-pointer appearance-none truncate rounded-full bg-accent pr-10 text-base font-medium text-foreground outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--accent),var(--foreground)_8%)] focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-popover", icon ? "pl-10" : "pl-5")}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 size-4 text-muted-foreground" />
    </span>
  );
}
