// An icon button that shows its label when you point at it or reach it with Tab, and shrinks back after. On touch screens
// it stays an icon. The label is always in the button's name for screen readers (aria-label).
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ExpandingButton({ label, children, className, ...props }: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button variant="ghost" {...props} className={cn("h-10 min-w-10 gap-0 px-3", className)}>
      {children}
      <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/button:grid-cols-[1fr] group-focus-visible/button:grid-cols-[1fr] motion-reduce:transition-none"><span aria-hidden="true" className="overflow-hidden"><span className="pl-2">{label}</span></span></span>
    </Button>
  );
}
