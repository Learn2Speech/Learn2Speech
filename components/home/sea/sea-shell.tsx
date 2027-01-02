"use client"; // moves the walk, runs the 3D scene
// The home page's frame: six stops you travel sideways (wheel, drag, swipe, arrow keys, the rail), with the living sea
// behind the words, or the same six as one ordinary page ("Read all at once"). The words are normal HTML from
// app/(app)/page.tsx; this only places and moves them, so everything works before, and without, the 3D scene.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { ArrowLeft, ArrowRight, AlignLeft, Waves } from "lucide-react";
import { reducedMotion } from "@/components/motion";
import { playSound } from "@/components/ui-sounds";
import { SeaContext } from "@/components/home/sea/context";
import type { SeaWorld } from "@/components/home/sea/scene/world";
import Still from "@/components/home/sea/still";
import { setHomeView, useHomeView } from "@/components/home/sea/view";
import { ease, progressAt, rests, settleAt, WALK_MS, wordsShown, type Stop } from "@/lib/home/walk";

const NIGHT_FROM = 2.5; // from here on the scene is dark in both themes (scene/moods.ts), so the words turn light
const CARD_STOP = 1;
// keys and drags belong to these first
const OWN_KEYS = "input, textarea, select, [contenteditable], [role=menu], [role=menuitem], [role=dialog], [role=slider]";

export type StopName = { id: string; name: string };

export default function SeaShell({ stops, children }: { stops: StopName[]; children: React.ReactNode }) {
  const view = useHomeView();
  const walking = view === "walk";
  const { resolvedTheme } = useTheme();
  const darkTheme = view !== null && resolvedTheme === "dark"; // view is null until the page has hydrated, like the server's HTML
  const root = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null);
  const world = useRef<SeaWorld | null>(null);
  const card = useRef<HTMLElement | null>(null);
  const progress = useRef(0), gatherAgain = useRef<ReturnType<typeof setTimeout>>(undefined), holding = useRef(false);
  const dark = useRef(false);
  const travel = useRef<{ go: (to: number, instant?: boolean) => void }>({ go: () => {} });
  const [at, setAt] = useState(0);
  const [night, setNight] = useState(false);
  const [live, setLive] = useState(false);
  const toned = darkTheme || (walking && night);

  // the particles gather round the card only while you're at its stop
  const placeCard = useCallback(() => {
    const el = card.current, sky = canvas.current;
    if (!world.current || !sky) return;
    const near = document.documentElement.dataset.home === "walk" && Math.abs(progress.current - CARD_STOP) < 0.3;
    const box = el?.getBoundingClientRect(), base = sky.getBoundingClientRect();
    const seen = near && !!box?.width && !holding.current;
    world.current.card(box?.width ? { x: box.x - base.x, y: box.y - base.y, width: box.width, height: box.height } : null, seen ? 1 : 0);
  }, []);

  const sea = useMemo(() => ({
    walking,
    alive: () => !!world.current && document.documentElement.dataset.home === "walk",
    excite: (amount: number) => world.current?.excite(amount),
    setCard: (el: HTMLElement | null) => { card.current = el; placeCard(); },
    regather: () => {
      clearTimeout(gatherAgain.current);
      holding.current = true; placeCard(); world.current?.excite(0.9);
      gatherAgain.current = setTimeout(() => { holding.current = false; placeCard(); }, 260);
    },
  }), [walking, placeCard]);

  // the layout hangs on <html data-home> (sea.css). The inline script in page.tsx already set it on a fresh load.
  useLayoutEffect(() => {
    if (!view) return;
    document.documentElement.dataset.home = view;
    return () => { delete document.documentElement.dataset.home; };
  }, [view]);

  // the top bar floats over the sea, so it takes the sea's light or dark too
  useEffect(() => {
    dark.current = darkTheme;
    world.current?.theme(darkTheme);
    const bar = document.querySelector("body > header");
    bar?.classList.toggle("dark", toned);
    return () => bar?.classList.remove("dark");
  }, [darkTheme, toned]);

  // ---- the walk ----
  useEffect(() => {
    const el = track.current, box = root.current;
    if (!walking || !el || !box) return;
    const sections = Array.from(el.querySelectorAll<HTMLElement>("[data-stop]"));
    const words = sections.map((s) => s.firstElementChild as HTMLElement);
    let places: Stop[] = [], rest: number[] = [], width = 1;
    let left = 0, target = 0, frame = 0, last = 0, arrived = 0;
    let glide: { from: number; to: number; start: number; ms: number } | null = null;
    let idle: ReturnType<typeof setTimeout>, home = 0;

    const paint = () => {
      el.scrollLeft = left;
      const p = progressAt(left, rest);
      progress.current = p;
      box.style.setProperty("--p", p.toFixed(4));
      words.forEach((w, i) => { const s = wordsShown(left, places[i], width); w.style.opacity = s.toFixed(3); w.style.pointerEvents = s < 0.5 ? "none" : ""; });
      world.current?.travel(p);
      placeCard();
      setAt(Math.round(p));
      setNight(p > NIGHT_FROM);
    };
    const settled = () => {
      home = Math.round(progressAt(left, rest));
      arrived = performance.now();
      const id = sections[home].id, hash = home === 0 ? "" : `#${id}`;
      // "#today" points inside a stop: leave it while you're there
      const inside = location.hash && document.getElementById(location.hash.slice(1));
      if (location.hash !== hash && !(inside && inside !== sections[home] && sections[home].contains(inside))) history.replaceState(null, "", location.pathname + location.search + hash);
    };
    const step = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (glide) {
        const t = Math.min(1, (now - glide.start) / glide.ms);
        left = target = glide.from + (glide.to - glide.from) * ease(t);
        if (t === 1) { glide = null; paint(); settled(); return; }
      } else {
        left += (target - left) * (1 - Math.exp(-dt * 12));
        if (Math.abs(target - left) < 0.5) left = target;
      }
      paint();
      if (glide || left !== target) run();
    };
    const run = () => { if (!frame) { if (!last || performance.now() - last > 60) last = performance.now(); frame = requestAnimationFrame(step); } };
    const go = (to: number, instant = false) => {
      clearTimeout(idle);
      const i = Math.max(0, Math.min(sections.length - 1, to));
      if (instant || reducedMotion()) { glide = null; left = target = rest[i]; paint(); settled(); return; }
      if (Math.abs(rest[i] - left) < 1) { glide = null; target = left; settled(); return; }
      const far = Math.abs(rest[i] - left) / (width * 1.6);
      glide = { from: left, to: rest[i], start: performance.now(), ms: Math.max(380, Math.min(WALK_MS, 420 + far * 620)) };
      run();
    };
    travel.current.go = go;
    const settle = () => go(settleAt(progressAt(target, rest), home, sections.length));
    const push = (by: number, wait: number) => {
      glide = null;
      target = Math.max(0, Math.min(rest[rest.length - 1], target + by));
      clearTimeout(idle); idle = setTimeout(settle, wait);
      run();
    };

    const measure = () => {
      width = el.clientWidth;
      // the award strip above the top bar is taller when its words wrap
      box.style.setProperty("--sea-award", `${document.querySelector("body > header")?.previousElementSibling?.getBoundingClientRect().height ?? 40}px`);
      const keep = glide ? rest.indexOf(glide.to) : home;
      places = sections.map((s) => ({ start: s.offsetLeft, width: s.offsetWidth }));
      rest = rests(places, width);
      go(Math.max(0, keep), true);
    };

    // can this scroll further by itself? then it goes first
    const canScroll = (from: EventTarget | null, by: number) => {
      for (let n = from as HTMLElement | null; n && n !== el; n = n.parentElement) {
        if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY) && (by > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 2)) return true;
      }
      return false;
    };
    // at the last stop, down goes on to the footer; coming back up from the footer comes first
    const leaves = (by: number) => window.scrollY > 2 || (by > 0 && home === sections.length - 1 && !glide && left >= rest[rest.length - 1] - 1 && performance.now() - arrived > 350);

    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return; // zoom stays zoom
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const by = (sideways ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
      if (!sideways && (leaves(by) || canScroll(e.target, by))) return;
      e.preventDefault();
      if (glide && performance.now() - glide.start < glide.ms * 0.8) return; // the tail of a flick doesn't push past a stop
      push(Math.max(-260, Math.min(260, by)) * (Math.abs(by) >= 90 ? 2.6 : 1.7), 130);
    };

    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.target as HTMLElement).closest?.(OWN_KEYS) || document.querySelector("[role=dialog]")) return;
      const now = glide ? rest.indexOf(glide.to) : home;
      const to = { ArrowRight: now + 1, ArrowLeft: now - 1, PageDown: now + 1, PageUp: now - 1, Home: 0, End: sections.length - 1 }[e.key];
      if (to === undefined) return;
      const paged = e.key.startsWith("Page");
      if (paged && (window.scrollY > 2 || to >= sections.length)) return;
      e.preventDefault();
      go(to);
    };

    // drag with the mouse or a finger. A swipe up or down walks too, unless what's under it can scroll.
    let drag: { x: number; y: number; on: "no" | "x" | "y"; from: number; lastX: number; speed: number; time: number; target: EventTarget | null } | null = null;
    const begin = (x: number, y: number, t: EventTarget | null) => { drag = (t as HTMLElement).closest(OWN_KEYS) ? null : { x, y, on: "no", from: target, lastX: x, speed: 0, time: performance.now(), target: t }; };
    const move = (x: number, y: number, touch: boolean): boolean => {
      if (!drag) return false;
      const dx = x - drag.x, dy = y - drag.y;
      if (drag.on === "no") {
        if (Math.hypot(dx, dy) < 7) return false;
        if (Math.abs(dx) >= Math.abs(dy)) drag.on = "x";
        else if (touch && !leaves(-dy) && !canScroll(drag.target, -dy) && !(home === 0 && dy > 0)) drag.on = "y";
        else { drag = null; return false; }
        clearTimeout(idle); glide = null; drag.from = left;
        box.dataset.dragging = "";
      }
      const along = drag.on === "x" ? x : y, now = performance.now();
      const startAt = drag.on === "x" ? drag.x : drag.y;
      drag.speed = drag.speed * 0.6 + ((drag.lastX - along) / Math.max(1, now - drag.time)) * 0.4;
      if (drag.lastX === drag.x) drag.speed = 0;
      drag.lastX = along; drag.time = now;
      target = Math.max(0, Math.min(rest[rest.length - 1], drag.from + (startAt - along) * 1.5));
      run();
      return true;
    };
    const end = () => {
      const was = drag; drag = null;
      delete box.dataset.dragging;
      if (!was || was.on === "no") return false;
      target = Math.max(0, Math.min(rest[rest.length - 1], target + was.speed * 260));
      settle();
      return true;
    };
    const down = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button === 0 && !(e.target as HTMLElement).closest("p, h1, h2, h3, dd, dt, li")) begin(e.clientX, e.clientY, e.target); };
    const mouse = (e: PointerEvent) => { if (e.pointerType === "mouse" && drag && move(e.clientX, e.clientY, false)) e.preventDefault(); };
    const swallow = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    const up = (e: PointerEvent) => { if (e.pointerType !== "mouse" || !end()) return; window.addEventListener("click", swallow, { capture: true, once: true }); setTimeout(() => window.removeEventListener("click", swallow, true), 0); };
    const tStart = (e: TouchEvent) => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); else drag = null; };
    const tMove = (e: TouchEvent) => { if (e.touches.length === 1 && move(e.touches[0].clientX, e.touches[0].clientY, true) && e.cancelable) e.preventDefault(); };

    // Tab into a stop that's out of view: walk there
    const focus = (e: FocusEvent) => { const i = sections.findIndex((s) => s.contains(e.target as Node)); if (i >= 0 && i !== (glide ? rest.indexOf(glide.to) : home)) go(i); };
    // the browser moved the track itself (find in page, focus): take it from there
    const moved = () => { if (!glide && !frame && Math.abs(el.scrollLeft - left) > 2) { left = target = el.scrollLeft; go(Math.round(progressAt(left, rest))); } };
    const hashed = () => {
      const spot = location.hash && document.getElementById(location.hash.slice(1));
      const i = spot ? sections.findIndex((s) => s.contains(spot)) : -1;
      if (i >= 0) go(i);
      return i;
    };
    const scrolled = () => document.documentElement.toggleAttribute("data-scrolled", window.scrollY > 8);

    const spot = location.hash && document.getElementById(location.hash.slice(1));
    home = Math.max(0, spot ? sections.findIndex((s) => s.contains(spot)) : 0);
    window.scrollTo(0, 0);
    measure(); scrolled();
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", mouse);
    window.addEventListener("pointerup", up);
    box.addEventListener("touchstart", tStart, { passive: true });
    box.addEventListener("touchmove", tMove, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", end);
    el.addEventListener("focusin", focus);
    el.addEventListener("scroll", moved);
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", hashed);
    window.addEventListener("scroll", scrolled, { passive: true });
    const way = travel.current;
    return () => {
      cancelAnimationFrame(frame); clearTimeout(idle);
      sizes.disconnect();
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", mouse);
      window.removeEventListener("pointerup", up);
      box.removeEventListener("touchstart", tStart);
      box.removeEventListener("touchmove", tMove);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", end);
      el.removeEventListener("focusin", focus);
      el.removeEventListener("scroll", moved);
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", hashed);
      window.removeEventListener("scroll", scrolled);
      document.documentElement.removeAttribute("data-scrolled");
      delete box.dataset.dragging;
      words.forEach((w) => { w.style.opacity = ""; w.style.pointerEvents = ""; });
      way.go = () => {};
      progress.current = 0;
      world.current?.travel(0);
      placeCard();
    };
  }, [walking, placeCard]);

  // ---- the 3D scene: fetched once the page is ready and the browser has a quiet moment ----
  useEffect(() => {
    const el = canvas.current, box = root.current;
    if (!el || !box) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    let over = false, seen = true, quiet = 0;
    const stop = () => { world.current?.dispose(); world.current = null; el.replaceChildren(); setLive(false); };
    const start = async () => {
      if (over || calm.matches || saving || world.current) return;
      try {
        // no WebGL 2: don't even download the scene
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) return;
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        const { createSea } = await import("@/components/home/sea/scene/world");
        if (over || calm.matches || world.current) return;
        // a new canvas each time: one that has been handed back can't be used again
        const sheet = document.createElement("canvas");
        el.replaceChildren(sheet);
        world.current = createSea(sheet, { dark: dark.current, progress: progress.current, onReady: () => { setLive(true); placeCard(); }, onLost: stop });
        world.current.run(seen && !document.hidden);
      } catch { el.replaceChildren(); /* no WebGL 2, or the file didn't load: the still picture stays */ }
    };
    const idle = () => { quiet = window.requestIdleCallback ? window.requestIdleCallback(() => void start(), { timeout: 1500 }) : window.setTimeout(() => void start(), 200); };
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
    const show = () => world.current?.run(seen && !document.hidden);
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; show(); });
    watch.observe(el);
    const motion = () => { if (calm.matches) stop(); };
    const spot = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y] as const; };
    const hover = (e: PointerEvent) => { if (e.pointerType === "mouse") world.current?.pointer(...spot(e)); };
    const leave = () => world.current?.leave();
    const tap = (e: PointerEvent) => world.current?.touch(...spot(e));
    document.addEventListener("visibilitychange", show);
    calm.addEventListener("change", motion);
    box.addEventListener("pointermove", hover);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("pointerdown", tap);
    return () => {
      over = true;
      clearTimeout(gatherAgain.current);
      if (window.cancelIdleCallback) window.cancelIdleCallback(quiet); else clearTimeout(quiet);
      window.removeEventListener("load", idle);
      watch.disconnect();
      document.removeEventListener("visibilitychange", show);
      calm.removeEventListener("change", motion);
      box.removeEventListener("pointermove", hover);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("pointerdown", tap);
      stop();
    };
  }, [placeCard]);

  // the same place in the other view
  function switchView() {
    const sections = Array.from(track.current?.querySelectorAll<HTMLElement>("[data-stop]") ?? []);
    const here = walking ? at : Math.max(0, sections.findLastIndex((s) => s.getBoundingClientRect().top < window.innerHeight * 0.4));
    const change = () => {
      flushSync(() => setHomeView(walking ? "read" : "walk"));
      if (walking) { if (here > 0) sections[here].scrollIntoView(); else window.scrollTo(0, 0); }
      else travel.current.go(here, true);
    };
    if (document.startViewTransition && !reducedMotion()) document.startViewTransition(change); else change();
  }

  const press = (to: number) => { playSound("select"); travel.current.go(to); };

  return (
    <SeaContext value={sea}>
      <div ref={root} className={`sea text-foreground ${toned ? "dark" : ""}`} data-live={live} data-at={at}>
        <div aria-hidden="true" className="sea-sky">
          <Still />
          <div ref={canvas} className="sea-canvas" />
          <div className="sea-veil" />
        </div>

        <div className="sea-toggle">
          <button type="button" data-sound="pop" onClick={switchView} className="lift flex h-11 items-center gap-2 rounded-full bg-background px-5 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring">
            {view === "read" ? <><Waves aria-hidden="true" className="size-4 text-brand" /> Walk through it</> : <><AlignLeft aria-hidden="true" className="size-4 text-brand" /> Read all at once</>}
          </button>
        </div>

        <div ref={track} className="sea-track">{children}</div>

        <nav aria-label="Stops" className="sea-rail sea-walk-only">
          <p className="sr-only">Scroll, drag, swipe or use the left and right arrow keys to move between the stops.</p>
          <button type="button" data-sound="none" aria-label="Previous stop" disabled={at === 0} onClick={() => press(at - 1)} className="sea-arrow"><ArrowLeft aria-hidden="true" /></button>
          <ol className="sea-stops">
            <li aria-hidden="true" className="sea-line"><span className="sea-bead" /></li>
            {stops.map((stop, i) => (
              <li key={stop.id}>
                <button type="button" data-sound="none" aria-current={i === at ? "step" : undefined} onClick={() => press(i)} className="sea-stop-button"><span>{stop.name}</span></button>
              </li>
            ))}
          </ol>
          <button type="button" data-sound="none" aria-label="Next stop" disabled={at === stops.length - 1} onClick={() => press(at + 1)} className="sea-arrow"><ArrowRight aria-hidden="true" /></button>
        </nav>
      </div>
    </SeaContext>
  );
}
