// The small picture on an empty page, so it shows what will be there: "talk" = your recording and the coach's answer
// (History), "bars" = takes getting better (Progress). Decoration only.
export default function EmptyPicture({ kind }: { kind: "talk" | "bars" }) {
  if (kind === "bars") {
    return (
      <div aria-hidden="true" className="mb-6 flex h-24 items-end gap-2.5">
        {[35, 50, 45, 65, 80, 100].map((height, i) => (
          <span key={i} style={{ height: `${height}%`, animationDelay: `${i * 50}ms` }} className={`grow-up w-4 rounded-full ${i === 5 ? "bg-teal-mark" : "bg-teal-mark/40"}`} />
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="mb-4 w-52">
      <div className="bubble from-you say on-teal ml-10 flex h-16 items-center justify-center gap-1.5 bg-teal">
        {[40, 70, 100, 55, 85, 45, 75, 50].map((height, i) => <span key={i} style={{ height: `${height * 0.4}px` }} className={`w-1.5 rounded-full ${i === 4 ? "bg-highlight" : "bg-teal-mark"}`} />)}
      </div>
      <div className="bubble from-coach say mr-14 space-y-2 bg-background px-5 py-4">
        <span className="block h-2 rounded-full bg-foreground/20" /><span className="block h-2 w-2/3 rounded-full bg-foreground/20" />
      </div>
    </div>
  );
}
