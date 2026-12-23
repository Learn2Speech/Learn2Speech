// Title + short description at the top of a page, so every page starts the same way.
export default function PageHeader({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-6 sm:mb-8">
      <h1 className="text-3xl leading-[1.05] font-bold sm:text-4xl">{title}</h1>
      {description && <p className="mt-2 text-lg text-pretty text-muted-foreground">{description}</p>}
    </div>
  );
}
