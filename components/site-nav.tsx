"use client"; // needs usePathname to mark the page you're on
// Top bar on every main page: the logo, Practice (menu), History and Progress on the left; Help (menu), sound, theme and account on the right.
// They are the same on every page and at every width, also where the side menu repeats them
// (components/workspace-menu.tsx), so people never have to go home to find their way.
import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthButton from "@/app/auth-button";
import Logo, { LogoMark } from "@/components/brand/logo";
import { HELP, OTHER_WAYS, OWN_SPEECH, TIP_PAGES, WARM_UP, YOURS, type NavItem } from "@/components/nav-links";
import ThemeToggle from "@/components/theme-toggle";
import { SoundToggle } from "@/components/ui-sounds";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const LINK = "flex items-center gap-1 rounded-full px-1.5 text-sm font-semibold text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11 max-sm:text-[0.8rem] max-sm:tracking-tight sm:gap-1.5 sm:px-4 sm:py-2";

// the orange-tinted tag on the newest mode
export function NewTag({ className }: { className?: string }) {
  return <span className={cn("rounded-full border border-orange/40 bg-orange/10 px-1.5 text-[0.6875rem] leading-4 font-semibold", className)}>New</span>;
}

// One row in a menu: icon, name and a few words on what it's for.
// prefetch is off: a page that needs a login, pre-loaded while logged out, saves the "go to login" answer, and
// clicking the link right after logging in would replay it (until a refresh).
function MenuRow({ item: { title, href, Icon, hint, isNew }, active, className }: { item: NavItem; active: boolean; className?: string }) {
  return (
    <DropdownMenuItem data-sound="select" className={cn("cursor-pointer gap-3 rounded-2xl px-3 py-2 text-base", className)}
      render={<Link href={href} prefetch={false} aria-current={active ? "page" : undefined} />}>
      <Icon aria-hidden="true" className="size-5 text-brand" />
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-medium">{title}{isNew && <NewTag />}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </DropdownMenuItem>
  );
}

function Menu({ label, active, align = "start", children }: { label: string; active: boolean; align?: "start" | "end"; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-sound="pop" className={cn(LINK, "group", active && "bg-accent")}>
        {label}
        <ChevronDown aria-hidden="true" className="size-3.5 transition-[rotate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-popup-open:rotate-180 max-sm:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} sideOffset={8} className="w-76 rounded-3xl p-2">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

// activePath is the page you're on, or null while unknown.
function NavLinks({ activePath }: { activePath: string | null }) {
  const isActive = (href: string) => !!activePath?.startsWith(href);
  const row = (item: NavItem) => <MenuRow key={item.href} item={item} active={isActive(item.href)} />;
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center sm:mr-auto sm:gap-1">
      <Menu label="Practice" active={[WARM_UP, ...OWN_SPEECH, ...OTHER_WAYS].some((p) => isActive(p.href))}>
        {row(WARM_UP)}
        <div className="my-1 rounded-[1.25rem] bg-pair p-1">
          <p className="px-3 pt-1.5 text-sm font-medium">Your own speech</p>
          {OWN_SPEECH.map((item) => <MenuRow key={item.href} item={item} active={isActive(item.href)} className="focus:bg-background [&_.text-muted-foreground]:text-foreground/80" />)}
        </div>
        {OTHER_WAYS.map(row)}
        {/* not a link: the video feature is shelved (docs/VIDEO_ARCHIVE.md) */}
        <p className="px-3 pt-1 pb-2 text-sm text-muted-foreground">Video feature incoming!</p>
      </Menu>
      {/* phones have no room for Progress: it's in the account menu and linked from History. Logged out, both only
          lead to the login page, so on narrow screens they make room for Sign up. */}
      {YOURS.map(({ title, href }) => (
        <Link key={href} href={href} prefetch={false} data-sound="select" aria-current={isActive(href) ? "page" : undefined}
          className={cn(LINK, href === "/progress" ? "max-md:hidden max-lg:group-has-data-sign-up/bar:hidden" : "min-[360px]:max-md:group-has-data-sign-up/bar:hidden", isActive(href) && "bg-accent")}>
          {title}
        </Link>
      ))}
    </nav>
  );
}

// "Speaking tips" opens its list in place: the subjects stay hidden until it's pressed, and the menu stays open.
// The state lives in here so the list is closed again next time the menu opens.
function TipsRows({ hub: { title, href, Icon, hint }, isActive }: { hub: NavItem; isActive: (href: string) => boolean }) {
  const [open, setOpen] = useState(false);
  const link = (to: string, label: string) => (
    <DropdownMenuItem key={to} data-sound="select"
      // teal marks the page you're on; the underline keeps keyboard focus visible on it
      className="cursor-pointer rounded-full px-3 py-1.5 text-sm underline-offset-4 aria-[current=page]:bg-teal aria-[current=page]:text-teal-foreground aria-[current=page]:focus:underline"
      render={<Link href={to} prefetch={false} aria-current={isActive(to) && to !== href ? "page" : undefined} />}>
      {label}
    </DropdownMenuItem>
  );
  return (
    <>
      <DropdownMenuItem data-sound="pop" closeOnClick={false} aria-expanded={open} onClick={() => setOpen(!open)}
        className="cursor-pointer gap-3 rounded-2xl px-3 py-2 text-base">
        <Icon aria-hidden="true" className="size-5 text-brand" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown aria-hidden="true" className={cn("size-4 transition-[rotate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]", open && "rotate-180")} />
      </DropdownMenuItem>
      {/* two a row so the menu stays short; the hub itself comes first */}
      {open && (
        <div className="mb-1 ml-8 grid grid-cols-2">
          {link(href, "All tips")}
          {TIP_PAGES.map((tip) => link(tip.href, tip.title))}
        </div>
      )}
    </>
  );
}

function HelpMenu({ activePath }: { activePath: string | null }) {
  const isActive = (href: string) => !!activePath?.startsWith(href);
  return (
    <nav aria-label="Help">
      <Menu label="Help" align="end" active={[...HELP, ...TIP_PAGES].some((p) => isActive(p.href))}>
        {HELP.map((item) => item.href === "/tips"
          ? <TipsRows key={item.href} hub={item} isActive={isActive} />
          : <MenuRow key={item.href} item={item} active={isActive(item.href)} />)}
      </Menu>
    </nav>
  );
}

// These read the address bar; they need <Suspense> on pages whose address is only known when visited.
function NavLinksWithActive() {
  return <NavLinks activePath={usePathname()} />;
}
function HelpMenuWithActive() {
  return <HelpMenu activePath={usePathname()} />;
}

export default function SiteNav() {
  return (
    <header className="group/bar sticky top-0 z-20 bg-background print:hidden">
      {/* wraps onto a second line instead of running off the side when someone uses very large text */}
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-1 px-2 max-[374px]:gap-x-0 sm:gap-2 sm:px-6 md:gap-4">
        <Link href="/" aria-label="Learn2Speech home" className="mr-auto text-lg font-medium sm:mr-1 md:mr-4">
          {/* just the bubble on phones, so the links and buttons fit */}
          <Logo className="text-lg max-sm:hidden" />
          <LogoMark className="h-7 w-auto sm:hidden" />
        </Link>
        <Suspense fallback={<NavLinks activePath={null} />}>
          <NavLinksWithActive />
        </Suspense>
        {/* on phones the icon buttons are 32px wide (still 44px tall), so "Log in" fits at 375px */}
        <div className="flex flex-wrap items-center max-sm:[&>button]:w-8 max-sm:[&>a]:px-2.5 sm:gap-1">
          <Suspense fallback={<HelpMenu activePath={null} />}>
            <HelpMenuWithActive />
          </Suspense>
          <SoundToggle />
          {/* the smallest phones have no room for it; the site follows the phone's own light or dark setting there */}
          <span className="contents max-[360px]:hidden [&>button]:max-sm:w-8"><ThemeToggle /></span>
          <AuthButton />
        </div>
      </div>
    </header>
  );
}
