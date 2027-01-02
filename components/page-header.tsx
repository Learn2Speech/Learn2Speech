// Title + short description at the top of a page, so every page starts the same way.
// `action`: one quiet control on the right (wraps under the title on phones).
export default function PageHeader({ title, description, action }: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:mb-10">
      <div className="min-w-0">
        <h1 className="text-3xl leading-[1.05] font-bold break-words sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-[60ch] text-lg leading-snug text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
