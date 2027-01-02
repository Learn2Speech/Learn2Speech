// "120 of 1500 characters" under a text box, or how much to cut. A long paste stays whole instead of losing its end silently.
export default function CharacterCount({ id, length, max, before }: { id: string; length: number; max: number; before?: string }) {
  const over = length - max;
  return (
    <>
      <p id={id} className={`text-sm tabular-nums ${over > 0 ? "text-destructive" : "text-muted-foreground"}`}>
        {over > 0 ? `Too long. Cut ${over} ${over === 1 ? "character" : "characters"} to fit.` : `${before ?? ""}${length} of ${max} characters`}
      </p>
      {/* screen readers hear this once when it goes over, not the new count at every keystroke */}
      <span role="alert" className="sr-only">{over > 0 ? "Too long. Cut some text to fit." : ""}</span>
    </>
  );
}
