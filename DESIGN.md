---
name: Learn2Speech
description: A speech coach drawn as a conversation, your words in teal bubbles, the coach's in pale ones, orange for anything you can press.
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

Everything is round, flat and roomy. There are no lines around things, no shadows and no gradients: a change of
colour is enough to show where one thing stops and the next begins. The typeface, Lexend, was made to be easy to
read. Motion and sound are small, and answer something you did.

It has to work for a ninth grader and still look professional to an adult, so copy is short and literal, and every
example is labeled as an example.

**Key Characteristics:**
- Speech bubbles for speech; the same rounded shape without a tail for everything else.
- One typeface, Lexend.
- Flat colour, no lines, no shadows.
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

### Named Rules
**The Sentence Case Rule.** No all-caps labels. The award line is the one exception.

**The Width Is Data Rule.** Letters only change width to show pace.

## Layout

One 90rem column with 24px gutters. On monitors wider than about 1670px the base text size grows with the screen, so the
whole app scales up instead of sitting small in the middle. Practice pages have a side menu on wide screens and a switch on phones. Results
pair a wide column (timeline, words, transcript) with a narrow one (what to work on, what went well, drills). Sections
are separated by space, not lines. On phones everything stacks in reading order.

## Elevation & Depth

**The Flat Rule.** No shadows, gradients or glass. A box inside a tinted box is paper-coloured.

## Shapes

Bubbles and boxes 28px, a box inside a box 20px, fields 16px, and a full pill for anything you press. A bubble's tail is
the logo's sharp corner: bottom right when you speak, bottom left when the coach does.

**The Tail Rule.** Only speech gets a tail. At most three on a screen, and never one inside another.

## Components

### Buttons
Pills, 48px tall for main actions. Primary is orange; the quiet one beside it is the tint (paper when it sits on a
tint). Pressing squishes them slightly; focus shows a teal ring.

### Choices
A pill-shaped track. The chosen item is teal, and the teal slides to a new choice.

### Navigation
Practice, History and Progress on the left; Help, sound, theme and account on the right. On the practice pages the
side menu groups Record and Upload in one orange-tinted bubble, and its top button hides it.

### Recording dial (signature)
A round teal clock with the main button under it. Short lines around it, like sound coming off it, swell with your voice.

### Results (signature)
The coach's summary types itself into a bubble. Three half-circle gauges show pace, fillers and pauses against their target
ranges. The timeline is your bubble, facing the coach's advice.

### Runs left
A sound wave with one bar for each of today's runs; used ones fade to grey. At the limit it becomes a message: why, when the next run opens,
what still works, and how support helps.

### Question marks
A small "?" beside any word, number or limit people may not know. It opens a popup with one line, a picture and a few short
points. The popup grows out of the "?" and goes back into it, so you never lose your place.

### Reports
Made for paper: plain, ruled, black on white. They do not follow the bubble look on purpose.

### Motion and sound
One ease, `cubic-bezier(0.23, 1, 0.32, 1)`. Answers to a press take under 300ms, one-time entrances up to 600ms, and all of
it stops under `prefers-reduced-motion`. Sounds are quiet, can be muted, and stay silent while recording.

## Do's and Don'ts

### Do:
- **Do** ask who is speaking, and pick the bubble from that.
- **Do** keep solid orange for things that can be pressed or dragged, plus filler marks.
- **Do** label every made-up result as an example.
- **Do** check both themes; every color has a light and a dark value in `app/globals.css`.

### Don't:
- **Don't** separate sections with lines, or put a border around a box.
- **Don't** add shadows, gradients or blurred glass.
- **Don't** put a small label above every heading.
- **Don't** add testimonials, user counts or prices that are not real.
- **Don't** add another typeface.
