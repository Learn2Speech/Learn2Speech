---
name: l2s
description: /l2s — the Learn2Speech UI and UX guide for the WHOLE app. Layout, colour, type, components, motion, sound, accessibility (WCAG 2.2 AA), copy and a ship checklist, so any new page, component or change looks and behaves like the rest. Use before building or changing ANY page or component, any visual, motion or sound change, or when asked what the app's design rules are. After a big design change ships, add it to the Design log at the bottom.
---

# /l2s: the Learn2Speech UI and UX guide

Read this before building or changing any page or component. Follow it and a new page will look, move, sound
and behave like the rest of the app. `DESIGN.md` (design system) and `PRODUCT.md` (audience, principles) are the
source documents and win if they disagree; this file is the practical version with the code names.

**The one-line version:** a type-specimen page: one giant teal word or number, plain ink on a quiet ground,
hairline rules, orange only on things you press, short literal copy, one deliberate motion moment, everything
usable by keyboard and screen reader at 4.5:1 contrast.

## 1. Who it's for and the tone

High-school students practicing speeches (class, debate, Model UN), plus adults. Serious enough for an adult,
clear enough for a ninth grader. Never invent numbers, users, prices or testimonials; label every made-up result
"Example". Privacy is stated plainly.

## 2. Page anatomy (copy these patterns)

- **Shell.** Pages under `app/(app)/` get the top bar (`SiteNav`) and footer (`SiteFooter`) from
  `app/(app)/layout.tsx`. Auth pages (`app/login`, `app/signup`, `app/forgot-password`) use `AuthCard`, no nav.
- **Container.** `mx-auto w-full max-w-7xl px-6 py-12` (24px side gutter at every width). Long reading pages
  (Privacy, Terms) use `max-w-[70ch]` so lines stay 65–75 characters.
- **Split.** Wide sections split 5/7 or 7/5: `grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`.
  Big element on one side, words on the other. Phones stack in reading order.
- **Page header.** `PageHeader` (`components/page-header.tsx`): h1 `text-4xl sm:text-5xl font-semibold`
  plus one muted sentence. Every page has exactly one h1.
- **The specimen.** One giant teal word/number per screen, from real content:
  `text-[clamp(6rem,18vw,12rem)] leading-[0.8] font-black tracking-[-0.04em] text-(--brand) tabular-nums`,
  `aria-hidden` when the same fact is also said in words nearby. Examples: home "um", Record clock, About "77%",
  404 "404".
- **Sections.** Open with an ink rule: `border-t border-foreground pt-6`; heading `text-2xl font-semibold` on
  the left, text `text-lg leading-relaxed text-muted-foreground max-w-[65ch]` on the right (see About).
  80–112px between sections.
- **Teal block.** At most one per screen: `on-teal bg-teal rounded-lg p-6 sm:p-10`. `.on-teal` re-tints
  text/borders inside it so contrast holds.
- **Example box.** 1px `border` line, 8px radius, 20–24px padding, small "Example" caption above.
- **Tab title.** Every page sets a short `metadata.title` ("History"); the root template adds
  " | Learn2Speech". Client pages (`"use client"`) can't export metadata, so give their folder a tiny
  `layout.tsx` that only sets the title (see `app/login/layout.tsx`).
- **Missing things.** Call `notFound()`; it renders `app/(app)/not-found.tsx` (giant "404", way home).
- **Practice pages** start with `PracticeSwitch` (Record | Upload a file). Record also has a mode switch
  (Free practice | Impromptu), the same segmented look (`rounded-lg border bg-secondary p-1`, selected =
  `bg-background shadow-sm`, `aria-pressed`).
- **Option rows.** Optional settings before the main action are one-line rows: small muted label, value
  under it, one outline button on the right, plus an icon-only remove button (with `aria-label`) when set.
  Keep the value short ("None yet") so the row stays one line on a 375px phone. See `TopicBar`, `ScriptBar`.
- **Eyebrow label.** A small caps label above a big value: `text-sm font-medium tracking-wide
  text-muted-foreground uppercase` ("YOUR TOPIC", "TIME LEFT"). Only above a large value, never as a heading
  on its own.

## 3. Colour (tokens in `app/globals.css`, light and dark)

| Role | Light | Dark | Use |
|---|---|---|---|
| Paper `--background` | #F3F5F4 | #0C0F10 | the page |
| Ink `--foreground` | #0E1314 | #E4EAE9 | text, section rules |
| Muted ink `--muted-foreground` | #556062 | | secondary text (passes 4.5:1) |
| Line `--border` | #D8DEDC | | hairlines |
| Teal `--teal` | #0F5E68 | #0D3A41 | blocks |
| Teal mark `--brand` / `--teal-mark` | #1B8591 | #4FB3BC | giant words, waveform, rings |
| Orange `--primary` | #C4521C | #E8793F | buttons, slider handle, tutorial outline, filler marks |

Rules: about 50% neutral, 30% teal, 20% orange. **If it's orange and bigger than a word, it can be pressed or
dragged.** Never an orange background. Never a raw hex in a component: use the tokens.
**Teal mark (#1B8591) on paper is only 3.98:1: fine for giant type, NOT for small text or links.** Small teal
text uses `--teal` (#0F5E68) or ink.

## 4. Type

One typeface, Archivo (variable: weight 100–900, width 62–125%), loaded in `app/layout.tsx`. No second font.
- Specimen: 900 weight, see above. Headline 600, 2.25–3rem, leading 1.02. Title 600, 1.25–1.875rem.
  Body 400, 1.125rem, max ~65ch. Label 500, 0.875rem.
- **Width is data:** `font-stretch` only changes to show pace. Never condensed/extended for style.
- A filler word in large text is thin (weight 100) and orange; in small text a soft orange highlight.

## 5. Components (reuse, don't rebuild)

- `Button` / `buttonVariants` (`components/ui/button.tsx`). Main actions `size="lg"` with `className="h-12 px-6"`.
  Primary = default (orange). Secondary next to it = `variant="outline"` with `border-foreground/30!`.
  Links that look like buttons: `<Link className={buttonVariants(...)}>`. Ghost/icon buttons for the top bar.
- `AuthCard`, `AuthMessage` (errors shake, success green) in `components/auth/auth-card.tsx`.
- `PageHeader`, `PracticeSwitch`, `Reveal` (scroll-in for home steps), `Tour` (tutorial bar), `Logo`/`LogoMark`.
- Practice extras: `TopicBar` / `ScriptBar` (option rows), `RedoBanner`, `LiveFillerToggle` (checkbox plus a
  plain line saying where the audio goes). Popups reuse `DIALOG_CLASS` from `components/topic/topic-dialog.tsx`
  (flat, 8px radius, 48px buttons, house ease), primary button on the right, "Cancel"/way-out on the left.
- `Rating` pill (`components/results/impromptu-review.tsx`): Strong (green) / Okay (teal) / Needs work (red),
  always with the word, never colour alone.
- **Charts** (`components/history/progress-chart.tsx`): plain SVG, teal line, a dot per recording, a bigger
  dot on the latest. Each chart says the answer in words ("Better, down 9 since your first"), shows the target
  range as a faint teal band, dates under the line, and an `sr-only` sentence. Columns split by hairlines,
  not boxed cards. "Better" for pace means closer to the target range, not just lower.
- shadcn primitives in `components/ui/` (dialog, dropdown-menu, input, label, sheet, tooltip...). The dialog has
  no backdrop blur on purpose (no glass).
- Icons: `lucide-react` only, one stroke weight. No emoji or unicode glyphs as icons.

## 6. UX (when the product owner says "UI", it always means UI and UX)

- **Main action in the first phone screen.** Measure it: at 375×812 the main button's bottom must be under
  812px (`button.getBoundingClientRect().bottom`). Shorten copy, keep option rows to one line, tighten gaps
  (`gap-8 py-10` on phones) before moving things around.
- **No empty steps.** If the next thing is obvious, do it for the user (switching to Impromptu draws a topic
  straight away instead of showing a lone "Give me a topic" button). Keep a way to change it.
- **One popup at a time,** only when the answer changes what happens next; everything a popup asks must also
  be changeable from the page afterwards (the topic row).
- **Say the answer, then the detail:** results and charts lead with the verdict in plain words, numbers and
  lines second.
- **Lock, don't hide:** while recording, settings rows stay visible but lose their buttons (`locked`).
- **Destructive or reset actions** (remove topic, remove script, stop redoing) are ghost buttons; the
  forward action is the orange one.

## 7. Motion

One ease `cubic-bezier(0.23, 1, 0.32, 1)`. Entrances 600ms, presses 150ms, everything else under 300ms.
Only animate `transform` and `opacity` (and a font axis once). Every animation lives inside
`@media (prefers-reduced-motion: no-preference)` so it simply doesn't run for people who turned motion off.

Ready-made classes in `app/globals.css`:
| Class | What | Used on |
|---|---|---|
| `um-in` | word grows hairline → heavy once | home "um" |
| `um-wave` | 3 hairline rings pulse out, 3 times, stop | behind home "um" |
| `rise-in` | text slides up after the specimen | home hero copy |
| `reveal` (via `<Reveal>`) | children slide up on scroll | home steps |
| `press-spring` | squish + overshoot on press | default/outline/destructive `Button` (automatic) |
| `shake` | 4px shake once | `AuthMessage` errors (automatic) |
| `pop-in` | springy scale-in | mic-check success tick |
| `wave-bar` | looping bars | upload/analyze waiting screen |

Principles (from the "20 Principles of UX & Animation" reel and research):
- **One authored moment per screen**, tied to content; never scattered effects or endless loops next to text.
- **Squash and follow-through** on main buttons; **frequency of use**: often-used controls (top-bar icons)
  move less. **Exaggerated feedback** for errors. Respond to a press within 400ms (button label switches to
  "Working..." at once).
- Worth reaching for later: anticipation (tiny wind-up), secondary action (check flourish after save),
  staging (draw focus with colour or grayscale, never by fading text below 4.5:1; see the tutorial).

## 8. Sound

Quiet Web Audio tones from `components/ui-sounds.tsx`, ON by default (product owner's call), speaker button in
the top bar mutes (remembered per device). Every button press gets "tap" automatically; a button can ask for
`data-sound="start" | "stop" | "tick"`. Sliders tick (throttled). Rules: 30–150ms, very quiet, only on
meaningful actions, never hover/typing/scrolling/focus, always alongside a visual change, nothing depends on
hearing it. Nothing plays on page load (browsers block it anyway).

## 9. Accessibility (required: WCAG 2.2 AA)

Why it matters: in the US, courts treat **WCAG 2.1 AA** as the working benchmark in ADA website lawsuits
(thousands filed a year); WCAG 2.2 AA includes 2.1 AA, so target **2.2 AA**. The six most common failures on the
web, every year: low-contrast text, missing alt text, missing form labels, empty links, empty buttons, missing
page language. (General research, not legal advice.)

Every page and component must:
- **Contrast:** body/small text ≥ 4.5:1, large text (24px+, or 18.7px bold) ≥ 3:1, icons/borders that carry
  meaning ≥ 3:1. Check BOTH themes and text on teal blocks. Faded or "not yet active" text still counts:
  if people may need to read it, it must pass.
- **Keyboard:** everything works with Tab / Shift+Tab / Enter / Space / arrows, in a logical order, no traps.
  Focus is always visible (our ring: `focus-visible:ring-3 ring-ring/50`); never `outline-none` without a
  replacement. Focused items must not be hidden behind the fixed tutorial bar or cookie notice (2.4.11).
- **Skip link:** a "Skip to content" link as the first focusable thing (2.4.1).
- **Names:** every input has a `<label>`; icon-only buttons have `aria-label`; links say where they go;
  toggles use `aria-pressed`; decorative graphics are `aria-hidden`; real images have `alt`.
- **Structure:** one h1, headings in order, `<main>`, `<nav>`, `<footer>` landmarks, `lang="en"`.
- **Status and errors:** errors use `role="alert"` (as `AuthMessage` does) and say what went wrong and how to
  fix it; changing status (waiting screen, tutorial step) uses `role="status"` / `aria-live="polite"`.
- **Targets:** at least 24×24px (2.5.8), main actions 44–48px; icon buttons grow to 44px on phones
  (`max-sm:size-11`).
- **Pointer:** anything done by dragging also works with a click or keys (2.5.7); our slider is a native
  `<input type="range">`, so it does.
- **Login (3.3.8):** never block paste in password or code fields; allow password managers.
- **Motion and sound:** respect `prefers-reduced-motion`; nothing flashes more than 3 times a second; sounds
  are optional and short.
- **Zoom/reflow:** works at 200% zoom and at 320px wide with no sideways scrolling.
- **Media:** our video lives on YouTube; make sure it has accurate captions there.
- **Accessibility statement:** keep an /accessibility page saying we target WCAG 2.2 AA and how to report a
  problem (learn2speechteam@gmail.com).

How to test: Lighthouse accessibility via the chrome-devtools MCP (`lighthouse_audit`) on each changed page,
`/impeccable` detect for contrast and line length, a keyboard-only pass (Tab through the page), and VoiceOver
(Cmd+F5 on Mac) on new flows. Lighthouse only catches about a third of issues, so the manual passes matter.

Sources: W3C "What's New in WCAG 2.2"; WebAIM Million 2026 (via Priority Pixels, Nexer); promise.legal "ADA
website accessibility 2026"; allaccessible.org "Accessibility lawsuits in 2026"; Level Access WCAG 2.2 summary;
BOIA "What's new in WCAG 2.2"; Deque WCAG 2.2 updates.

## 10. Copy

Short and literal. Buttons name their action ("Upload a practice run", "Get feedback", not "Submit").
Errors say what happened and what to do ("That code is wrong or has expired. Check the newest email, or send a
new code."). Plain words a ninth grader knows. Show the speech, don't describe the product.

### Legal and honesty (from the "20 things so your site doesn't get sued" reel, Nov 2026)

The legal pages are `/privacy`, `/terms` and `/accessibility`, all linked in the footer. Keep them true to the code:
- **New browser storage or cookie** (any `localStorage`, `sessionStorage` or cookie)? Add it to the
  "Cookies and browser storage" list in `/privacy` (anchor `#cookies`, which the cookie notice links to).
  Only strictly necessary cookies are allowed without asking for consent; anything for analytics, ads or
  tracking would need a real opt-in, so don't add it without the product owner's OK.
- **New outside service** (an API, font host, embed, analytics)? Add it to "Services that handle your data" in
  `/privacy` and to the CSP in `next.config.ts`. Prefer a link over an embed (our YouTube video is a link, so
  YouTube sets no cookies until someone clicks).
- **Collect only what's needed.** Example: the age check reads birth month and year and doesn't save them.
- **Claims must be true.** No fake reviews, user counts or results; label examples "Example".
- **Consent at the point of use:** sign-up has the Terms/Privacy checkbox; keep it for any new account or
  data form.
- **Never name the minimum age outside `/terms` and `/privacy`.** The sign-up age question is neutral (just
  "Date of birth"), its error doesn't say the age, and the Google/Apple line only says you agree to the
  Terms. Naming "13" tells a child what to pick (FTC guidance on neutral age screens).
- Bump the "Last updated" date on any legal page you change.
- Not applicable today: refund policy (nothing is sold). If payments are ever added, a refund policy and
  checkout terms are required first.

## 11. Home screen extras (research, Nov 2026)

1. One job, one main action; a quiet secondary at most.
2. The main action stays in the first viewport on phones.
3. Show the product: the giant "um" plus the pace slider over a real sample speech.
4. One authored motion moment (the "um" entrance + rings), then stillness.
5. Restraint: one hero object, minimal background, one accent.
6. Variable fonts for motion and data (weight for the entrance, width for pace).
7. Fast and accessible.

Sources: Muzli 2026 trends; raw.studio and StudioMeyer on kinetic type; Framer text-animation guide; Awwwards
variable-font collections; Omniconvert hero examples; saasui.design ElevenLabs; Contra voice-AI concepts;
UI sound: userinterface-wiki "Sounds on the web", Readymag, freeCodeCamp Web Audio, Josh Comeau "use-sound",
W3C SC 1.4.2, Deque no-autoplay-audio, htmlburger micro-interactions.

## 12. Before you ship any UI change

- [ ] Uses the patterns above (container, header, split, specimen, tokens, `Button`, title).
- [ ] Screenshots at 1280px and 375px, light and dark; no sideways scroll
      (`document.documentElement.scrollWidth === innerWidth`).
- [ ] Keyboard pass: every control reachable, visible focus, nothing hidden behind fixed bars.
- [ ] Lighthouse accessibility 100 (or each failure explained) on changed pages; contrast in both themes.
- [ ] Reduced motion: page reads correctly with animation off.
- [ ] Main action visible without scrolling on a phone.
- [ ] Production build passes (`npx next build`). The dev server sometimes serves a stale `globals.css`:
      `rm -rf .next` and restart, or check with the `prod` launch config.
- [ ] Big design change? Add a line to the Design log.

## Design log

Newest first. One entry per big design change: date, what changed, why, where.

- **2026-12-22: Pace across the take.** A ruled 5/7 section under the three numbers: the rating word, the
  answer in one sentence ("You sped up: about 135 words a minute in the first half, about 190 in the
  second."), then a small line on the right with a dot and number per part over the faint teal target band.
  The band and line are an SVG stretched to the box (`vector-effect: non-scaling-stroke`); the dots and
  numbers are HTML on top, so they stay round and readable at any width. Screen readers get a list of the
  parts in words. Hidden when the take is too short to compare. `components/results/pace-consistency.tsx`,
  `lib/metrics/pace-consistency.ts`.

- **2026-12-21: Warm-up page.** `/warm-up` in the 5/7 split: a ruled, numbered step list on the left (current
  step in ink and bold, a teal tick disc when done), the current step on the right (eyebrow "Step N of 5",
  title, one muted lead line, large tick boxes that strike through when ticked, Back ghost + Next). The
  breathing circle is the page's one motion moment: a soft teal disc inside a hairline ring that follows the
  timer, words and a giant teal count inside; still for reduced motion. Practice menu gained "Warm up".
  **Rule: a routine step can always be skipped; ticking is a help, never a gate.** `components/warm-up/*`.

- **2026-12-21: Printable reports.** A take report and a week report laid out as a plain document: small
  caps eyebrow, a title, then ruled sections (ink rule, small bold heading) with tables and short lists;
  the timeline is an SVG (ink parts follow the theme, so they show on a dark screen and print dark) (teal bars, orange filler bars with a dot so they read in black
  and white, a bracket for each long pause). On screen a bar above it says what's in it and has "Print or save
  as PDF". In print: white paper even in dark mode, 9.5pt type, nothing but the report.
  **Rule: anything meant for paper is SVG or text (no canvas), never splits a section or table row across
  pages, and says what its numbers are measured against.** `components/report/*`, `app/globals.css`.

- **2026-12-21: Share card.** A picture made in the browser in the specimen style: logo and wordmark, an
  ink headline (always a true, positive line), an ink rule, then the three numbers as giant teal 900-weight
  figures with an ink unit and a teal label only when the rating is good; hairline footer with length, date
  and the site. Square or Story, light or dark (the token hex values are copied into
  `lib/share-card/card.ts` because a canvas can't read CSS variables). The popup previews it live, with
  Size and Look segmented switches and opt-in boxes for the name and topic. **Rule: anything shared outside
  the app shows numbers only by default; words, names and topics are opt-in.**
  `components/results/share-card.tsx`.

- **2026-12-21: Space shortcut, quiet-mic warning, upload percent.** Under Start on Record/Impromptu a muted
  line "Tip: press [Space] to start and stop recording. Turn off" (a small bordered `kbd`, the toggle an
  underlined ink text button); next to Stop, "or press [Space]". A red alert line under the bars when the mic
  has been silent for 5 seconds; the mic check says "Still nothing..." in its status line. The waiting
  screen's first stage shows a thin teal progress bar and the percent (silent for screen readers).
  **Rule: a keyboard shortcut only acts when focus isn't on a control that already uses that key, says it
  exists where it's used, and can be turned off.** `components/record/*`, `components/upload/waiting.tsx`.

- **2026-12-21: First-run welcome.** New accounts get one DIALOG_CLASS popup on the home page: "Welcome to
  Learn2Speech", three numbered steps (teal black numbers, as in "What to work on"), a muted line saying the
  sample is made up, then Skip (ghost, left), "See a sample" (outline) and "Record your first run" (orange,
  first focus; on phones it's on top). It opened by itself, so closing sends focus to the page content.
  History's empty state leads with "Record your first run" and offers Upload as the outline second.
  Fixed for every popup: Base UI's focus trap let Tab escape popups that open by themselves, so
  `DialogContent` now wraps Tab itself. **Rule: anything that opens a popup by itself shows once, and every
  way of closing it counts as "seen".** `components/onboarding/welcome.tsx`, `components/ui/dialog.tsx`.

- **2026-12-20: Practice reminders.** A "Reminders" option row right under "Your goals" on Progress (the two
  share one hairline list): "Off. Get an email when..." or "Email on Mondays when you haven't practiced for
  5 days. Speech on Thursday, December 24.", with an outline Bell button. The DIALOG_CLASS form opens with a
  checkbox that has to be ticked (opt-in, showing the address); the day picker and speech date only appear
  once it's ticked. New public page `/unsubscribe`: PageHeader and one orange "Stop reminder emails" button
  (a button, not on load, so email link scanners can't unsubscribe people). **Rule: every email we send
  says why it came and has a one-click unsubscribe; nothing is emailed without an explicit opt-in.**
  `components/reminders/*`, `app/(app)/unsubscribe/page.tsx`.

- **2026-12-20: Practice drills.** A ruled 5/7 section after "What to work on": "Practice drill(s)" and one
  muted line saying it's picked from your numbers to go with the coach's tips (so it reads as an extra, not a
  second opinion). Each drill: a semibold title ("Slow it down"), a muted line with this take's numbers and
  the aim, the exercise in body text, then "Practice this" (orange for the first drill, outline for a second)
  and a muted Timer "30 seconds". No drill: one plain line saying why. **Rule: code-written advice shown next
  to Claude's must only fire on the same thresholds as the cards, and say where it came from.**
  `components/results/practice-drills.tsx`.

- **2026-12-19: Transcript tools.** The transcript header has Copy and "Download .txt" (outline). Under it on
  real results: an orange Play/Pause (h-11, start/stop sounds), the time "0:12 / 1:05", and a native range
  slider (orange handle; its own row on phones), then one muted line on how to click or use the keyboard.
  Words are buttons that look like plain text: a faint hover wash, the focus ring, and the word being said gets
  a teal-mark wash plus a teal underline (changed straight on the element, never announced). Search box with
  an icon, "2 of 3 matches", up/down ghost icon buttons; matches get a faint teal-mark wash with a ring, the
  current one stronger. Problems are plain muted lines (loading, missing file, format the browser can't play,
  "Couldn't load" + Try again). **Rule: a long list of clickable items is ONE Tab stop with arrow keys inside
  (roving tabindex), never 700 Tab stops.** `components/results/transcript-view.tsx`.

- **2026-12-19: Filler breakdown by word.** Results get "Your filler words" right after the three numbers, a
  ruled 5/7 split: heading, a one- or two-sentence answer, a muted note on which words count (and that "like"
  isn't), then a list split by hairlines: the word in the transcript's soft orange highlight, a teal-mark bar
  (not orange: it can't be pressed), and a fixed-width stats column "×6 · 67% · down 2, was 8" (green down,
  red up, always in words). Shares only from 5 fillers up. Hidden when there's nothing to show.
  `components/results/filler-breakdown.tsx`.

- **2026-12-19: Personal goals.** Progress opens with a "Your goals" option row (small muted label, the goals
  in words or "None yet...", one outline button: Set goals / Edit goals) that opens a `DIALOG_CLASS` form: a
  pace range (two boxes, "to" between), most fillers a minute, most long pauses a minute, each optional with a
  muted hint; Clear goals (ghost, left), Cancel, Save goals. On results, each number gets one more line under a
  hairline: green check + "Met", red X + "Missed, 8 too slow", or muted "Too short to judge" / "Not used: this
  kind of speech has its own target". Words always carry the verdict; the icons are extra. Under the cards a
  muted line links to set or change goals (not on the tutorial). `components/goals/goals-row.tsx`,
  `components/results/metrics-cards.tsx`.

- **2026-12-19: Progress page.** `/progress`: one ruled section per kind of practice, 7/5 split: the answer
  first in one to three sentences (the first bold: "Comparing your last 5 practice takes with the 5 before."),
  a bordered "Best take" box (teal award icon, name links to the results) on the right, then three chart
  columns like History's, but per minute and judged on recent vs earlier medians, so the sentences, verdicts
  and charts always agree. Empty states say how many more takes are needed. Top bar: History, **Progress**,
  Tutorial, About; Progress is hidden below 768px (the bar overflowed at 375 and 640) and is in the account
  menu instead, plus "See your progress" on History. **Rule: a new top-bar link must be measured at 320, 375,
  640 and 768 logged out (the widest case); hide it at a breakpoint and give it another way in.**
  `app/(app)/progress/page.tsx`, `components/progress/kind-section.tsx`, `lib/progress/progress.ts`.

- **2026-12-19: Streak and weekly goal on History.** A "Your practice" section above the progress chart, in
  two ruled columns like the charts: STREAK (a 7xl teal number, "days in a row", one plain line, "Your best"
  when it's higher) and THIS WEEK (a teal ring with "2/3" inside, "2 of 3 practices", what's left, the week's
  dates, and a − / + "Weekly goal" stepper in the impromptu-length style). Copy never guilts: "Practice today
  to make it 4 days", from 6 pm "Still time today...", after a break "Practice today to start a new streak".
  Nothing animates. The server render shows an empty block of the same height, because only the browser
  knows the time zone. **Rule: anything that depends on the user's day or time is worked out in the browser
  (`useSyncExternalStore` with a `null` server snapshot), never from the server's UTC clock.**
  `components/streak/practice-streak.tsx`, `lib/streak/streak.ts`.

- **2026-12-19: Consistency pass (/l2s on every page).** The Log out, Delete account and Delete recording
  popups now use `DIALOG_CLASS` and 48px buttons like every other popup (they had the small default look).
  Login, Sign up and Forgot password got a real h1 (the card title was a div) and 48px main buttons (were
  40px). Code fields use Archivo with `tabular-nums` instead of a monospace font. Legal pages and results use
  `py-12` like the rest; no `rounded-xl` left (the base dialog and results loading placeholders are
  `rounded-lg`). **Rule: every popup uses `DIALOG_CLASS`; every page's main button is `h-12`.**

- **2026-12-19: Video shelved.** The video feature came out of the app (kept in git, see
  `docs/VIDEO_ARCHIVE.md`). The Practice menu ends with a plain, unclickable "Video feature incoming!" in
  muted text (full strength, not the dimmed disabled look, so it stays readable). The orange "New" tag and dot
  are back on Impromptu. `components/site-nav.tsx`. The 2026-12-09 video entry below is kept as history.
- **2026-12-19: Results page tidy-up and typed headline.** "The short version" types itself out once (about
  1.6 s, ink caret while typing; screen readers get the full sentence at once; reduced motion shows it
  straight away; the untyped rest is laid out invisibly so nothing jumps). The header lost its ink rule (the
  summary's rule is the one divider), Rename/Delete are the pencil and trash icons from History, long names
  wrap at words instead of mid-word, "Since your last recording" is plain text instead of a box, and the
  timeline's times use Archivo instead of a monospace font. `components/results/type-out.tsx`,
  `app/(app)/history/[id]/page.tsx`, `components/results/*`.

- **2026-12-14: Keyboard-only pass.** Tabbed through every logged-out page forward and back, plus the
  Practice menu, skip link, pace slider, theme switch and cookie notice. Fixed: the tutorial bar and cookie
  notice covered footer links when focused (WCAG 2.4.11). Bars fixed to the bottom now report their height
  (`components/use-bar-height.ts`), and globals.css adds that much room under the page plus
  `scroll-padding` so Tab keeps focus clear of them (top too, for the sticky bar). The cookie notice stacks
  above the tutorial bar instead of hiding its Next button, and OK sends focus to the page content. The
  Upload box had no focus ring because the file input sat beside its label, not inside it. **Rule: any new
  fixed or pinned bar calls `useBarHeight`; a `has-[:focus-visible]` ring only works on a real ancestor.**
  Logged-in pass: popups that open by themselves on page load (topic question, "How impromptu works")
  now hand focus back to the row or button that reopens them instead of dropping it at the top of the page,
  and the impromptu intro starts focus on "Got it", not "Don't show again". **Rule: a popup with no button
  behind it sets `finalFocus`; never put first focus on a one-way action.**
  History: "Keep chart in view" hid focused rows behind the pinned chart (it reports its height too now,
  `--pin-h`); Clear, paging and deleting a row keep focus in the list; Rename returns to its pencil (an
  `autoFocus` inside a popup breaks that, so don't use one). **Rule: if a press removes or disables the
  focused button, move focus somewhere useful.**

- **2026-12-13: Contact page.** `/contact` (footer link "Contact us", giant teal "Hi." on lg+): pick Feedback /
  Report a problem / Question / Sponsoring (same segmented look as the mode switch), write a message, press Send.
  Logged out, the button is "Log in to send". A quick in-browser check catches keysmash and too-short text;
  the server (`app/api/contact`) allows 5 a day, asks Claude Haiku whether it's junk, saves it to the
  `feedback` table (migration 0015, service role only) and emails the team inbox once Resend is set up.
  Sent: the form is replaced by a green "Thanks for the feedback!" box that rises in (`rise-in`, no delay)
  and takes focus, with "Send another". Email address and Copy button stay below as a fallback. Listed in
  /privacy. `app/(app)/contact/page.tsx`, `components/contact/contact-form.tsx`, `lib/contact/*`.
  Also: an arbitrary `[animation-delay:...]` class loses to the `.rise-in` shorthand; set the delay inline.

- **2026-12-13: Menus, impromptu intro and off-topic runs.** Dropdowns (Practice, account) now grow and fade
  from their trigger (200 ms house ease, 150 ms out, CSS transitions so a quick re-click reverses smoothly;
  opacity only with reduced motion) and the Practice chevron turns while open. "How impromptu works" opens
  once per visit until "Don't show again" (ghost, left) is pressed. An impromptu run rated "weak" on topic
  gets a red-tinted box at the top of its results ("You didn't answer the topic.", the topic, Claude's
  comment, "Try another topic"), and the prompt makes the summary say so first.
  `components/ui/dropdown-menu.tsx`, `components/site-nav.tsx`, `components/impromptu/impromptu-intro.tsx`,
  `components/results/results-view.tsx`, `lib/feedback/buildPrompt.ts`.
  Then: results no longer open with the giant filler word and "You said ... once" (misleading on a
  good run); they lead with the coach's summary, big, under a "The short version" label. The waiting
  screen's tips are "said" by the logo mark: it nods (`.talk`) and the words rise in one by one
  (`.word-in`, 35 ms apart), in bold ink. The practice switch is a 4-column grid on phones (no icons) so
  Record / Impromptu / Upload / Video fit at 320px; Video got its tab title.
  Every recording needs a name before Get feedback ("Name this recording", above the button, saved as its
  History name). An audio upload with the same file size as a finished recording first asks "Already
  uploaded?" (Cancel / Upload anyway), so the same audio isn't analyzed twice by mistake.
  `components/practice/use-get-feedback.tsx`.

- **2026-12-09: Video practice and the outline player.** Light teal outline with white joints over a dark
  video ground (one set for both themes: `--video-ground`, `--pose-line`, `--pose-joint`, `--pose-flag`); a
  flagged part turns red and is always named in words beside it. The player stops at each flag; every flag is
  also a real button in the list, and Space/N/P work, so nothing depends on clicking the drawing. The blink
  is off with reduced motion. Analysis screen shows the latest frame with the outline and a big teal %.
  `components/video/*`, `lib/video/draw-pose.ts`, `app/globals.css`.

- **2026-11-15: History tools.** Search (name or topic) and From/To date filters above the list (native
  date inputs, filtered in the browser, "Showing X of Y" announced), shown once there are 2+ recordings.
  Each row has a pencil (Rename) and a red trash can (Delete, with the same confirm popup) at the top right,
  outside the row's link. Results pages got a Rename button next to Delete. Rename needs migration 0011
  (users may update only `original_name` on their own rows). `components/history/history-list.tsx`,
  `components/history/rename-recording-button.tsx`, `components/results/delete-recording-button.tsx`.
  Then: filters show even with one recording; 6 recordings per page (Previous, page numbers, Next); the
  progress section says "Not enough recordings yet" instead of disappearing; the same audio uploaded again
  (same file size and same length; not the name, which Rename and Record change; `lib/duplicates.ts`) gets
  a solid orange "Duplicate" tag on the newer copy and is left out of the charts. A "Hide duplicates" switch
  (always shown, so it doesn't vanish when the last duplicate is deleted) hides them from the list without deleting anything.
  A Type filter (All / Impromptu / Practice) sits next to the search. "Keep chart in view" (off by default,
  lg+ only, not remembered) pins the main progress chart under the top bar while the list scrolls; never
  on phones, where it would cover most of the screen. Switches share `components/ui/switch-toggle.tsx`.
  Charts open with a one-line summary written in code from the same Better/Worse verdicts ("Great progress:
  ...", "Your pace has improved... Keep working on your filler words."). "Start chart fresh" (confirm popup)
  makes the charts count only recordings from now on; nothing is deleted and "Bring back old points" undoes
  it. Saved in the account's user_metadata.chart_start, so it follows the user across devices.
  `components/history/chart-reset.tsx`.

- **2026-11-15: Feedback as short lists; readable targets.** Feedback stays lists (scanning beats prose, NN/g
  1997): the prompt asks for a 1-2 sentence summary, 2-3 strengths and 3-5 improvements, each one short
  sentence. The metric labels and "aim for" lines went from 14px to 16px (still muted) so people read the
  target. `lib/feedback/buildPrompt.ts`, `components/results/metrics-cards.tsx`.

- **2026-11-15: Practice in the top bar; captions rule.** Captions stay, except detail the Privacy Policy
  already covers: there, keep one short safety line instead ("We never save what it hears." under the live
  counter, "We don't save this." under the sign-up birth date). Top bar: a "Practice" menu at every width (Upload, Record, Impromptu with an orange-tinted "New"
  tag; an orange dot on the trigger), then History, Tutorial, About. Practice and History are full-ink
  semibold (the app's own pages); Tutorial and About stay muted. About is footer-only on phones so the bar
  fits 375px. Topic reel now 1.1 s
  over 11 topics. `components/site-nav.tsx`, `components/impromptu/topic-reel.tsx`.

- **2026-11-14: Impromptu gets its own page, a topic reel and an intro.** `/impromptu` (same recorder as
  `/record`, `components/record/practice-recorder.tsx`), so Record isn't packed; the practice switch is
  Record | Impromptu | Upload. New topics arrive on a **reel**: topics scroll up fast and slow down (house
  ease-out, 750 ms, WAAPI) onto the new one with soft ticks, then it settles with a small pop; reduced motion
  just fades it in (`components/impromptu/topic-reel.tsx`). First visit opens "How impromptu works" (4
  numbered steps), then the mic check, then the first topic spins in; "How impromptu works" reopens it
  (`components/impromptu/impromptu-intro.tsx`, stored as `l2s-impromptu-intro`, listed in /privacy).
  No popup on page load except the topic question and the first-visit intro: the mic check opens from a
  "Check mic" button next to Start. Microphone permission: the browser draws its own "Allow microphone?"
  prompt (we can't style or skip it), so we only ask on Start / Check mic, say "Your browser will ask to use
  your microphone. Choose Allow." beforehand, and if it's blocked, say how to turn it back on
  (`components/record/mic-permission.tsx`, Permissions API).
  Sign-up's age block now gives a reason ("you don't meet the age requirement in our Terms") without
  naming the age.

- **2026-11-14: Practice modes and progress charts fitted to the system; skill renamed /l2s.** Record: topic
  and script are compact one-line option rows (icon-only remove), Impromptu draws a topic as soon as you
  switch to it, "New topic" sits with the length buttons, shorter copy, tighter phone spacing, so Start is
  on the first phone screen in both modes (was ~900px down on a 812px screen). History charts: ruled columns
  instead of boxed cards, a visible "Your progress" heading, "Better/Worse since your first", the pace target
  band, dates and a dot per recording (the hint also wrongly said 130–160; the target is 120–160).
  Impromptu length is your own: − and + by 15 seconds, 0:30 to 5:00 (`lib/impromptu/topics.ts`, migration
  0010), replacing the 1/2/3 min buttons; shorter speeches get a shorter wrap-up warning and grace time.
  Login and sign-up no longer mention the age (only the Terms and Privacy Policy do).
  New UX section. `components/topic/topic-bar.tsx`, `components/script/script-bar.tsx`,
  `app/(app)/record/page.tsx`, `components/history/progress-chart.tsx`, `app/(app)/history/page.tsx`.

- **2026-11-14: Topic mode, script mode, live filler counter, redo and compare.** The practice pages gained
  stacked "Your topic" and "Your script (optional)" lines above the record and upload controls. They use small
  uppercase labels and outline buttons, separated by hairlines. Popups reuse the mic-check dialog style.
  The live counter is a 5xl teal number under the clock, off by default with a plain privacy line. Results add
  topic and script sections in the 5/7 split. A redo opens with a side-by-side table (Better / Worse in words,
  not only colour). Map of every file: `docs/FEATURE_MAP.md`.

- **2026-11-13: Copy transcript and print styles** (from the "20 features to add to your website" reel; the
  app already had 14 of the 20). "Copy transcript" button on results (says "Copied" or "Couldn't copy",
  announced to screen readers) in `components/results/copy-transcript-button.tsx`. Printing: dark tokens are
  `@media screen` only so paper is always light; `print:hidden` on the top bar, footer, cookie notice and
  tutorial bar; teal blocks keep their colour (`print-color-adjust: exact`); the transcript box expands.
  Skipped on purpose: site search, back-to-top, scroll progress, UTM tracking, floating contact button.

- **2026-11-12: Privacy Policy cookies section** (from the "20 things so your site doesn't get sued" reel).
  New "Cookies and browser storage" section (`/privacy#cookies`) listing the login cookie, the three browser
  settings (theme, sound, cookie notice) and the tab-only age-check flag, plus a Do Not Track statement. The
  cookie notice links straight to it. Account menu gained Accessibility and Help links.

- **2026-11-12: Accessibility pass (Lighthouse 100 on home, tutorial, login, accessibility).** Tutorial now
  greys out (`filter: grayscale(1)`) the parts not being explained instead of fading them, because fading broke
  text contrast. Home demo's not-yet-spoken words use plain `text-muted-foreground`. Cookie notice link is ink,
  not teal. "Skip to content" link (`components/skip-link.tsx`, target `id="main"` in `app/(app)/layout.tsx`).
  New `/accessibility` statement page, linked in the footer.

- **2026-11-12: Microphone check popup on Record.** Opens on page load; Skip or Test microphone, then a
  green check (the `AuthMessage` success green) pops in with the button spring and a soft tick once a voice
  is heard. Styled to the system: no backdrop blur (removed from the shared dialog, DESIGN.md bans glass),
  hairline frame, 48px buttons, house ease, literal "Done" instead of a "Start recording" that didn't record.
  Why: a muted mic wastes minutes of analysis. `components/record/mic-check.tsx`, `.pop-in` in
  `app/globals.css`, `components/ui/dialog.tsx`.
- **2026-11-12: Button spring and error shake** (from the "20 Principles of UX & Animation" reel). Main
  buttons squish and bounce back on press; top-bar icon buttons stay plain; error messages shake once.
  All off with reduced motion. `.press-spring` and `.shake` in `app/globals.css`,
  `components/ui/button.tsx`, `components/auth/auth-card.tsx`.
- **2026-11-12: Interface sounds.** Quiet synthesized "tap" on every button press, rising/falling two-note
  tones on Start/Stop recording, a soft "tick" on tutorial Back/Next and on the pace slider (pitch follows
  the pace). On by default, mute with the speaker button in the top bar. `components/ui-sounds.tsx`,
  `app/layout.tsx`, `components/site-nav.tsx`.
- **2026-11-12: Brand tab icon, 404 page, tab titles.** `app/icon.svg`, `app/(app)/not-found.tsx`,
  `app/not-found.tsx`, title template in `app/layout.tsx`.
- **2026-11-12: Sound rings behind "um".** Replaced the soft teal glow with three hairline teal rings that
  pulse out three times as the word lands, then stop. `.um-wave` in `app/globals.css`, `components/home/hero.tsx`.
- **2026-11-12: About page in the specimen style.** Giant teal "77%" stat, ruled 5/7 sections.
  `app/(app)/about/page.tsx`.
- **2026-11-11: Teal glow behind "um"** (from the "tactile" Instagram reel). Superseded by the rings above.
- **2026-11-11: Tutorial step bar and dimming** (from a UX-laws reel: connectedness, figure-ground).
  `components/tour.tsx`, `[data-tour]` rules in `app/globals.css`.
- **Earlier: Type-specimen redesign.** Giant "um", "3 filler words in 18 seconds.", pace slider that changes
  the sample speech's letter width. See `.impeccable/surfaces/app-app-page-tsx.md`.
