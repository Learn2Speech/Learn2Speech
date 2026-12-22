// The long reading pages (Privacy, Terms, Accessibility), laid out like documentation: a contents list that stays
// beside the text on wide screens, and one comfortable column to read.
type Section = { heading: string; body?: string; points?: string[]; id?: string };

const slug = (text: string) => text.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "");

export default function ReadingPage({ title, updated, sections, children }: {
  title: string;
  updated: string;
  sections: Section[];
  children?: React.ReactNode; // the line of links at the end
}) {
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[16rem_minmax(0,68ch)] lg:gap-20">
      <nav aria-label="On this page" className="max-lg:hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto print:hidden">
        <p className="text-sm font-semibold">On this page</p>
        <ul className="mt-2 -ml-4 text-sm">
          {sections.map((s) => (
            <li key={s.heading}><a href={`#${s.id ?? slug(s.heading)}`} className="block rounded-full px-4 py-2 leading-snug text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">{s.heading}</a></li>
          ))}
        </ul>
      </nav>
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
