// Two icons in one spot: the first turns and shrinks into the second (Copy into a tick, sound on into off).
// CSS transitions, so pressing again halfway just turns it back.
import { cn } from "@/lib/utils";

const ICON = "col-start-1 row-start-1 transition-[rotate,scale,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

export default function IconSwap({ swapped, from: From, to: To, className }: {
  swapped: boolean;
  from: React.ComponentType<{ className?: string }>;
  to: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className="grid place-items-center">
      <From className={cn(ICON, className, swapped && "scale-50 rotate-90 opacity-0")} />
      <To className={cn(ICON, className, !swapped && "scale-50 -rotate-90 opacity-0")} />
    </span>
  );
}
