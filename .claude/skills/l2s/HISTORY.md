# Design log before the redesign (up to 2026-12-22)

These entries describe the old type-specimen look. Read them for why something behaves the way it does, never for
how it should look now: `SKILL.md` and `DESIGN.md` say that. The lasting rules were copied into `SKILL.md`, section 6.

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
