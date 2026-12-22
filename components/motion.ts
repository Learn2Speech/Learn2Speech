// Small motion helpers shared by the lists, tabs and the tutorial. Browser only. All use the Web Animations API, start
// from where things are right now (so pressing twice quickly never jumps), and do nothing with reduced motion.
import { useEffect, useLayoutEffect, useRef } from "react";

export const EASE = "cubic-bezier(0.23, 1, 0.32, 1)"; // the house ease (globals.css)
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Going forward, new content comes in from the right; going back, from the left.
export function slideIn(el: Element | null, direction: 1 | -1) {
  if (!el || reducedMotion()) return;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ transform: `translateX(${direction * 28}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: EASE });
}

// Tabs and menus: the highlight slides from the old choice to the new one. Give the group `ref`, the chosen item
// data-on="true", and put <span ref={pill}> inside the group (see components/ui/segments.tsx). Standing still, the item
// colours itself; the pill only exists while it moves, so a resize can never leave it in the wrong place.
export function useSlidingPill<G extends HTMLElement>(value: string) {
  const ref = useRef<G>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef<Element | null>(null);
  const running = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const group = ref.current, moving = pill.current;
    if (!group || !moving) return;
    const next = group.querySelector('[data-on="true"]');
    const from = running.current ? moving.getBoundingClientRect() : last.current?.getBoundingClientRect();
    const stop = () => { running.current?.cancel(); running.current = null; delete group.dataset.sliding; };
    const same = next === last.current;
    last.current = next;
    if (same) return;
    stop();
    const to = next?.getBoundingClientRect();
    if (!from?.width || !to?.width || reducedMotion()) return;
    const base = group.getBoundingClientRect();
    // width as well as position, so a short label's pill grows into a long one without its round ends stretching
    const box = (r: DOMRect) => ({ transform: `translate(${r.x - base.x}px, ${r.y - base.y}px)`, width: `${r.width}px`, height: `${r.height}px`, opacity: 1 });
    group.dataset.sliding = "";
    running.current = moving.animate([box(from), box(to)], { duration: 260, easing: EASE });
    running.current.onfinish = stop;
  }, [value]);
  useEffect(() => () => running.current?.cancel(), []);
  return { ref, pill };
}

// Lists: when `trigger` changes, rows that moved glide from their old place to the new one, and new rows fade in.
// Each row needs data-row="<id>", and the list must be `relative`: rows are measured from its top, also while it slides.
export function useMovingRows<L extends HTMLElement>(trigger: string) {
  const ref = useRef<L>(null);
  const places = useRef(new Map<string, number>());
  const lastTrigger = useRef(trigger);
  useLayoutEffect(() => {
    const before = places.current;
    const animate = lastTrigger.current !== trigger && before.size > 0 && !reducedMotion();
    lastTrigger.current = trigger;
    places.current = new Map();
    for (const row of ref.current?.querySelectorAll<HTMLElement>("[data-row]") ?? []) {
      const id = row.dataset.row!;
      const top = row.offsetTop;
      places.current.set(id, top);
      if (!animate) continue;
      const old = before.get(id);
      const shift = old === undefined ? 0 : old + new DOMMatrix(getComputedStyle(row).transform).m42 - top;
      if (old !== undefined && !shift) continue;
      row.getAnimations().forEach((a) => a.cancel());
      row.animate(old === undefined ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 280, easing: EASE });
    }
  });
  return ref;
}
