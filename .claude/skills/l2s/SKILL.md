---
name: l2s
description: /l2s — the Learn2Speech UI and UX guide for the WHOLE app. Layout, colour, type, components, motion, sound, accessibility (WCAG 2.2 AA), copy, a table that turns old-look code into the current look, and a ship checklist, so any new page, component or change looks and behaves like the rest. Use before building or changing ANY page or component, any visual, motion or sound change, when reviewing a UI pull request, or when asked what the app's design rules are. After a big design change ships, add it to the Design log at the bottom.
---

# /l2s: the Learn2Speech UI and UX guide

Read this before building or changing any page or component, or when reviewing a UI pull request. Follow it and a
page will look, move, sound and behave like the rest of the app. `DESIGN.md` (design system) and `PRODUCT.md`
(audience, principles) are the source documents and win if they disagree; this is the practical version with the
code names.

**Use the copy that belongs to the code you're working on.** In a worktree or a pull request's folder, read
`.claude/skills/l2s/SKILL.md` and `DESIGN.md` from *that* folder: another checkout may hold an older guide. For a pull
request that doesn't change the guide, use the newest one: `git show origin/main:.claude/skills/l2s/SKILL.md`.

**The one-line version:** a conversation. Speech bubbles, the shape of our logo, are the one building block: teal
bubbles hold what you said, pale bubbles hold what the coach says back. Round, calm, roomy; one thing to do per screen,
the rest one press away; rows with hairlines instead of boxes on boxes; one typeface (Lexend); orange and a little
depth only on things you press; small motion and quiet sounds that answer what you did.

## 0. Running this on a page or a pull request

1. Read the whole page and the components it uses. Look at it at 1280px and 375px, light and dark.
2. Go down the table. Every match in the changed files gets converted, keeping behaviour and copy.
3. Then check sections 2 to 10, and finish with the checklist in section 11.

| Old look (convert it) | Current look |
|---|---|
| Section opened by an ink rule: `border-t border-foreground pt-6` | space and an `h2` (`text-2xl font-semibold`), or a tinted box: `rounded-[1.75rem] bg-accent p-6 sm:p-9` |
| 5/7 or 7/5 split with a heading alone on the left | heading above its content; two columns only when both hold real content |
| Lists ruled with `divide-y border-y`, or one tinted box per item | `.rows`: a hairline between rows, none around them |
| Two or more tinted boxes in a row | keep the one that matters; the others become rows or plain text with space |
| A row of 3+ buttons | the main one, maybe one quiet one, and `<MoreMenu>` for the rest |
| A column of settings beside the main thing | `<Drawer>` behind an "Options" button, with what's on said beside it |
| A bar of filters | search stays; the rest goes in a `<Popover>` behind "Filters", with the number that are on |
| `shadow-sm`, `shadow-md`, `shadow-lg` | `lift` if it floats, `press` if it's pushed, otherwise nothing |
| A number that changes, without `tabular-nums` | add `tabular-nums` |
| `h-8` / `h-9` fields | `Input` is 2.75rem by itself; `h-12` in sign-in forms and popups |
| Metrics in ruled columns (`divide-x`) | plain columns with `gap-8`, no lines |
| Boxed cards: `rounded-md` / `rounded-lg` + `border` | `rounded-[1.75rem] bg-accent`, no border (`bg-background`, `rounded-[1.25rem]` when it sits inside another tint) |
| `border-foreground/30!` on an outline button | nothing: `variant="outline"` is already a soft tint. On a tinted box add `bg-background` |
| Small caps eyebrow: `tracking-wide uppercase` | the same words in sentence case, or drop the label. (Only the award line keeps capitals) |
| `font-black` | `font-bold` |
| Giant teal specimen word on every page | only where a real number or word is the point (`text-7xl font-bold`), inside a teal shape |
| Big teal digits as list numbers | a teal disc: `size-7 rounded-full bg-teal text-sm font-semibold text-teal-foreground dark:bg-teal-mark dark:text-background` |
| Segments: `rounded-lg border bg-secondary p-1` with a white, shadowed choice | `<Segments>`: a pill track, the teal highlight slides |
| `bg-secondary` as a tint | `bg-accent` |
| Error box with a border | `rounded-2xl bg-destructive/10 px-4 py-3 text-destructive` |
| `text-green-700` | `text-green-800 dark:text-green-400` (passes contrast on a tint) |
| Archivo, `font-stretch`, `--font-archivo` | Lexend. Archivo lives only in the pace slider (`components/home/pace-specimen.tsx`) |
| A page in `app/(app)/` with its own `max-w-7xl px-6` that people use while signed in | move it into `app/(app)/(workspace)/` and use `w-full py-8 sm:py-10`, so it gets the side menu |
| A paragraph on the page explaining how something works | a short label and a `<HelpTip>` beside it |
| Skeleton with `rounded-md` / `rounded-lg` | the radius of the thing it stands for |

Leave alone: printable reports (`components/report/*`) stay ruled and plain because they are for paper; the ruler under
the timeline; the home page (`components/home/*`), which has its own rules (DESIGN.md, "The landing page"): gradients,
glow, shadows and slow motion are allowed on `/` only, in `components/home/sea/`. Never copy them into the app.

## 1. Who it's for and the tone

High-school students practicing speeches (class, debate, Model UN), plus adults. Serious enough for an adult,
clear enough for a ninth grader. Never invent numbers, users, prices or testimonials; label every made-up result
"Example". Privacy is stated plainly.

## 2. Page anatomy (copy these patterns)

- **Shell.** `app/(app)/layout.tsx` gives every page the top bar (`SiteNav`) and the teal footer (`SiteFooter`).
  Auth pages use `AuthCard`, no nav.
- **Workspace.** The pages people practice with live in `app/(app)/(workspace)/`: Warm up, Record, Upload, Impromptu,
  History, Progress. Wide screens get `WorkspaceMenu` on the left; phones get `PracticeSwitch` on the practice pages.
  Page root: `<main className="w-full py-8 sm:py-10">` (the layout already has the width and the gutters).
- **Footer below the screen.** `#main` is at least one screen tall, so the footer only shows after scrolling. Let the main
  thing on a short page grow into that room (`flex-1`), like the Upload box and the Record dial.
- **Big monitors.** `html` in `app/globals.css` grows the base size with the screen, so size things in rem (normal Tailwind
  classes), not px: a px size stays small while everything around it grows. `max-w-7xl` is 90rem here.
- **Other pages.** `mx-auto w-full max-w-7xl px-6 py-12 sm:py-20`. Long reading pages (Privacy, Terms, Accessibility) use
  `ReadingPage`: contents on the left, text at most 70 characters wide.
- **Page header.** `PageHeader` (`components/page-header.tsx`): one h1 and one muted sentence. Exactly one h1 per page.
- **Bubbles.** `.bubble` plus who is talking:
  - `bubble from-you on-teal bg-teal`: the speaker's own words or recording. Tail bottom right.
  - `bubble from-coach bg-accent`: what the app says back: results, empty states, instructions. Tail bottom left.
  - `bubble from-coach bg-pair`: the soft orange tint. Only for Record + Upload together and for a message that
    asks you to do something now (a drill, the daily limit).
  At most three bubbles with tails on a screen. Things that aren't speech (settings, charts, tools) are the same
  shape without a tail: `rounded-[1.75rem] bg-accent`. Never put a tailed bubble inside another one.
- **Recorder.** One centred column: the topic and kind-of-speech pills (`SpeechSetup`), the round teal `Dial` with the clock,
  `VoiceRays` and the voice bars, the main button, then `Options` (a `Drawer`). While recording only the clock, the
  voice level and Stop stay, plus the script or live count if they're on.
- **Rows.** `<div className="rows">` (or `<ul>`): children get a hairline between them and 0.875rem above and below. A row is a label
  with its value under it, and one control on the right. Settings, History, past sessions and drawers use it.
- **Reading width.** Pages that are read or filled in use `max-w-[44rem]`; text inside stays at 65 characters.
- **Empty state.** A coach bubble in the middle: a small `EmptyPicture` of what belongs there, what will appear here, one main button, maybe one quiet one.
- **Tab title.** Every page sets a short `metadata.title`. Client pages can't, so give their folder a tiny
  `layout.tsx` that does.
- **Missing things.** Call `notFound()`; it renders `app/(app)/not-found.tsx`.
- **Navigation.** Links live once, in `components/nav-links.ts` (`WARM_UP`, `OWN_SPEECH`, `OTHER_WAYS`, `YOURS`, `HELP`); the top
  bar, side menu and phone switch read from it. A new page goes there. Practice, History and Progress sit on
  the left of the top bar, Help on the right (Progress is hidden there on phones). Warm up is always listed first, then
  Record and Upload, always together on the orange tint.

## 3. Colour (tokens in `app/globals.css`, light and dark)

| Role | Light | Dark | Use |
|---|---|---|---|
| Paper `bg-background` | #F3F5F4 | #0C0F10 | the page |
| Ink `text-foreground` | #0E1314 | #E4EAE9 | text |
| Muted ink `text-muted-foreground` | #556062 | #8B979A | secondary text |
| Tint `bg-accent` | #E1EBEB | #123137 | coach bubbles, boxes, quiet buttons (coach bubbles turn grey in dark) |
| Pair `bg-pair` | orange at 20% | orange at 32% | Record + Upload, drills, the limit message |
| Teal `bg-teal` | #0F5E68 | #0D3A41 | your bubbles, the dial, the footer, the chosen item |
| Teal mark `bg-teal-mark` | #1B8591 | #4FB3BC | bars, waveforms, progress |
| Brand `text-brand` | #0F5E68 | #4FB3BC | big numbers and icons |
| Orange `bg-primary` | #C4521C | #E8793F | buttons, the slider handle, filler marks |

- About 50% neutral, 30% teal, 20% orange. **If it's solid orange and bigger than a word, it can be pressed or dragged.**
- Never a raw hex in a component. (The share card's canvas is the one exception: `lib/share-card/card.ts`.)
- On teal, add `on-teal`: it re-tints text, lines and quiet buttons inside so contrast holds.
- `text-teal-mark` on paper is only 3.98:1: fine for shapes, not for small text. Muted text on `bg-pair` fails: use
  ink or `text-foreground/80`.
- The chosen item in a menu or tab is teal (`.pill-item` with `data-on`), never orange.

## 4. Type and shape

- One typeface, **Lexend**, made to be easy to read. No second font, no monospace.
- h1 `text-3xl sm:text-4xl font-bold` (`PageHeader`); one step larger on the public pages. h2 `text-2xl font-semibold`. h3 `text-lg` or `text-xl font-semibold`. Body 1rem to
  1.125rem, at most about 65 characters a line. Labels `text-sm font-medium`. Weights 400, 500, 600, 700.
- Big numbers: `font-bold tabular-nums tracking-[-0.04em]`.
- Sentence case everywhere. No label above a heading unless it adds a fact.
- Radius: bubbles and boxes 1.75rem; a box inside a box 1.25rem; fields 1rem (`rounded-lg`); anything you press is a
  full pill. **Never `rounded-md` on a box.**
- Headings are balanced and paragraphs are `pretty` by themselves (globals.css). Numbers that change or line up: `tabular-nums`.
- **Two depths, no others** (globals.css): `press` on what you push (solid buttons, the dial, switch knobs; automatic in
  `Button`), `lift` on what floats (menus, popovers, drawers, popups, pinned bars). Boxes, bubbles, rows, charts
  and fields are flat. No gradients or glass.
- **Hairlines** are 1px `border-border`, between rows only.
- A filler word in text gets a soft orange pill behind it (`bg-highlight/30`).

## 5. Components (reuse, don't rebuild)

- `Button` / `buttonVariants`: main action `h-12 px-6 text-base` (the recorder's is `h-14`); others `size="lg"`. One orange button per
  group; the second is `variant="outline"`; ways out and undo are `variant="ghost"`.
- **Tucking away** (`components/ui/`): `Drawer` (settings; right side on wide screens, bottom on phones), `Popover` (filters beside
  what they change), `MoreMenu` (actions on one thing), `Fold` (`<details>` with a chevron, for reading). The button always
  has a word on it. If something inside is on, say so beside the button.
- `PillSelect` (`components/ui/pill-select.tsx`): a native `<select>` drawn as a pill, for one choice from more than four.
- `Segments` (`components/ui/segments.tsx`): pick one of a few. `SwitchToggle`: on or off. `Magnetic`,
  `IconSwap` in `components/ui/`: the small motion pieces; use them only where they already fit.
- `PageHeader`, `ReadingPage`, `AuthCard`, `AuthMessage`, `Tour`, `Logo` / `LogoMark`, `Waveform`.
- Practice: `Dial` (inside `practice-recorder.tsx`), `SpeechSetup` (topic + kind of speech), `PracticeOptions` (the
  drawer), `ScriptBar`, `RedoBanner`, `LiveFillerToggle`, `Waiting`.
- **Question marks** (`components/help/help-tip.tsx`): `<HelpTip topic="pace" />` right after a label or heading (beside it, never
  inside it). It opens a popup: one line, a picture, two to four short points, "Got it". The words and pictures live in
  `help-topics.tsx`. Add one when a new feature has a word, number or limit a ninth grader wouldn't know; not on plain
  buttons. Take every number in it from the code (`USER_DAILY_LIMIT`, the gauge bands), so it can't go out of date.
- **Runs left** (`components/usage/runs-left.tsx`): `useUsage()` asks `/api/usage`; `RunsBar` shows "17 of 20" as a sound wave,
  one bar per run (`RunWave`, orange from 3 left), inside Options; `RunsLow` puts a line on the page at 3 or fewer; `LimitReached` says which limit was hit, when the next run opens, and links to `/support`; `LimitNotice` shows
  only that message. Anything that starts an analysis calls `usageChanged()` when it ends or is refused. The limit
  itself lives in `lib/limits.ts`; never type the number into a page. The wording follows `lib/donate.ts`: it only
  says "Donate" once there is a donation page, and never promises that person a higher limit.
- Popups use `DIALOG_CLASS` (`components/topic/topic-dialog.tsx`): way out on the left, main button on the right.
- Results: `WorkOn` and `WentWell` (`feedback-panel.tsx`) with `MetricsCards` (gauges as rows) beside them are the centre;
  nothing but an off-topic warning goes above them. Then `PracticeDrills`, `SpeechTimeline` in a teal bubble,
  `PaceConsistency`, `FillerBreakdown`, `TranscriptView`. `Rating` always says the word, never colour alone.
- Charts (`components/history/progress-chart.tsx`, which also exports `Bars`): rounded bars, the newest in teal, older
  ones grey, the target as a faint band. The answer comes first in words, plus an `sr-only` sentence.
- Primitives in `components/ui/`. Icons: `lucide-react` only. No emoji.

## 6. UX (when the product owner says "UI", it always means UI and UX)

- **Main action in the first phone screen.** At 375×812 the main button's bottom must be under 812px
  (`button.getBoundingClientRect().bottom`). Shorten copy before moving things.
- **Everything is reachable from anywhere**, in one or two presses, without the footer or the home page.
- **Things that belong together sit together** (Record and Upload) and look like it.
- **No empty steps.** If the next thing is obvious, do it and leave a way to change it.
- **One popup at a time**, only when the answer changes what happens next, and also changeable from the page after.
- **Say the answer, then the detail.**
- **Limits are never a surprise.** Show what's left before someone starts. At the limit say why, when it ends and what
  still works; never disable something that would still work.
- **One thing per screen.** Ask of every control: does someone need it before their first press? If not, it goes in Options, Filters
  or More. Count what's pressable in the main area: about five is right, ten is too many.
- **Tucked, never secret.** The button that opens it has a word on it, and the page says what's on ("Script on").
- **Never tuck away:** consent and privacy notices, anything asked before a speech (`QaAsk`), microphone prompts and
  problems, errors, limits that are close or reached.
- **While recording, get out of the way.** Options goes too; what was switched on (script, live count) stays.
- **Keep the place** for anything that loads late, so nothing jumps.
- The forward action is orange; destructive or reset actions are ghost or `variant="destructive"`.

Rules learned along the way (the stories are in `HISTORY.md` beside this file):
- A routine step can always be skipped; ticking is a help, never a gate.
- Anything meant for paper is SVG or text (no canvas), never splits a section or table row across pages, and
  says what its numbers are measured against.
- Anything shared outside the app shows numbers only by default; words, names and topics are opt-in.
- A keyboard shortcut only acts when focus isn't on a control that already uses that key, says it exists where
  it's used, and can be turned off.
- Anything that opens a popup by itself shows once, and every way of closing it counts as "seen".
- Every email we send says why it came and has a one-click unsubscribe; nothing is emailed without an explicit
  opt-in.
- Code-written advice shown next to Claude's must only fire on the same thresholds as the cards, and say where
  it came from.
- A long list of clickable items is ONE Tab stop with arrow keys inside (roving tabindex), never 700 Tab stops.
- A new top-bar link must be measured at 320, 375, 640 and 768 logged out (the widest case); hide it at a
  breakpoint and give it another way in.
- Anything that depends on the user's day or time is worked out in the browser (`useSyncExternalStore` with a
  `null` server snapshot), never from the server's UTC clock.
- Every popup uses `DIALOG_CLASS`; every page's main button is `h-12`.
- Any new fixed or pinned bar calls `useBarHeight`; a `has-[:focus-visible]` ring only works on a real ancestor.
- A popup with no button behind it sets `finalFocus`; never put first focus on a one-way action.
- If a press removes or disables the focused button, move focus somewhere useful.

## 7. Motion

One ease, `cubic-bezier(0.23, 1, 0.32, 1)` (`EASE` in `components/motion.ts`). Answers to a press stay under 300ms; a
one-time entrance can take 600ms. Animate `transform` and `opacity` only. Everything is off, or instant, with
`prefers-reduced-motion`. CSS first, then the Web Animations API; no motion library.

| Piece | What it does | Use it for |
|---|---|---|
| `.say` | a bubble grows out of its tail; the coach answers a beat later | a bubble that appears |
| `useSlidingPill` + `.pill` / `.pill-item` | the teal highlight slides to the new choice | menus, tabs, steps |
| `slideIn(el, 1 or -1)` | new content comes from the side you're heading to | steps, pages of a list |
| `useMovingRows` | rows glide to their new place, new ones fade in | filtering, deleting |
| `.popup` (automatic in `DialogContent`) | a popup grows out of the button that opened it and goes back into it | every popup |
| `.count-up` + `.sweep` | a number climbs to its value once, the dial's dot sweeps with it | results |
| `.grow-up`, `.grow-mid` | bars rise into place, a beat apart | small pictures, the runs wave |
| `.press-spring` | squish and bounce | main buttons (automatic) |
| `.shake` | a small "no" | error messages |
| `.pop-in`, `.beat`, `.icon-in` | a check pops in, the clock beats, an icon turns in | success, last 3 seconds, theme button |
| `.word-in`, `.talk` | the logo says a tip word by word | the waiting screen |
| `<details>` | opens by growing | questions |

- **Practice is never kept waiting.** In the workspace nothing over 300ms, and nothing blocks the next press. Slow, drifting
  motion is for the home hero and pictures nobody is waiting on. Leaving is faster than arriving.
- **Motion answers a person.** On load, at most one moment per screen. No endless loops beside text, no fade-up on
  every section.
- The more often something is used, the less it moves. Keyboard shortcuts don't animate.
- Pressing twice quickly must not jump: start from where things are now.

## 8. Sound

Quiet Web Audio sounds made in `components/ui-sounds.tsx`, no files. On by default (product owner's call); the speaker
button in the top bar mutes them. Every button gets "tap" by itself. For another one use `data-sound`, or `playSound()` for
something that isn't a press: `select` (go somewhere, pick a choice), `pop` (something opens), `on` / `off` (automatic for
switches), `tick` (sliders, steppers), `wheel` + `land` (the topic wheel), `drop` (a file lands), `start` / `stop`
(recording), `success`, `done` (feedback is ready), `error` (automatic with `.shake`), `none`.

- Never on hover, typing, scrolling or focus. Always with something visible. Nothing depends on hearing it.
- **Silent while the microphone records** (`holdSounds(true)`), or the app would record itself.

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

## 11. Before you ship any UI change

- [ ] Nothing left from the "Old look" column in the files you touched. This should print nothing new:
      `grep -rnE "border-t border-foreground|border-foreground/30|uppercase|font-black|divide-y border-y" app components`
      (known and fine: the award line, the account initial, `components/home/*`, `components/report/*`).
- [ ] `grep -rnE "shadow-(sm|md|lg|xl)" app components` prints nothing new: use `lift` or `press`.
- [ ] Count: one orange button, about five things to press in the main area, no two tinted boxes in a row.
- [ ] Everything on the never-tuck-away list shows without a press.
- [ ] Screenshots at 1280px and 375px, light and dark; no sideways scroll at 320px
      (`document.documentElement.scrollWidth === innerWidth`).
- [ ] Worst case: a long name, no data, one item, many items.
- [ ] Keyboard pass: every control reachable, visible focus, nothing hidden behind fixed bars.
- [ ] Lighthouse accessibility 100 (or each failure explained) on changed pages; contrast in both themes.
- [ ] Reduced motion: page reads correctly with animation off.
- [ ] Main action visible without scrolling on a phone.
- [ ] `npm test`, `npx tsc --noEmit`, `npx eslint .` and `npx next build` pass. After switching branches or installing
      packages, delete `.next` and restart the dev server.
- [ ] New file or class used across pages? Add it here. Big design change? Add a line to the log.

## Design log

Newest first: date, what changed, why, where. Entries from before the redesign are in `HISTORY.md`; they describe the
old look, so take the reasons from them, not the styling.

- **2027-01-02: The home page became a place.** The Acoustic Seascape: a 3D sea with our logo as a monument, walked sideways in six
  stops or read as one page. A landing-only exception to the flat rules; the app didn't change. Lessons: a canvas that was
  handed back can't be reused, so make a new one each time (Next.js keeps a hidden page's elements when you leave); the first
  client render must match the server's, so the theme waits for hydration; an overflowing box that lines up at the bottom
  cuts off its top, so use auto margins. `components/home/sea/*`, `lib/home/*`, `app/(app)/page.tsx`.
- **2027-01-02: Results open on "What to work on".** It sat in a narrow side column, below the numbers. It is now the one big
  coach bubble (summary, then the fixes), with the three numbers as rows beside it and what went well under it. Since last
  time, redo and topic of the day moved from above the coaching to below it. Pace across the take, Q&A and topic of the day
  lost their tint, so boxes don't pile up, and Redo is the only orange button in the results.
  `components/results/{results-view,feedback-panel,metrics-cards}.tsx`.
- **2027-01-01: Calm, one thing per screen.** Practice pages and results showed too much at once. Extras moved behind Options,
  Filters and More; lists and settings became rows with hairlines instead of stacked boxes; two depths (`press`, `lift`)
  replaced "no shadows ever". Record shows the topic, kind of speech, dial, voice level and Record. The kind of speech can now
  be picked by hand (it used to be only the coach's guess), and that sets the pace target. **Rules: tucked, never secret;
  never tuck away consent, privacy, a question asked before a speech, or a problem; hairlines between rows only.**
  `app/globals.css`, `components/ui/{drawer,popover,more-menu,fold,pill-select}.tsx`, `components/record/*`, `components/topic/speech-setup.tsx`.
- **2026-12-28: Time cards.** `/timer` (public) and an Impromptu "Time signals" switch. A second deliberate
  exception to the palette: `--signal-green/yellow/red`, only for these cards, always with a shape (circle, triangle,
  stop sign) and a word. On `/timer` the whole panel takes the card's colour so the back of a room can see it; its
  buttons sit in a paper-coloured pill so they stay readable. One colour change per card, never flashing.
  `components/timer/*`, `lib/timer/*`. `Stepper` moved to `components/ui/stepper.tsx`.
- **2026-12-24: Memorize mode.** `/memorize`, open to everyone, listed in the Practice and side menus but not the phone
  switch (only four fit at 320px). Left: script row, a "ROUND 3 OF 6" eyebrow over a giant teal "50%", six progress bars,
  Back a level (outline) and Next round (orange), Lines to work on, an optional Final take box. Right: the script in large
  type; hidden words are underlined blanks sized to the word (real buttons named "Peek"), and peeked words get the soft
  orange highlight. Phones: controls, then the script, then the extras. `components/memorize/memorize.tsx`.
- **2026-12-24: Topic of the day.** A "Today's topic · #N" box under the hero on home (coach bubble, accent, one
  orange "Try today's topic"), the same label in the Impromptu topic box with a "Today's topic" ghost button
  beside "New topic", and on results a box with four coloured squares, each with its label and rating in words
  (colour is never the only signal), plus "Share your grid". The squares use green, amber and red only as a
  data mark, like Wordle. The day comes from the browser, so the server renders an invisible placeholder of the
  same size. `components/daily/*`.
- **2026-12-24: Home, fuller.** The product owner saw too much white space. "How it works" sits on a tinted band across the
  page, its three examples are equally tall, the "um" bubble fills its column, and the privacy promise moved beside the questions, where
  there was an empty column. The slogan is the biggest text; section headings are one size under it. The example speech plays
  once, when you can see it, with Stop and Play again (it used to loop with no way to stop). "How it works" opens by saying what the app is.
  **Rules: sections on public pages get `py-12 sm:py-16`, no more; no column with only a heading in it; anything that moves by
  itself for over 5 seconds needs a stop button.** `components/home/*`, `app/(app)/page.tsx`.
- **2026-12-23: Q&A feedback you can learn from, and a voice picker.** The coach's reply fills in while it's written
  (no blank wait): the reaction bubble, "What you said" (folded, the line to fix marked), scores and a 7-item
  checklist side by side, What worked / Fix this first (with "You said / Try"), a teal model answer labelled Point,
  Reason, Example, Close with Hear it, and Practice this. The coach reacts once per answer: a hop (great), a nod
  (good), a thoughtful tilt (needs work), said in words under it too; off with reduced motion. The summary leads with
  "Your plan for next time" (teal, 3 numbered steps), then the checklist as bars, weakest first, then every answer
  as a fold-out. Voice: a picker dialog (natural voices first, each with Hear, then the device's own voices marked
  robotic), opened from "Voice" in the top bar; on phones the setup row is left out so Start stays on screen.
  `components/qa/qa-session.tsx`, `voice-panel.tsx`, `coach.tsx`, `app/globals.css`.
- **2026-12-23: Q&A coach, and the one blue.** Q&A practice after an impromptu run is a full-screen page with no top
  bar (`app/questions/[id]`), so nothing competes with the question; Exit goes back. The coach is the logo with a
  **blue glow** (`--aura`, `bg-aura`): a deliberate exception to the palette, the product owner's call, used nowhere
  else. It marks the coach as someone talking with you. Five states (idle, speaking, listening, thinking, reacting;
  `.coach` in globals.css), all said in words for screen readers, and different without motion too. The question is
  the h1, the reaction a coach bubble, the stronger answer a teal "you" bubble. **Rule: never open the microphone while
  the app is speaking; open it in the beat before recording, so recording starts at once.** `components/qa/*`.
- **2026-12-23: Home slogan.** "Build the confidence behind every great speech." plus one short line (product owner's pick). The
  example beside it and "How it works" say what the app does, so don't add that back under the slogan.
- **2026-12-23: Calmer practice pages.** They felt cluttered. The side menu hides (its button stays; the choice follows the
  account) and no longer repeats the Help menu. Record, Impromptu and Upload lost their intro sentence, "Optional", the
  lines between settings and the second links; Impromptu's length and thinking time moved beside the clock, "New
  topic" into the topic bubble. The topic popup no longer opens by itself on Record and Upload. **Rules: say a thing once per page; how it works goes behind its "?"; the middle
  holds only what you're about to do, choices sit in the side column.** `components/workspace-menu.tsx`,
  `components/record/practice-recorder.tsx`.
- **2026-12-22: Home says what the app is for.** A new visitor couldn't tell from "3 filler words in 18 seconds." The
  headline now says what you do and what you get, and the example is labelled "You give your speech" / "You get
  feedback", with a tip. "How it works" moved up, right under it. **Rule: the first screen says what the app does in
  plain words; the clever example comes second.** `components/home/hero.tsx`, `components/home/live-demo.tsx`.

- **2026-12-22: Longest clean stretch.** The best moment, said first: one sentence opens the "Where it happened" bubble
  and the stretch is a lighter band (`bg-muted`, which `.on-teal` turns into a pale wash) behind the timeline bars,
  with a legend entry. The printed report gets a pale band in its SVG. `lib/metrics/clean-stretch.ts`,
  `components/results/speech-timeline.tsx`.
- **2026-12-22: Warm up first, and fuller pages.** Warm up moved above Record and Upload in every menu, because it's what
  you do first. Its circle fills the right half of the panel and stays on every step, growing with each tick. Home: one
  question open at a time, teal with its answer under it (five teal bubbles broke the three-tail rule); the three steps
  line up. About: "How it works" is four pictures of one example, and the section labels are plain headings. Support: tinted
  boxes. The footer got a sound wave. `components/warm-up/*`, `app/(app)/page.tsx`, `app/(app)/about/page.tsx`.
- **2026-12-22: Settings follow the account.** Light or dark, sounds and the practice and History switches are saved with
  the account and come back at login; logging out goes to light mode. **Rule: a new switch people expect to be
  remembered goes in `lib/settings/settings.ts` and uses `useSetting`, not its own localStorage key.**
  `/settings` (account menu) lists them all, plus goals, reminders, a download of your data, password and logging out everywhere; add new ones there too.

- **2026-12-22: Trying to break it.** From a reel's list of 19 tests. **Rules: a page you leave stays in memory
  (Next.js), so stop microphones and timers in the effect cleanup and make file links when the player appears
  (`FilePreview`). Unsaved work gets `useLeaveWarning`; logging out uses `leaveNow`. Dates in server components use
  `LocalDate`. No `maxLength` on boxes people paste into: show `CharacterCount`. Text people wrote gets `dir="auto"`.
  Rows of controls wrap, so very large text fits.**
- **2026-12-22: Redesign: a conversation.** The old look felt generic. The type-specimen look (hairline rules,
  a giant word per page, small caps labels, 8px boxes, Archivo) made way for speech bubbles, the shape of the logo.
  Same colours, by the product owner's choice. Lexend for everything; gauges instead of big numbers on results; a side menu on
  the practice pages; Record and Upload grouped on an orange tint; Help in the top bar instead of only the footer;
  sounds for the topic wheel, choices, switches and "feedback ready"; motion that answers a press. Bubbles and tokens in
  `app/globals.css`, helpers in `components/motion.ts`, links in `components/nav-links.ts`.
- **2026-12-22: Question marks and livelier pictures.** People had to guess what "runs", "pace" or "duplicates" meant. A "?"
  beside them opens a popup with a picture, growing out of the "?" (all popups do now). Runs left became a sound wave, the
  recording dial and upload circle got sound rays, the results dials sweep, and empty pages show a small picture.
  `components/help/*`, `components/voice-rays.tsx`, `components/usage/run-wave.tsx`, `components/empty-picture.tsx`.
- **2026-12-22: Runs left.** Record, Impromptu and Upload show how many of today's runs are left; at the limit a message says
  when the next one opens and how support raises the limit. `components/usage/runs-left.tsx`, `app/api/usage/route.ts`,
  `lib/limits.ts`.
