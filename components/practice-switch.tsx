// The "Record | Impromptu | Upload | Video" switch at the top of the practice pages. They stay real pages
// (so links, the back button and the login guard all keep working); this just makes them feel like one.
import Link from "next/link";
import { Mic, Shuffle, Upload, Video } from "lucide-react";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { href: "/record", label: "Record", Icon: Mic },
  { href: "/impromptu", label: "Impromptu", Icon: Shuffle },
  { href: "/upload", label: "Upload", Icon: Upload },
  { href: "/video", label: "Video", Icon: Video },
];

export default function PracticeSwitch({ current }: { current: "/record" | "/impromptu" | "/upload" | "/video" }) {
  return (
    <nav aria-label="How to practice" className="mb-6 grid w-full grid-cols-4 rounded-lg border bg-secondary p-1 sm:mb-8 sm:inline-flex sm:w-auto">
      {OPTIONS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={cn(
            // phones: four equal labels, no icons, so all four fit on a 320px screen
            "flex h-10 items-center justify-center gap-2 rounded-md px-1 text-sm font-medium transition-colors max-[359px]:text-xs sm:px-4",
            href === current ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon aria-hidden="true" className="size-4 max-sm:hidden" /> {label}
        </Link>
      ))}
    </nav>
  );
}
