"use client"; // draws the card on a canvas in the browser
// "Share card": a picture of this take's headline numbers (lib/share-card/card.ts decides what's on it) to
// download or share. Made entirely in the browser: nothing is uploaded and there's no public link to the
// card or the recording. Square for feeds, Story for stories; light or dark; the app's Archivo font and
// colours are drawn into the picture itself. The name and topic are only added if their boxes are ticked.
// Share uses the phone's or browser's share sheet (Web Share API) where it can send files; otherwise only
// Download is offered.
import { useEffect, useMemo, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import type { SpeechMetrics } from "@/lib/metrics/types";
import type { PaceRange } from "@/lib/topic/speech-types";
import { CARD_SIZES, CARD_THEMES, cardContent, cardFileName, type CardContent, type CardSize, type CardTheme, type Compare } from "@/lib/share-card/card";
import { cn } from "@/lib/utils";

type Props = {
  metrics: SpeechMetrics;
  durationMs: number;
  pace?: PaceRange;
  previous?: Compare;
  name: string;
  topic: string | null;
  createdAt: string;
};

export default function ShareCardButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="border-foreground/30!">
        <Share2 /> Share card
      </Button>
      {open && <ShareCardDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareCardDialog({ metrics, durationMs, pace, previous = null, name, topic, createdAt, onClose }: Props & { onClose: () => void }) {
  const content = useMemo(() => cardContent(metrics, durationMs, pace, previous), [metrics, durationMs, pace, previous]);
  const [size, setSize] = useState<CardSize>("square");
  const [theme, setTheme] = useState<CardTheme>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light");
  const [withName, setWithName] = useState(false);
  const [withTopic, setWithTopic] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [note, setNote] = useState("");
  // a state (not a ref): the popup mounts its contents a moment after opening, and drawing must wait for it
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  // draw (again) whenever a choice changes, once the font is ready
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = canvasEl;
      if (!canvas) return;
      const family = getComputedStyle(document.documentElement).getPropertyValue("--font-archivo").trim() || "sans-serif";
      await Promise.all([document.fonts.load(`900 100px ${family}`), document.fonts.load(`600 40px ${family}`)]).catch(() => {});
      if (cancelled) return;
      drawCard(canvas, content, {
        size, theme, family,
        title: [withName ? name : null, withTopic ? topic : null].filter(Boolean).join(" · ") || null,
        date: new Date(createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }),
        site: window.location.host,
      });
      // a test file, to ask whether this browser can share pictures (most phones yes, most desktops no)
      const test = new File([""], "card.png", { type: "image/png" });
      setCanShareFiles(typeof navigator.canShare === "function" && navigator.canShare({ files: [test] }));
    })();
    return () => { cancelled = true; };
  }, [canvasEl, content, size, theme, withName, withTopic, name, topic, createdAt]);

  async function picture(): Promise<File | null> {
    const canvas = canvasEl;
    if (!canvas) return null;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new File([blob], cardFileName(withName ? name : null), { type: "image/png" }) : null;
  }

  async function download() {
    const file = await picture();
    if (!file) return setNote("Couldn't make the picture. Please try again.");
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote("Saved to your downloads.");
  }

  async function share() {
    const file = await picture();
    if (!file) return setNote("Couldn't make the picture. Please try again.");
    try {
      await navigator.share({ files: [file], title: "My Learn2Speech practice" });
      setNote("");
    } catch (err) {
      // closing the share sheet isn't an error; anything else falls back to saving the picture
      if (err instanceof DOMException && err.name === "AbortError") return;
      await download();
    }
  }

  const alt = [content.headline, ...content.stats.map((s) => `${s.value} ${s.unit}`), content.length && `${content.length} long`].filter(Boolean).join(". ");

  return (
    <Dialog open onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent showCloseButton={false} className={cn(DIALOG_CLASS, "max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl")}>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Share your result</DialogTitle>
          <DialogDescription className="text-base">
            A picture of your numbers. It&apos;s made on your device: nothing is uploaded, and it never includes your words or audio.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="flex justify-center rounded-lg border bg-secondary p-3">
            <canvas ref={setCanvasEl} role="img" aria-label={`Preview of the card: ${alt}`}
              className={cn("h-auto rounded-md shadow-sm", size === "story" ? "max-h-[50vh] w-auto max-w-full" : "w-full max-w-64 sm:max-w-sm")} />
          </div>
          <div className="flex flex-wrap content-start gap-x-6 gap-y-5">
            <Choice label="Size" value={size} onChange={setSize} options={[["square", CARD_SIZES.square.label], ["story", CARD_SIZES.story.label]]} />
            <Choice label="Look" value={theme} onChange={setTheme} options={[["light", "Light"], ["dark", "Dark"]]} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Also show (off by default)</legend>
              <Check checked={withName} onChange={setWithName}>The recording&apos;s name</Check>
              {topic && <Check checked={withTopic} onChange={setWithTopic}>The topic</Check>}
            </fieldset>
          </div>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">{note}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button type="button" variant="ghost" onClick={onClose} className="h-12 px-4 text-base sm:mr-auto">Close</Button>
          {canShareFiles && (
            <Button type="button" variant="outline" onClick={download} className="h-12 border-foreground/30! px-5 text-base"><Download /> Download</Button>
          )}
          {canShareFiles ? (
            <Button type="button" onClick={share} className="h-12 px-6 text-base"><Share2 /> Share</Button>
          ) : (
            <Button type="button" onClick={download} className="h-12 px-6 text-base"><Download /> Download picture</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// a two-way segmented choice in the app's switch style
function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div>
      <p className="text-sm font-medium" id={`card-${label}`}>{label}</p>
      <div role="group" aria-labelledby={`card-${label}`} className="mt-2 inline-flex rounded-lg border bg-secondary p-1">
        {options.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
            className={cn("h-9 rounded-md px-3 text-sm font-medium sm:px-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              value === key ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-(--primary)" />
      {children}
    </label>
  );
}

// --- drawing -------------------------------------------------------------------------------------------------

type DrawOptions = { size: CardSize; theme: CardTheme; family: string; title: string | null; date: string; site: string };

// splits text into lines that fit `width` at the current font (at most maxLines; the last one gets "…")
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

// the logo bubble (components/brand/logo.tsx), drawn at height `h`
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, mark: string, background: string) {
  const s = h / 360;
  ctx.fillStyle = mark;
  roundRect(ctx, x, y, 440 * s, 300 * s, 80 * s);
  ctx.beginPath();
  ctx.moveTo(x + 180 * s, y + 299 * s); ctx.lineTo(x + 180 * s, y + 360 * s); ctx.lineTo(x + 240 * s, y + 299 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = background;
  for (const [bx, by, bh] of [[140, 110, 60], [184, 80, 120], [228, 50, 180], [272, 90, 100], [316, 120, 40]]) {
    roundRect(ctx, x + bx * s, y + by * s, 24 * s, bh * s, 12 * s);
  }
}

function drawCard(canvas: HTMLCanvasElement, content: CardContent, o: DrawOptions) {
  const { width, height } = CARD_SIZES[o.size];
  const c = CARD_THEMES[o.theme];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const story = o.size === "story";
  const pad = 96;
  const inner = width - pad * 2;
  const font = (weight: number, px: number) => `${weight} ${px}px ${o.family}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, width, height);

  // logo and name
  let y = story ? 180 : pad;
  drawMark(ctx, pad, y, 64, c.mark, c.background);
  ctx.font = font(600, 48);
  ctx.fillStyle = c.ink;
  const wordX = pad + 64 * (440 / 360) + 20;
  ctx.fillText("Learn", wordX, y + 46);
  let wx = wordX + ctx.measureText("Learn").width;
  ctx.fillStyle = c.orange; ctx.fillText("2", wx, y + 46);
  wx += ctx.measureText("2").width;
  ctx.fillStyle = c.ink; ctx.fillText("Speech", wx, y + 46);
  y += 64 + (story ? 120 : 64);

  // optional name / topic (only when ticked)
  if (o.title) {
    ctx.font = font(500, 34);
    ctx.fillStyle = c.muted;
    for (const line of wrap(ctx, o.title, inner, 2)) { ctx.fillText(line, pad, y + 34); y += 46; }
    y += 18;
  }

  // the positive line
  const headPx = story ? 76 : 64;
  ctx.font = font(700, headPx);
  ctx.fillStyle = c.ink;
  for (const line of wrap(ctx, content.headline, inner, 3)) { ctx.fillText(line, pad, y + headPx); y += headPx * 1.12; }
  y += story ? 90 : 48;

  // an ink rule (as each section in the app opens with), then the three numbers:
  // columns on the square card, stacked on the story
  const drawStat = (stat: (typeof content.stats)[number], x: number, top: number, numberPx: number) => {
    ctx.font = font(900, numberPx);
    ctx.fillStyle = c.mark;
    ctx.fillText(stat.value, x, top + numberPx * 0.82);
    ctx.font = font(500, story ? 40 : 32);
    ctx.fillStyle = c.ink;
    ctx.fillText(stat.unit, x, top + numberPx * 0.82 + (story ? 62 : 50));
    if (stat.note) {
      ctx.font = font(600, story ? 34 : 28);
      ctx.fillStyle = c.mark;
      ctx.fillText(stat.note, x, top + numberPx * 0.82 + (story ? 112 : 92));
    }
  };
  // one number size for all three, shrunk until the widest leaves a clear gap before the next column
  const col = story ? inner : inner / 3;
  let numberPx = story ? 200 : 132;
  ctx.font = font(900, numberPx);
  const widest = Math.max(...content.stats.map((s) => ctx.measureText(s.value).width));
  if (widest > col - 88) numberPx = Math.floor((numberPx * (col - 88)) / widest);
  // sit the numbers low, just above the footer, so the square card has no empty band
  // stories keep clear of the top and bottom edges, where apps lay their own buttons over the picture
  const footY = height - (story ? 220 : pad);
  const footTop = footY - 60;
  const block = story ? 3 * 360 : numberPx * 0.82 + 92 + 28;
  y = Math.max(y, footTop - (story ? 40 : 64) - block - (story ? 70 : 52) - 3);
  ctx.fillStyle = c.ink;
  ctx.fillRect(pad, y, inner, 3);
  y += story ? 70 : 52;
  if (story) {
    // a long name, topic or headline leaves less room: tighten the rows (and the numbers) to fit
    const step = Math.min(360, (footTop - 40 - y) / 3);
    numberPx = Math.min(numberPx, Math.floor((step - 140) / 0.82));
    for (const stat of content.stats) { drawStat(stat, pad, y, numberPx); y += step; }
  } else {
    content.stats.forEach((stat, i) => drawStat(stat, pad + col * i, y, numberPx));
  }

  // footer: length, date and where it's from
  ctx.fillStyle = c.rule;
  ctx.fillRect(pad, footY - 60, inner, 2);
  ctx.font = font(500, 30);
  ctx.fillStyle = c.muted;
  ctx.fillText([content.length && `${content.length} practice run`, o.date].filter(Boolean).join(" · "), pad, footY);
  ctx.textAlign = "right";
  ctx.fillText(o.site, width - pad, footY);
  ctx.textAlign = "left";
}
