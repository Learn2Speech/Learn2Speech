"use client"; // needs usePathname to mark the page you're on
// The side menu on the practice pages, History and Progress (wide screens only). Warm up comes first. Record and Upload share one orange bubble: they are two
// ways to do the same thing. Help is only in the top bar. The button at the top hides the menu; the choice follows your account.
import { useLayoutEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { OTHER_WAYS, OWN_SPEECH, WARM_UP, YOURS, type NavItem } from "@/components/nav-links";
import { slideIn, useSlidingPill } from "@/components/motion";
import { readSetting, setSetting, useSetting } from "@/components/settings/use-setting";
import { NewTag } from "@/components/site-nav";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

export default function WorkspaceMenu() {
  const path = usePathname();
  const { ref, pill } = useSlidingPill<HTMLElement>(path); // the teal highlight slides to the page you pick
  const hidden = useSetting("side_menu") === "off";
  // CSS does the hiding, from an attribute that is there before React starts (app/layout.tsx). Read fresh here: `hidden` is still false then.
  useLayoutEffect(() => { document.documentElement.toggleAttribute("data-menu-hidden", readSetting("side_menu") === "off"); }, [hidden]);
  function toggle() {
    setSetting("side_menu", hidden ? "on" : "off");
    slideIn(document.querySelector("[data-workspace]"), hidden ? -1 : 1);
  }
  const row = ({ title, href, Icon, isNew }: NavItem) => {
    const active = path.startsWith(href);
    return (
      <li key={href}>
        <Link href={href} prefetch={false} data-sound="select" data-on={active} aria-current={active ? "page" : undefined}
          className={cn("pill-item relative z-10 flex h-11 items-center gap-3 rounded-full px-4 font-medium", FOCUS, !active && "hover:bg-foreground/7")}>
          <Icon aria-hidden="true" className={cn("size-4", !active && "text-brand")} /> {title}
          {isNew && <NewTag className={cn("ml-auto", active && "border-current")} />}
        </Link>
      </li>
    );
  };
  return (
    <nav ref={ref} aria-label="Workspace" className="sticky top-16 py-6">
      {/* one button for both, so it stays in the same place and keeps keyboard focus */}
      <button type="button" onClick={toggle} aria-expanded={!hidden} aria-controls="side-menu" title={hidden ? "Show menu" : undefined}
        className={cn("mb-3 flex h-11 items-center gap-2.5 rounded-full bg-accent px-3 font-medium transition-colors hover:bg-[color-mix(in_oklab,var(--accent),var(--foreground)_10%)]",
          // closed, only the icon is left: solid teal, so it can't be missed
          "in-data-menu-hidden:bg-teal in-data-menu-hidden:text-teal-foreground in-data-menu-hidden:hover:bg-teal/85 dark:in-data-menu-hidden:bg-teal-mark dark:in-data-menu-hidden:text-background dark:in-data-menu-hidden:hover:bg-teal-mark/85", FOCUS)}>
        <PanelLeftClose aria-hidden="true" className="size-5 text-brand in-data-menu-hidden:hidden" />
        <PanelLeftOpen aria-hidden="true" className="size-5 not-in-data-menu-hidden:hidden" />
        <span className="pr-2 in-data-menu-hidden:hidden">Hide menu</span>
        <span className="sr-only not-in-data-menu-hidden:hidden">Show menu</span>
      </button>
      <div id="side-menu" className="in-data-menu-hidden:hidden">
      <ul className="mb-3 px-2">{row(WARM_UP)}</ul>
      <div className="bubble from-coach bg-pair p-2">
        <p className="px-4 pt-1.5 pb-1 text-sm font-medium">Your own speech</p>
        <ul className="space-y-0.5">{OWN_SPEECH.map(row)}</ul>
      </div>
      <ul className="mt-7 space-y-0.5 px-2">{OTHER_WAYS.map(row)}</ul>
      <ul className="mt-5 space-y-0.5 px-2">{YOURS.map(row)}</ul>
      </div>
      <span ref={pill} aria-hidden="true" className="pill" />
    </nav>
  );
}
