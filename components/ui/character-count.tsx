// "120 of 1500 characters" under a text box, or how much to cut. A long paste stays whole instead of losing its end silently.
export default function CharacterCount({ id, length, max, before }: { id: string; length: number; max: number; before?: string }) {
  const over = length - max;
  return (
    <p id={id} role={over > 0 ? "alert" : undefined} className={`text-sm tabular-nums ${over > 0 ? "text-destructive" : "text-muted-foreground"}`}>
      {over > 0 ? `Too long. Cut ${over} ${over === 1 ? "character" : "characters"} to fit.` : `${before ?? ""}${length} of ${max} characters`}
    </p>
  );
}
