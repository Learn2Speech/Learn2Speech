// How a time card looks. Each one has its own shape as well as its colour (circle, triangle, stop-sign), and is
// always shown with its word, so nothing depends on telling colours apart. Used on /timer and in Impromptu.
import type { Card } from "@/lib/timer/signals";
import { cn } from "@/lib/utils";

// the card's colour as a background, with the text colour that reads on it
export const CARD_FILL: Record<Card, string> = {
  green: "bg-signal-green text-white",
  yellow: "bg-signal-yellow text-signal-ink",
  red: "bg-signal-red text-white",
};

const SHAPES: Record<Card, React.ReactNode> = {
  green: <circle cx="12" cy="12" r="10" />,
  yellow: <path d="M12 2 23 21H1Z" />,
  red: <path d="M7.5 1.5h9L22.5 7.5v9l-6 6h-9l-6-6v-9Z" />,
};

// takes the colour of the text around it
export function CardShape({ card, className }: { card: Card; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("shrink-0 fill-current", className)}>{SHAPES[card]}</svg>;
}

// the small card on the Impromptu dial; the white ring keeps it apart from the teal and the red behind it
export function CardBadge({ card, word }: { card: Card; word: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-2 ring-white", CARD_FILL[card])}>
      <CardShape card={card} className="size-3.5" /> {word}
    </span>
  );
}
