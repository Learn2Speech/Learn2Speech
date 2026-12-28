// Footer shown under every main page: the name on the left, links sorted into columns on the right.
// Login and sign-up use compact: one line with just the legal links.
import Link from "next/link";
import Waveform from "@/components/brand/waveform";

const COLUMNS = [
  { title: "Practice", links: [
    { title: "Warm up", href: "/warm-up", needsLogin: false },
    { title: "Speech timer", href: "/timer", needsLogin: false },
    { title: "Record", href: "/record", needsLogin: true },
    { title: "Upload", href: "/upload", needsLogin: true },
    { title: "Impromptu", href: "/impromptu", needsLogin: true },
  ] },
  { title: "Learn2Speech", links: [
    { title: "Tutorial", href: "/demo" },
    { title: "Speaking tips", href: "/tips" },
    { title: "About", href: "/about" },
    { title: "Support us", href: "/support" },
    { title: "Contact us", href: "/contact" },
    // memorial demo of the version we entered in the competition
    { title: "Our first version", href: "https://learn2speech.vercel.app" },
  ] },
  { title: "Legal", links: [
    { title: "Terms and Conditions", href: "/terms" },
    { title: "Privacy Policy", href: "/privacy" },
    { title: "Accessibility", href: "/accessibility" },
  ] },
];
const LINK = "underline-offset-4 hover:text-foreground hover:underline";

export default function SiteFooter({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <footer className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground print:hidden">
        <span>© 2026 Learn2Speech</span>
        {COLUMNS[2].links.map((link) => <Link key={link.href} href={link.href} className={LINK}>{link.title}</Link>)}
      </footer>
    );
  }
  return (
    <footer className="on-teal mt-10 rounded-t-[2.5rem] bg-teal print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 text-muted-foreground lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className="text-2xl font-semibold text-foreground">Learn2Speech</p>
          <p className="mt-3 text-sm">© 2026 Learn2Speech</p>
          <Waveform className="mt-10 h-20 max-w-sm items-center justify-start max-lg:hidden" barClassName="rounded-full bg-teal-foreground/30" />
        </div>
        <div className="grid grid-cols-2 gap-x-16 gap-y-8 sm:grid-cols-3">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-sm font-semibold text-foreground">{column.title}</p>
              <ul className="mt-2 text-sm">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {/* pages that need a login aren't pre-loaded, see the note in components/site-nav.tsx */}
                    <Link href={link.href} prefetch={"needsLogin" in link ? false : undefined} className={`inline-block py-1.5 ${LINK}`}>{link.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
