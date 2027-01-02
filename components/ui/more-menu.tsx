"use client";
// "More": actions on one thing (a recording) that aren't the next step. Keeps one main button on the page instead of six.
// Anything that can't be undone goes last, in red, and still asks first.
import Link from "next/link";
import { Ellipsis, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type MoreItem = { label: string; Icon: LucideIcon; destructive?: boolean } & ({ href: string } | { onSelect: () => void });

export default function MoreMenu({ items, of, compact }: {
  items: MoreItem[];
  of: string; // what they act on, for screen readers: the recording's name
  compact?: boolean; // in a list row: only the dots
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-sound="pop" aria-label={`More for ${of}`} title={compact ? "More" : undefined}
        render={<Button variant={compact ? "ghost" : "outline"} className={compact ? "size-11 p-0" : "h-12 px-5 text-base"} />}>
        <Ellipsis className="size-5!" />{!compact && " More"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-60 p-2">
        {items.map((item) => {
          const look = cn("min-h-11 cursor-pointer gap-3 rounded-2xl px-3 text-base", item.destructive && "text-destructive");
          const inside = <><item.Icon aria-hidden="true" className={cn("size-4.5", !item.destructive && "text-brand")} /> {item.label}</>;
          return "href" in item
            ? <DropdownMenuItem key={item.label} data-sound="select" className={look} render={<Link href={item.href} prefetch={false} />}>{inside}</DropdownMenuItem>
            : <DropdownMenuItem key={item.label} data-sound="pop" variant={item.destructive ? "destructive" : "default"} className={look} onClick={item.onSelect}>{inside}</DropdownMenuItem>;
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
