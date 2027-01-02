---
name: Learn2Speech
description: A speech coach drawn as a calm conversation, your words in teal bubbles, the coach's in pale ones, orange for anything you can press, hairlines instead of boxes, one thing to do per screen.
colors:
  neutral-bg: "#F3F5F4"
  ink: "#0E1314"
  muted-ink: "#556062"
  line: "#D8DEDC"
  teal: "#0F5E68"
  teal-mark: "#1B8591"
  teal-foreground: "#E8F3F3"
  orange: "#C4521C"
  orange-foreground: "#FFFFFF"
  destructive: "#B3261E"
  tint: "#E1EBEB"
  dark-bg: "#0C0F10"
  dark-ink: "#E4EAE9"
  dark-tint: "#123137"
  dark-teal: "#0D3A41"
  dark-teal-mark: "#4FB3BC"
  dark-orange: "#E8793F"
typography:
  display:
    fontFamily: "Lexend, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Lexend, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Lexend, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  number:
    fontFamily: "Lexend, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Lexend, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Lexend, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  field: "16px"
  inner: "20px"
  bubble: "28px"
  full: "9999px"
spacing:
  gutter: "24px"
  box: "36px"
  block: "56px"
  block-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.orange-foreground}"
    rounded: "{rounded.full}"
    height: "48px"
    padding: "0 24px"
    boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.22), 0 1px 2px rgb(14 19 20 / 0.12)"
  button-quiet:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "48px"
    padding: "0 24px"
  bubble-you:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.teal-foreground}"
    rounded: "{rounded.bubble}"
  bubble-coach:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
---

# Design System: Learn2Speech

The practical version, with class names, components and a checklist, is `.claude/skills/l2s/SKILL.md`. If the two
disagree, this file wins and the other should be fixed.

## Overview

**Creative North Star: "A conversation with your coach"**

Our logo is a speech bubble with a waveform in it, and the site is built from that shape. What you said sits in a teal
bubble, as if you sent it. What Learn2Speech says back sits in a pale bubble facing the other way. You always
know who is talking.

Everything is round, calm and roomy. A page shows the one thing you came to do; the rest is one press away. Lists and
settings are rows with a hairline between them, not boxes stacked on boxes. Flat colour does most of the work, and only
two things have depth: what you press, and what floats above the page. The typeface, Lexend, was made to be easy to
read. Motion and sound are small, and answer something you did.

It has to work for a ninth grader and still look professional to an adult, so copy is short and literal, and every
example is labeled as an example.

**Key Characteristics:**
- Speech bubbles for speech; the same rounded shape without a tail for everything else.
- One typeface, Lexend.
- Flat surfaces, hairlines between rows, depth only on what you press and what floats.
- One thing to do per screen. Extras are tucked away, and anything tucked away that is on says so.
- Solid orange means "you can press or drag this".
- Light and dark themes with the same roles.

## Colors

The original palette: a cool neutral ground, one deep teal and one burnt orange, each with a fixed job.

### Primary
- **Action Orange** (#C4521C, dark theme #E8793F): buttons, the slider handle, the tutorial outline, and filler-word marks.
- **Pair tint** (orange at 20%, 32% in dark): behind Record and Upload, a practice drill, and the daily-limit message.

### Secondary
- **Teal** (#0F5E68, dark theme #0D3A41): your bubbles, the recording dial, the footer and the chosen item in a menu.
  Text on it is #E8F3F3.
- **Teal mark** (#1B8591, dark theme #4FB3BC): waveforms, bars and progress.

### Neutral
- **Paper** (#F3F5F4, dark #0C0F10): the page.
- **Tint** (#E1EBEB, dark #123137): the coach's bubbles, boxes and quiet buttons. In the dark theme the coach's bubbles
  turn grey, because the two teals would be too close to tell apart.
- **Ink** (#0E1314, dark #E4EAE9) and **Muted Ink** (#556062, dark #8B979A): text.

### Named Rules
**The Time Card Exception.** The speaker's time cards (`/timer` and Impromptu) use a real green, yellow and red
(`--signal-*`), the same in both themes, because that is what timekeepers' cards look like. Nothing else uses them.
Each card always has its own shape (circle, triangle, stop sign) and a word.

**The 50/30/20 Rule.** About half of any screen is neutral, about a third teal, and the rest orange. Solid orange is never
a background.

**The Press Rule.** If it is solid orange and bigger than a word, it can be pressed or dragged.

**The One Orange Rule.** One solid orange button per screen. A second action is the quiet tint; a third goes in a menu.

## Typography

**Font:** Lexend for everything, loaded with `next/font/google`. Archivo is loaded only for the pace slider on the home
page, whose letters squeeze and stretch with speed.

### Hierarchy
- **Display** (700, 2.25 to 3rem): the h1 on public pages.
- **Headline** (700, 1.875 to 2.25rem): the h1 on practice pages.
- **Title** (600, 1.5rem): sections. Smaller parts use 1.125 to 1.25rem.
- **Number** (700, 3 to 4.5rem, tabular): a result, a streak, the clock.
- **Body** (400, 1 to 1.125rem, up to about 65 characters a line).
- **Label** (500, 0.875rem): field names and captions, in sentence case.

Headings are balanced (`text-wrap: balance`) and paragraphs avoid a lonely last word (`text-wrap: pretty`). Every clock,
counter, score, percentage and date column uses tabular numbers, so nothing jitters as it changes.

### Named Rules
**The Three Levels Rule.** A screen has at most three levels of text: one thing that is clearly biggest, the normal text,
and muted small text. If a fourth seems needed, something should be tucked away or cut.

**The Sentence Case Rule.** No all-caps labels. The award line is the one exception.

**The Width Is Data Rule.** Letters only change width to show pace.

## Layout

One 90rem column with 24px gutters. On monitors wider than about 1670px the base text size grows with the screen, so the
whole app scales up instead of sitting small in the middle. Practice pages have a side menu on wide screens and a switch on phones. Results
open on what to work on, with the three numbers beside it; everything under that is full width, or two even columns. Pages that
are read or filled in (settings, tips, legal, sign-in) keep one column of about 44rem. On phones everything stacks in
reading order.

**The Space First Rule.** Sections are separated by space and a heading. Spacing steps up with importance: 8 to 12px inside a
group, 24px between groups, 56px or more between sections.

**The Hairline Rule.** Things in a list, and settings in a group, are rows with a 1px line in the border colour between
them. The line goes between rows only: never around a box, never under a heading, never doubled.

**The One Box Rule.** A tinted box holds one thing worth noticing: a coach's message, a tool, a chart. Two tinted boxes in
a row means one of them should be rows, or plain text.

### What to show

**The One Thing Rule.** A page opens on its main action, what that action needs, and nothing else. On Record that is the
topic, the kind of speech, the dial with your voice level, the time, and Record. Everything else waits in Options.

**The Tucked, Never Secret Rule.** Tucked-away controls sit behind one clearly named button ("Options", "Filters", "More"),
never an icon by itself. When something inside is switched on, the page says so next to that button ("Script on").
The same control never appears both inside and outside.

**The Never Hide Rule.** These always appear on the page by themselves, without a press: consent and privacy notices,
anything we ask before a speech (such as Q&A with your results), microphone prompts and problems, errors, limits that
have been reached or nearly, and what happens to sound while a live tool is listening.

## Elevation & Depth

Flat by default. Two kinds of depth, each with a job, and nothing else gets one.

- **Press** (`--press`): a 1px light line along the inside top edge and a very small shadow. Solid buttons, the recording dial, the
  knob of a switch. It says "this moves when you push it".
- **Lift** (`--lift`): one soft shadow pulled in under the thing, plus a hairline ring. Menus, popovers, drawers, popups
  and bars that float over the page. It says "this is above the page and will go away".

**The Two Depths Rule.** Boxes, bubbles, cards, rows, charts and fields stay flat. Never stack two shadows, never use
a shadow to separate things on the page, and no gradients or glass. A box inside a tinted box is paper-coloured.

## Shapes

Bubbles and boxes 28px, a box inside a box 20px, fields 16px, and a full pill for anything you press. A bubble's tail is
the logo's sharp corner: bottom right when you speak, bottom left when the coach does.

**The Tail Rule.** Only speech gets a tail. At most three on a screen, and never one inside another.

## Components

### Buttons
Pills, 48px tall for main actions. Primary is orange; the quiet one beside it is the tint (paper when it sits on a
tint). Solid ones have the Press depth. Pressing squishes them slightly; focus shows a teal ring.

### Rows
A label and its value on the left, one control on the right, 12 to 16px above and below, a hairline between rows. Settings,
History, past sessions, lists of tips and the contents of a drawer all use them.

### Options: drawer, popover, menu, fold
- **Drawer** for a group of settings: slides in from the right on wide screens and up from the bottom on phones.
- **Popover** for a handful of filters beside the thing they change.
- **Menu** ("More") for actions on one thing: rename, share, print, delete.
- **Fold** for reading: detail that supports an answer already on the page.

### Choices
A pill-shaped track. The chosen item is teal, and the teal slides to a new choice.

### Navigation
Practice, History and Progress on the left; Help, sound, theme and account on the right. On the practice pages the
side menu groups Record and Upload in one orange-tinted bubble, and its top button hides it.

### Recording dial (signature)
A round teal clock with the main button under it. Short lines around it, like sound coming off it, swell with your voice.
Above it, two pills side by side: what the speech is about, and what kind of speech it is, which sets the pace target.
Under it, Options. While recording, only the clock, your voice and Stop stay, plus your script or live count if you turned
them on.

### Results (signature)
"What to work on" is the centre of the page: one large coach bubble that opens with the summary typing itself in, then
the fixes, most important first. Beside it, never in a box, the three numbers are rows: a half-circle gauge for pace, fillers
and pauses against its target range. What went well sits under the bubble. Everything below backs the centre up, in this order:
both takes of a redo, drills, the detail behind the numbers, questions, your recording (your bubble), the transcript, and
the topic or script checks. On phones it is one column: what to work on, the numbers, what went well.

### Runs left
A sound wave with one bar for each of today's runs; used ones fade to grey. It lives in Options, and comes out onto the page when
three or fewer are left. At the limit it becomes a message: why, when the next run opens, what still works, and how
support helps.

### Question marks
A small "?" beside any word, number or limit people may not know. It opens a popup with one line, a picture and a few short
points. The popup grows out of the "?" and goes back into it, so you never lose your place.

### Reports
Made for paper: plain, ruled, black on white. They do not follow the bubble look on purpose.

### Motion and sound
One ease, `cubic-bezier(0.23, 1, 0.32, 1)`. Anything that answers a press takes under 300ms, and leaving is faster than
arriving. On practice pages nothing waits for an animation. Slow, drifting motion belongs to the home page's hero and other pictures
nobody is waiting on; a result may count up once. All of it stops under `prefers-reduced-motion`. Sounds are quiet, can be
muted, and stay silent while recording.

## The landing page (an exception)

The home page, and only the home page, may break the flat rules. It is a place: the Acoustic Seascape, a still sea with our
logo standing in it as a monument. It may use gradients, shadows, glow and slow motion. **None of that goes anywhere else**:
the signed-in app, the shared colour tokens and the workspace rules stay as they are. Its styles live in
`components/home/sea/sea.css`, which only `/` loads.

- **Same voice, grander room.** Same bubble, same teal and orange, same Lexend, same buttons. Orange in the scene marks one bar, the
  beacon and the award star; the button is still the only orange thing to press.
- **Light follows the walk.** Light theme: a pearl morning for three stops, then dusk and stars. Dark theme: moonlit mist to
  stars. From the fourth stop the words are light in both themes.
- **Words first.** Words, links and buttons are ordinary HTML that works before the scene loads and without it. Words sit
  on a veil or a panel, and must pass 4.5:1 against the brightest thing that can drift behind them.
- **Two ways through.** Sideways, six stops, or "Read all at once" as one ordinary page. Everything is in both.
- **Nobody waits.** A walk between stops takes at most 1.1 seconds, and any press or scroll can interrupt it.
- **Still is fine.** Less motion, no WebGL or data saver: a still drawing of the same place.

## Do's and Don'ts

### Do:
- **Do** ask who is speaking, and pick the bubble from that.
- **Do** keep solid orange for things that can be pressed or dragged, plus filler marks.
- **Do** label every made-up result as an example.
- **Do** check both themes; every color has a light and a dark value in `app/globals.css`.
- **Do** ask of every control: does someone need this before their first press? If not, tuck it away.
- **Do** keep a tucked-away thing's state visible when it is on.

### Don't:
- **Don't** put a line under a heading or a border around a box. Hairlines go between rows.
- **Don't** stack tinted boxes. Use rows, or plain text with space.
- **Don't** add a shadow to anything that isn't pressed or floating, and no gradients or blurred glass (the landing page is the one exception).
- **Don't** tuck away consent, privacy, a question we ask before a speech, or a problem.
- **Don't** put a small label above every heading.
- **Don't** add testimonials, user counts or prices that are not real.
- **Don't** add another typeface.
