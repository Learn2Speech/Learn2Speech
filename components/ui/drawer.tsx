"use client";
// A group of settings tucked away behind one button ("Options"). Slides in from the right on wide screens and up from
// the bottom on phones. It's a dialog underneath, so Escape, clicking outside and the focus trap work by themselves,
// and the Space shortcut on Record stays quiet while it's open.
// The button that opens it always has a word on it, and the page says what's switched on inside (DESIGN.md, "Tucked, Never Secret").
import { Dialog as Base } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function Drawer({ open, onOpenChange, onClosed, trigger, title, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClosed?: () => void; // once it's fully gone and focus is back on its button
  trigger: React.ReactElement; // the button that opens it
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Base.Root open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(o) => { if (!o) onClosed?.(); }}>
      <Base.Trigger data-sound="pop" render={trigger} />
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Base.Popup className={cn(
          "fixed z-50 flex flex-col overflow-y-auto overscroll-contain bg-popover text-popover-foreground lift outline-none",
          "transition-[translate,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-180 motion-reduce:transition-opacity",
          // phones: a sheet from the bottom
          "max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[85dvh] max-sm:rounded-t-[1.75rem] max-sm:pb-[env(safe-area-inset-bottom)]",
          "motion-safe:max-sm:data-ending-style:translate-y-full motion-safe:max-sm:data-starting-style:translate-y-full",
          // wider: a panel on the right, a little off the edge
          "sm:top-3 sm:right-3 sm:bottom-3 sm:w-[25rem] sm:rounded-[1.75rem]",
          "motion-safe:sm:data-ending-style:translate-x-[calc(100%+1rem)] motion-safe:sm:data-starting-style:translate-x-[calc(100%+1rem)]",
          "motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:opacity-0",
        )}>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-popover px-6 pt-5 pb-3 sm:px-8 sm:pt-7">
            <Base.Title className="text-xl font-semibold">{title}</Base.Title>
            <Base.Close render={<Button variant="outline" className="h-11 px-5 text-base" />}>Done</Base.Close>
          </div>
          <div className="rows px-6 pt-3 pb-8 sm:px-8">{children}</div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
