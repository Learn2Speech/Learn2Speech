// Detail that supports an answer already on the page, folded away until someone wants it. A plain <details>, so it works
// without JavaScript, opens when a search finds something inside, and grows open (globals.css).
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Fold({ title, note, children, className, summaryClassName, ...props }: {
  title: React.ReactNode;
  note?: React.ReactNode; // a few muted words on the right: what's inside, or its value
} & Omit<React.ComponentProps<"details">, "title"> & { summaryClassName?: string }) {
  return (
    <details className={cn("fold group/fold", className)} {...props}>
      <summary className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50", summaryClassName)}>
        <span className="min-w-0 flex-1">{title}</span>
        {note && <span className="text-sm font-normal text-muted-foreground tabular-nums">{note}</span>}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open/fold:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="pt-2 pb-1">{children}</div>
    </details>
  );
}
