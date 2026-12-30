// The "Warm up | Record + Upload | Impromptu" switch at the top of the practice pages. Hidden on wide screens, where the
// side menu does this job. They stay real pages (so links, the back button and the login guard all keep working);
// this just makes them feel like one. Record and Upload sit together on the orange tint, like in the menus.
import Link from "next/link";
import { OTHER_WAYS, OWN_SPEECH, WARM_UP, type NavItem } from "@/components/nav-links";
import { cn } from "@/lib/utils";

export default function PracticeSwitch({ current }: { current: "/record" | "/impromptu" | "/upload" }) {
  const option = ({ href, title, Icon }: NavItem) => (
    <Link key={href} href={href} prefetch={false} data-sound="select" aria-current={href === current ? "page" : undefined}
      className={cn(
        // phones: labels only, so all of them fit on a 320px screen
        "flex h-10 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none max-[359px]:px-1.5 max-[359px]:text-xs sm:px-4",
        href === current ? "bg-teal text-teal-foreground dark:bg-teal-mark dark:text-background" : "text-foreground hover:bg-foreground/7",
      )}>
      <Icon aria-hidden="true" className="size-4 max-sm:hidden" /> {title}
    </Link>
  );
  return (
    <nav aria-label="How to practice" className="mb-6 flex w-full items-center justify-between sm:mb-8 sm:w-fit sm:gap-2 lg:hidden">
      {option(WARM_UP)}
      <div role="group" aria-label="Your own speech" className="flex rounded-full bg-pair p-1">{OWN_SPEECH.map(option)}</div>
      {/* Memorize, Interview, the Timer and the No-um game live in the menus only: a fifth button would not fit a 320px phone */}
      {OTHER_WAYS.filter((p) => p.href === "/impromptu").map(option)}
    </nav>
  );
}
