"use client";
// A handful of controls that open beside the button that changes them (History's Filters). For a longer group of settings use
// Drawer; for actions on one thing use MoreMenu.
import { Popover as Base } from "@base-ui/react/popover";

export default function Popover({ trigger, label, children, align = "end" }: {
  trigger: React.ReactElement; // the button that opens it
  label: string; // read out by screen readers
  children: React.ReactNode;
  align?: "start" | "center" | "end";
}) {
  return (
    <Base.Root>
      <Base.Trigger data-sound="pop" render={trigger} />
      <Base.Portal>
        <Base.Positioner align={align} sideOffset={8} collisionPadding={16} className="isolate z-50">
          <Base.Popup aria-label={label}
            className="max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] origin-(--transform-origin) overflow-y-auto rounded-[1.75rem] bg-popover p-5 text-popover-foreground lift outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-opacity">
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
