"use client"; // opens a popup
// The "?" beside anything people may not understand. Pressing it opens a popup that grows out of the "?" (every popup
// does, see components/ui/dialog.tsx): what it is in one line, a picture, then the details.
// What each one says lives in help-topics.tsx.
import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { HELP_TOPICS, type HelpTopic } from "@/components/help/help-topics";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export default function HelpTip({ topic, className }: { topic: HelpTopic; className?: string }) {
  const [open, setOpen] = useState(false);
  const { title, lead, picture, points } = HELP_TOPICS[topic];
  return (
    <>
      {/* 32px to look at, 44px to press. focus(): Safari doesn't focus a clicked button, and the popup grows from what has focus */}
      <button type="button" data-sound="pop" aria-haspopup="dialog" aria-label={`Help: ${title}`} title={title}
        onClick={(e) => { e.currentTarget.focus(); setOpen(true); }}
        className={cn("help-tip relative -my-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-foreground/7 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 print:hidden", className)}>
        <CircleHelp aria-hidden="true" className="size-4.5" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className={cn(DIALOG_CLASS, "max-h-[calc(100dvh-2rem)] overflow-y-auto")}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">{title}</DialogTitle>
            <DialogDescription className="text-base">{lead}</DialogDescription>
          </DialogHeader>
          <div aria-hidden="true">{picture}</div>
          <ul className="space-y-3 text-base">
            {points.map(([name, text]) => (
              <li key={name}><span className="font-semibold">{name}</span> <span className="text-muted-foreground">{text}</span></li>
            ))}
          </ul>
          <DialogClose render={<Button className="h-12 px-6 text-base sm:justify-self-end" />}>Got it</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
