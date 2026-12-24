// The long reading pages (Privacy, Terms, Accessibility, speaking tips), laid out like documentation: a contents list that stays
// beside the text on wide screens, and one comfortable column to read. A tips page lists all the tips pages there,
// with the contents under the one you're on.
import Link from "next/link";
import { TIP_GROUPS } from "@/components/nav-links";
import { cn } from "@/lib/utils";

const LINK = "block rounded-full px-4 py-1.5 leading-snug text-muted-foreground transition-colors outline-none hover:bg-foreground/7 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

type Section = { heading: string; body?: string; points?: string[]; id?: string };

const slug = (text: string) => text.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "");

export default function ReadingPage({ title, updated, sections, tipPage, children }: {
  title: string;
  updated: string;
  sections: Section[];
  tipPage?: string; // this page's address, on a speaking tips page
  children?: React.ReactNode; // the line of links at the end
}) {
  const contents = (
    <ul className="text-sm">
      {sections.map((s) => (
        <li key={s.heading}><a href={`#${s.id ?? slug(s.heading)}`} className={LINK}>{s.heading}</a></li>
      ))}
    </ul>
  );
  const tips = tipPage && (
    <>
      {TIP_GROUPS.map((group) => (
        <div key={group.name}>
          <p className="px-4 pt-4 pb-1 text-xs font-medium text-muted-foreground">{group.name}</p>
          <ul className="text-sm">
            {group.pages.map((page) => (
              <li key={page.href}>
                <Link href={page.href} aria-current={page.href === tipPage ? "page" : undefined}
                  className={cn(LINK, "font-medium text-foreground aria-[current=page]:bg-teal aria-[current=page]:text-teal-foreground",
                    // the dark teal pill all but vanishes on the phone list's tint
                    "dark:in-[details]:aria-[current=page]:bg-teal-mark dark:in-[details]:aria-[current=page]:text-background")}>{page.title}</Link>
                {/* the index of the open page, indented under its name */}
                {page.href === tipPage && <div className="my-1 ml-4">{contents}</div>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Link href="/tips#suggest" className={`${LINK} mt-4 text-sm underline underline-offset-4`}>Suggest a tip</Link>
    </>
  );
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[16rem_minmax(0,68ch)] lg:gap-20">
      <nav aria-label={tips ? "Speaking tips" : "On this page"} className="max-lg:hidden lg:sticky lg:top-24 lg:-ml-5 lg:p-1 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto print:hidden">
        <p className="px-4 text-sm font-semibold">{tips ? <Link href="/tips" className="underline-offset-4 hover:underline">Speaking tips</Link> : "On this page"}</p>
        {tips || contents}
      </nav>
      {/* phones have no room for a side column: the same list, folded away above the page */}
      {tips && (
        <details className="rounded-[1.25rem] bg-accent px-5 py-3 lg:hidden print:hidden">
          <summary className="cursor-pointer font-semibold">All speaking tips</summary>
          <nav aria-label="Speaking tips">{tips}</nav>
        </details>
      )}
      <div>
        <h1 className="text-4xl leading-[1.02] font-bold sm:text-5xl">{title}</h1>
        <p className="mt-3 text-muted-foreground">{updated}</p>
        <div className="mt-10 space-y-12">
          {sections.map((s) => (
            <section key={s.heading} id={s.id ?? slug(s.heading)}>
              <h2 className="mb-2 text-2xl font-semibold">{s.heading}</h2>
              {s.body && <p className="leading-relaxed text-muted-foreground">{s.body}</p>}
              {s.points && (
                <ul className="mt-2 list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground marker:text-brand">
                  {s.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              )}
            </section>
          ))}
          {children && <p className="pt-4 text-sm text-muted-foreground">{children}</p>}
        </div>
      </div>
    </main>
  );
}
