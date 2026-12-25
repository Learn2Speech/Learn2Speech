"use client"; // the script, the round and the peeks live in this browser
// Memorize mode: the script hides a bit more each round (lib/memorize/memorize.ts). Tap a hidden word to peek;
// peeked words stay marked (soft orange), so the lines that need work show up. Next round / Back a level move
// between the six rounds. The script, the round and the marks are kept in this browser (MEMORIZE_KEY), so a reload
// carries on with the same words hidden; logging out removes them. Nothing is sent anywhere, so practicing is free.
// The optional final take opens Record with the script loaded and folded away, and is analyzed like any take.
import { Suspense, use, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eraser, Mic, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import ScriptDialog from "@/components/script/script-dialog";
import { countWords } from "@/lib/script/compare-script";
import { MAX_SCRIPT_LENGTH } from "@/lib/script/types";
import { hiddenAt, hideOrder, hint, LAST_LEVEL, LEVELS, MEMORIZE_KEY, readSaved, tokenize, weakLines, type Saved } from "@/lib/memorize/memorize";
import { cn } from "@/lib/utils";

export type EarlierScript = { id: string; name: string; text: string };

const EXAMPLE = "Good morning everyone. Every day, the average person makes about 35,000 decisions.\n\nMost of them are tiny: what to eat, what to wear, which way to walk. But the small ones add up. Today I want to show you three habits that make the big decisions easier.";

// the saved data, read straight from the browser: the same string until it changes, so React re-renders only then
const CHANGED = "l2s-memorize-change";
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(CHANGED, onChange); };
}
const readRaw = () => { try { return localStorage.getItem(MEMORIZE_KEY); } catch { return null; } };
function save(next: Saved | null) {
  try {
    if (next) localStorage.setItem(MEMORIZE_KEY, JSON.stringify(next));
    else localStorage.removeItem(MEMORIZE_KEY);
  } catch { /* storage blocked: the page still works until it's left */ }
  window.dispatchEvent(new Event(CHANGED));
}
// changes what's saved now (not what the last render saw), so quick taps in a row all count
function change(fn: (now: Saved) => Saved) {
  const now = readSaved(readRaw(), MAX_SCRIPT_LENGTH);
  if (now) save(fn(now));
}

export default function Memorize({ earlier }: { earlier: Promise<EarlierScript[]> }) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => undefined);
  const saved = useMemo(() => (raw === undefined ? undefined : readSaved(raw, MAX_SCRIPT_LENGTH)), [raw]);
  const [editing, setEditing] = useState(false);

  const start = (script: string | null) => {
    setEditing(false);
    if (script) save({ script, level: 0, peeked: [] });
  };
  const dialog = (
    <ScriptDialog open={editing} initial={saved?.script ?? ""} onSave={start} onDismiss={() => setEditing(false)}
      description="Paste what you want to learn by heart. Each round hides more of it. It stays in this browser and isn't sent anywhere." />
  );

  if (saved === undefined) return <div className="min-h-96" aria-hidden="true" />; // first paint on the server
  if (!saved) {
    return (
      <div className="grid gap-8">
        {dialog}
        <section className="grid gap-4">
          <p className="max-w-[60ch] text-lg text-muted-foreground">
            Six rounds: the full text, then 25%, 50% and 75% hidden, then first letters only, then nothing. Small words like &ldquo;the&rdquo; go first, key words last.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" size="lg" className="h-12 px-6" onClick={() => setEditing(true)}><Plus /> Paste a script</Button>
            <Button type="button" size="lg" variant="outline" className="h-12 border-foreground/30! px-6" onClick={() => start(EXAMPLE)}>Try an example</Button>
          </div>
        </section>
        <Suspense fallback={null}><Earlier earlier={earlier} onPick={start} /></Suspense>
      </div>
    );
  }
  return (
    <>
      {dialog}
      <Rounds key={saved.script} saved={saved} onEdit={() => setEditing(true)} />
    </>
  );
}

// scripts from the speaker's own recordings (only when logged in), newest first
function Earlier({ earlier, onPick }: { earlier: Promise<EarlierScript[]>; onPick: (script: string) => void }) {
  const list = use(earlier);
  if (list.length === 0) return null;
  return (
    <section aria-labelledby="earlier-scripts" className="border-t border-foreground pt-6">
      <h2 id="earlier-scripts" className="text-xl font-semibold">Or pick one you used before</h2>
      <ul className="mt-3 divide-y">
        {list.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onPick(item.text)}
              className="flex w-full flex-col items-start gap-0.5 rounded-lg px-2 py-3 text-left hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              <span className="font-medium">{item.name}</span>
              <span className="line-clamp-1 text-muted-foreground">{countWords(item.text)} words · {item.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Rounds({ saved, onEdit }: { saved: Saved; onEdit: () => void }) {
  const { script, level, peeked } = saved;
  const tokens = useMemo(() => tokenize(script), [script]);
  const order = useMemo(() => hideOrder(script, tokens), [script, tokens]);
  const hidden = useMemo(() => hiddenAt(order, level), [order, level]);
  const marks = useMemo(() => new Set(peeked), [peeked]);
  const weak = useMemo(() => weakLines(tokens, peeked), [tokens, peeked]);
  // words peeked this round: shown until the round changes
  const [shown, setShown] = useState<{ level: number; words: Set<number> }>({ level, words: new Set() });
  const open = shown.level === level ? shown.words : new Set<number>();
  const current = LEVELS[level];

  const go = (next: number) => change((now) => ({ ...now, level: Math.min(LAST_LEVEL, Math.max(0, next)) }));
  const peek = (index: number) => {
    setShown((s) => ({ level, words: new Set(s.level === level ? s.words : []).add(index) }));
    change((now) => (now.peeked.includes(index) ? now : { ...now, peeked: [...now.peeked, index] }));
  };

  return (
    // phones: controls, then the script, then the extras; wide screens: controls and extras on the left
    <div className="grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
      <div className="grid content-start gap-6 lg:col-start-1 lg:row-start-1">
        <div className="flex items-center justify-between gap-4 border-b pb-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Script</p>
            <p className="text-lg leading-snug"><span className="font-semibold tabular-nums">{countWords(script)}</span> words</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button type="button" variant="outline" onClick={onEdit} className="h-10"><Pencil /> Edit</Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => save(null)} aria-label="Remove script" title="Remove script" className="size-10"><X /></Button>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Round {level + 1} of {LEVELS.length}</p>
          <p aria-hidden="true" className="mt-1 text-[clamp(3.5rem,10vw,6rem)] leading-[0.9] font-black tracking-[-0.04em] text-(--brand) tabular-nums">{current.short}</p>
          <p role="status" className="mt-2 text-xl font-semibold">{current.label}</p>
          <ol aria-hidden="true" className="mt-4 grid grid-cols-6 gap-1">
            {LEVELS.map((l, i) => <li key={l.label} className={cn("h-1.5 rounded-full", i <= level ? "bg-(--brand)" : "bg-foreground/15")} />)}
          </ol>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="lg" className="h-12 border-foreground/30! px-5" disabled={level === 0} onClick={() => go(level - 1)}>
            <ArrowLeft /> Back a level
          </Button>
          {level < LAST_LEVEL ? (
            <Button type="button" size="lg" className="h-12 px-6" data-sound="tick" onClick={() => go(level + 1)}>Next round <ArrowRight /></Button>
          ) : (
            <Button type="button" size="lg" className="h-12 px-6" onClick={() => go(0)}><RotateCcw /> Start again</Button>
          )}
        </div>
        <p className="text-muted-foreground">Say it out loud. Tap a hidden word to peek.</p>
      </div>

      <div className="grid content-start gap-6 lg:col-start-1 lg:row-start-2">
        <section aria-labelledby="weak-lines" className="border-t border-foreground pt-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="weak-lines" className="text-xl font-semibold">Lines to work on</h2>
            {peeked.length > 0 && (
              <Button type="button" variant="ghost" className="h-10" onClick={() => change((now) => ({ ...now, peeked: [] }))}><Eraser /> Clear marks</Button>
            )}
          </div>
          {weak.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Nothing yet. Words you peek at are marked, and their lines show up here.</p>
          ) : (
            <ol className="mt-3 grid gap-3">
              {weak.map((line) => (
                <li key={line.text} className="grid gap-0.5">
                  <span className="text-sm font-medium text-muted-foreground tabular-nums">{line.peeks} {line.peeks === 1 ? "peek" : "peeks"}</span>
                  <span className="leading-snug">{line.text}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="final-take" className="rounded-lg border p-5">
          <h2 id="final-take" className="text-xl font-semibold">Final take <span className="font-normal text-muted-foreground">(optional)</span></h2>
          <p className="mt-1 text-muted-foreground">Say it from memory on Record. We compare it with your script and show the words you skipped. Needs an account.</p>
          <Link href="/record?memorize=1" prefetch={false} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-4 h-12 border-foreground/30! px-5")}>
            <Mic /> Record a final take
          </Link>
        </section>
      </div>

      <div className="min-w-0 max-lg:row-start-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 className="sr-only">Your script, {current.label.toLowerCase()}</h2>
        <p className="text-xl leading-[2.1] break-words whitespace-pre-line sm:text-2xl sm:leading-[2]">
          {tokens.map((t, i) => {
            if (t.type === "space") return <span key={i}>{t.text}</span>;
            const marked = marks.has(t.index);
            if (!hidden.has(t.index) || open.has(t.index)) {
              return <span key={i}>{t.before}<span className={cn(marked && "rounded bg-primary/15 px-0.5 box-decoration-clone")}>{t.core}</span>{t.after}</span>;
            }
            const letter = hint(t.core, level);
            return (
              <span key={i}>
                {t.before}
                <button type="button" onClick={() => peek(t.index)} data-sound="tick"
                  aria-label={letter ? `Hidden word starting with ${letter}. Peek` : "Hidden word. Peek"}
                  style={{ width: `${Math.min(8, Math.max(1.6, [...t.core].length * 0.58))}em` }}
                  className={cn("inline-block h-[1.15em] translate-y-[0.12em] rounded-sm border-b-2 border-foreground/45 text-left align-baseline leading-none text-muted-foreground hover:border-primary hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    marked && "border-primary bg-primary/10")}>
                  {letter}
                </button>
                {t.after}
              </span>
            );
          })}
        </p>
      </div>
    </div>
  );
}
