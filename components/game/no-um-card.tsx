"use client"; // draws the card on a canvas in the browser
// The No-um game's share card: the seconds survived and why, never a transcript. The topic only if its box is
// ticked. Made in the browser; nothing is uploaded. Drawing helpers are shared with the results share card.
import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { downloadFile, drawBrand, wrap } from "@/components/results/share-card";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cardText, type Ending } from "@/lib/game/no-um";
import { CARD_SIZES, CARD_THEMES } from "@/lib/share-card/card";
import { cn } from "@/lib/utils";

function drawCard(canvas: HTMLCanvasElement, family: string, { headline, value, unit }: ReturnType<typeof cardText>, topic: string | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = CARD_THEMES[document.documentElement.classList.contains("dark") ? "dark" : "light"];
  const { width, height } = CARD_SIZES.square;
  const pad = 96;
  const font = (weight: number, px: number) => `${weight} ${px}px ${family}`;
  canvas.width = width;
  canvas.height = height;
  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, width, height);
  drawBrand(ctx, pad, pad, font(600, 48), c);
  let y = 260;
  ctx.font = font(700, 60);
  ctx.fillStyle = c.ink;
  for (const line of wrap(ctx, headline, width - pad * 2, 2)) { ctx.fillText(line, pad, y); y += 72; }
  ctx.font = font(700, 320);
  ctx.fillStyle = c.mark;
  ctx.fillText(value, pad, 700);
  ctx.font = font(500, 48);
  ctx.fillStyle = c.ink;
  ctx.fillText(`${unit} in the No-um game`, pad, 780);
  if (topic) {
    ctx.font = font(500, 32);
    ctx.fillStyle = c.muted;
    wrap(ctx, topic, width - pad * 2, 2).forEach((line, i) => ctx.fillText(line, pad, 850 + i * 44));
  }
  ctx.font = font(500, 30);
  ctx.fillStyle = c.muted;
  ctx.fillText(new Date().toLocaleDateString(undefined, { dateStyle: "medium" }), pad, height - pad);
  ctx.textAlign = "right";
  ctx.fillText(window.location.host, width - pad, height - pad);
  ctx.textAlign = "left";
}

export default function NoUmCard({ ending, topic, onClose }: { ending: Ending; topic: string; onClose: () => void }) {
  const [withTopic, setWithTopic] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [note, setNote] = useState("");
  // a state (not a ref): the popup mounts its contents a moment after opening
  const [canvasEl, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const { headline, value, unit } = cardText(ending);

  useEffect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    let cancelled = false;
    (async () => {
      const family = getComputedStyle(document.documentElement).getPropertyValue("--font-lexend").trim() || "sans-serif";
      await Promise.all([document.fonts.load(`700 100px ${family}`), document.fonts.load(`500 40px ${family}`)]).catch(() => {});
      if (cancelled) return;
      drawCard(canvas, family, { headline, value, unit }, withTopic ? topic : null);
      const test = new File([""], "card.png", { type: "image/png" });
      setCanShare(typeof navigator.canShare === "function" && navigator.canShare({ files: [test] }));
    })();
    return () => { cancelled = true; };
  }, [canvasEl, headline, value, unit, topic, withTopic]);

  async function save(share: boolean) {
    const blob = canvasEl && await new Promise<Blob | null>((resolve) => canvasEl.toBlob(resolve, "image/png"));
    if (!blob) return setNote("Couldn't make the picture. Please try again.");
    const file = new File([blob], "no-um-result.png", { type: "image/png" });
    if (share) {
      try {
        await navigator.share({ files: [file], title: "My No-um game result" });
        return setNote("");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // closed the share sheet
      }
    }
    downloadFile(file);
    setNote("Saved to your downloads.");
  }

  return (
    <Dialog open onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent showCloseButton={false} className={cn(DIALOG_CLASS, "max-h-[calc(100dvh-2rem)] overflow-y-auto")}>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Share your result</DialogTitle>
          <DialogDescription className="text-base">Made on your device: nothing is uploaded, and none of your words are on it except the filler.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center rounded-[1.25rem] bg-accent p-3">
          <canvas ref={setCanvas} role="img" aria-label={`Preview of the card: ${headline}. ${value} ${unit}.`} className="h-auto w-full max-w-64 rounded-xl" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={withTopic} onChange={(e) => setWithTopic(e.target.checked)} className="size-4 accent-(--primary)" />
          Also show the topic
        </label>
        <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">{note}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button variant="ghost" onClick={onClose} className="h-12 px-4 text-base sm:mr-auto">Close</Button>
          {canShare && <Button variant="outline" onClick={() => save(false)} className="h-12 px-5 text-base"><Download aria-hidden="true" /> Download</Button>}
          <Button onClick={() => save(canShare)} className="h-12 px-6 text-base">
            {canShare ? <><Share2 aria-hidden="true" /> Share</> : <><Download aria-hidden="true" /> Download picture</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
