# Feature map

Where each practice feature lives in the code, so you can open one feature and see all of its pieces.
Shared plumbing is listed at the bottom.

## Topic mode (type what your speech is about)

Optional: the "Add a topic" pill opens a popup for it (it never opens by itself), and the pill beside it picks the kind of
speech. Get feedback rejects keysmash topics. An accepted topic adds tips for that topic. The pace target comes from the kind
you picked, or from the topic when you didn't pick one. A kind works without a topic. Tests: `tests/speech-type.test.ts`.

| Piece | File |
|---|---|
| Speech types and their pace targets | `lib/topic/speech-types.ts` |
| Free keysmash check (browser and server) | `lib/topic/check-topic.ts` |
| Claude topic check (server, before transcription) | `lib/topic/classify-topic.ts` |
| Topic popup | `components/topic/topic-dialog.tsx` |
| "Can't evaluate that topic" popup | `components/topic/topic-rejected-dialog.tsx` |
| Topic pill, kind-of-speech picker and pace target | `components/topic/speech-setup.tsx` |
| Results section (on topic, tips) | `components/topic/topic-review.tsx` |

## Live filler counter (Record page)

Starts on for Impromptu and off for free practice, and a switch changes it. While you record, the browser's
speech recognition counts your ums. It only starts on by itself when it can run on your device; otherwise it
stays off and the switch says where the audio goes before you turn it on.

| Piece | File |
|---|---|
| Browser speech-recognition wrapper and support check | `lib/live-fillers/speech-recognition.ts` |
| Counting fillers in live text (same list as the results) | `lib/live-fillers/count-fillers.ts` |
| Hook: listen while recording, keep the count | `components/live-fillers/use-live-fillers.ts` |
| On/off switch with the privacy line | `components/live-fillers/live-filler-toggle.tsx` |
| The running count | `components/live-fillers/live-filler-counter.tsx` |

## Script mode (practice a written speech)

Paste your script, speak, and see what you skipped, what you added, and your pace in each part. The
comparison is done in code. Claude only adds a comment and tips.

| Piece | File |
|---|---|
| Types | `lib/script/types.ts` |
| Compare script with transcript (word matching, per-part pace) | `lib/script/compare-script.ts` |
| Script popup | `components/script/script-dialog.tsx` |
| Script line with "Show my script" | `components/script/script-bar.tsx` |
| Hook: the script and its popup | `components/script/use-script.tsx` |
| Results section | `components/script/script-review.tsx` |

## Redo a speech (side-by-side compare)

"Redo this speech" on a results page opens `/record?redo=<id>`, which reuses the earlier topic and script. The
new results then show both takes side by side, right under "What to work on" and the three numbers.

| Piece | File |
|---|---|
| Read `?redo=` and load the earlier take | `lib/redo/load-redo.ts` |
| Hook used by the Record page | `components/redo/use-redo.ts` |
| "Redoing ..." banner | `components/redo/redo-banner.tsx` |
| Side-by-side table on results | `components/redo/redo-compare.tsx` |
| "Redo this speech" button | `app/(app)/history/[id]/page.tsx` |

## No-um game (/no-um)

Talk as long as you can; the run ends at the first filler word. Open to everyone, free, nothing recorded or
uploaded. Uses the browser's speech recognition with the live counter's privacy rule: on-device starts straight
away, a browser speech service only after "Allow and start" (not remembered), no recognition shows a link to Warm
up. Only a confirmed (final) result ends a run for a filler; the score stops where it was first heard. Also ends
after 3 seconds with no new words or fewer than 10 words in 10 seconds (back-to-back repeats count once). Leaving
the tab or a speech-service error means no score. The only thing stored is the best time, in localStorage
(`l2s-no-um-best`), cleared at log out and included in "Download your data". In the menus and side menu, not the
phone switch.

| Piece | File |
|---|---|
| Rules, best score, card wording (pure) | `lib/game/no-um.ts` |
| Listening, clock, result | `components/game/no-um-game.tsx` |
| Share card (no transcript) | `components/game/no-um-card.tsx` |
| Page | `app/(app)/(workspace)/no-um/page.tsx` |
| Tests | `tests/no-um.test.ts` |

## Impromptu mode

| Piece | File |
|---|---|
| Topic list, lengths (0:30 to 5:00), time rating | `lib/impromptu/topics.ts` |
| The `/impromptu` page (same recorder as `/record`, impromptu mode) | `app/(app)/impromptu/page.tsx` |
| Impromptu setup, length stepper and countdown | `components/record/practice-recorder.tsx` |
| Topic reel animation | `components/impromptu/topic-reel.tsx` |
| "How impromptu works" popup (first visit) | `components/impromptu/impromptu-intro.tsx` |
| Results section | `components/results/impromptu-review.tsx` |

## Time cards (/timer and Impromptu)

Green, yellow and red signals, like a timekeeper's cards. No AI, no migration, nothing about a speech is saved.

- **Impromptu:** a "Time signals" switch (off unless turned on; setting `time_signals`, follows the account, also on
  Settings). While speaking, the dial shows the card with its word and shape: green circle "Halfway" at half the
  length, yellow triangle "Wrap up" at the warning the dial already had (30 s left; 15 or 10 for shorter speeches),
  red stop sign "Time" at zero. No sound, and recording length and automatic stop are unchanged.
- **`/timer`:** open to everyone (not in the proxy), in the sitemap, Practice menu, side menu and footer (not the
  phone switch: a fifth button doesn't fit at 320px). 0:30 to 30:00 in 30 s steps, presets 1/2/3/5/7 minutes (not any
  league's rules), green and yellow marks chosen as time left (red is always the end). Counts down, then "+0:12". The
  whole panel takes the card's colour. A moved green mark says "Green", not "Halfway". Length and marks are locked
  while it runs. Nothing is saved: a reload goes back to 2:00.
- Time comes from timestamps, so a hidden tab stays right. Screen wake lock while running (carries on if refused).
  Full screen button only where the browser has it; on iPhone the panel grows to the screen's height once started.
  Space starts and pauses (the same `space_shortcut` setting). Ring at each card is off by default (1, 2 or 3 rings)
  and silent while muted or recording. Leaving the page pauses it. Screen readers hear each card once.

| Piece | File |
|---|---|
| Which card when, words, marks (pure) | `lib/timer/signals.ts` |
| Clock from timestamps, lengths, presets (pure) | `lib/timer/stopwatch.ts` |
| Page | `app/(app)/(workspace)/timer/page.tsx`, `components/timer/speech-timer.tsx` |
| Card shapes, colours, dial badge | `components/timer/time-card.tsx`, `app/globals.css` (`--signal-*`) |
| Wake lock | `components/timer/use-wake-lock.ts` |
| Ring sound | `components/ui-sounds.tsx` (`card`) |
| Impromptu switch and dial | `components/record/practice-recorder.tsx` |
| "?" popup | `components/help/help-topics.tsx` (`signals`) |
| Tests | `tests/timer-signals.test.ts` |

## Streak and weekly goal (History page)

"Days in a row" and a weekly ring ("2 of 3 practices this week") at the top of History. A practice is a finished
recording of 15 seconds or more that isn't a duplicate. Days are counted in the browser, in the user's own time
zone, and the week starts on their locale's first day (Sunday in the US). With no practice yet today, the streak
still shows yesterday's count. Deleting a recording takes it out of the streak (nothing is stored apart from
History). The goal (1 to 14, default 3) is saved in the account's `user_metadata.weekly_goal`, so no migration.

| Piece | File |
|---|---|
| Which recordings count, day keys, streak, best run, week count, goal check | `lib/streak/streak.ts` |
| Streak, goal ring and goal stepper (reads the time zone, saves the goal) | `components/streak/practice-streak.tsx` |
| Shown above the progress chart | `app/(app)/history/page.tsx` |
| Tests (time zones, daylight saving, week start, what counts) | `tests/streak.test.ts` |

## Progress page (/progress)

"Am I getting better?" One section per kind of practice (free practice, impromptu, script), never mixed. Each
opens with one to three sentences comparing the last 5 takes with the 5 before (fewer while there are fewer;
medians; fillers and pauses per minute; pace as distance outside each take's own target), then the best take
(30 seconds or more; score = fillers/2 + pauses/4 + words a minute off target/20 per minute, so 1 is the edge of
"good" for each), then three trend charts. Needs 3 takes for a trend. Respects "Start chart fresh". Linked in the
top bar from 768px, from History ("See your progress") and from the account menu.

| Piece | File |
|---|---|
| Takes, rates, trend, sentences, best take | `lib/progress/progress.ts` |
| One kind's section: sentences, best take box, trend columns | `components/progress/kind-section.tsx` |
| The page (query, fresh start, empty state) | `app/(app)/progress/page.tsx` |
| Tests | `tests/progress.test.ts` |

## Personal goals

Set on the Progress page ("Your goals" row, a popup with optional boxes): a pace range, most filler words a minute,
most long pauses a minute. Every results page then shows "Your goal, 130–150: Met" or "Missed, 8 too slow" under
each number, judged when the page is shown (so old recordings are re-judged when a goal changes, with no
re-analysis). The gauges and ratings keep the coaching targets, because Claude's feedback was written against them.
A typed topic's pace target wins over a personal pace goal. Claude is never told the goals.
Saved in the account's `user_metadata.goals` (no table, no migration; deleted with the account). The server never
trusts the saved values: `readGoals` drops anything out of range before a page uses it.

| Piece | File |
|---|---|
| Goal shape, limits, reading saved goals, form checks, hit or miss | `lib/goals/goals.ts` |
| "Your goals" row and popup form | `components/goals/goals-row.tsx` |
| Hit or miss line under each number | `components/results/metrics-cards.tsx` |
| Reads the goals for a result | `app/(app)/history/[id]/page.tsx` |
| Tests | `tests/goals.test.ts` |

## Filler breakdown by word (results page)

"Your filler words" under the three numbers: a sentence with the answer ("“Um” is 67% of your filler words. 2 fewer
than your last take."), then a bar per word with its count, its share (only from 5 fillers up) and up/down since the
last take (the redone take for a redo). Words you stopped saying are listed at 0. Only the words in
`lib/metrics/fillers.ts` count; "like" and "you know" are left out on purpose, and the page says so.
`FILLER_COUNTED_SINCE` records the day each word started counting, so a word added later is never compared with
takes from before it ("not counted last time").

| Piece | File |
|---|---|
| Counted words and the day each started counting | `lib/metrics/fillers.ts` |
| Grouping, shares, change since last take, headline | `lib/metrics/filler-breakdown.ts` |
| The section | `components/results/filler-breakdown.tsx` |
| Picks the take to compare with | `app/(app)/history/[id]/page.tsx` |
| Tests | `tests/filler-breakdown.test.ts` |

## Warm-up (pre-speech checklist)

- `/warm-up` (Practice menu "Warm up"). Open to
  everyone, no login. Five steps: Breathe, Warm up your voice, Check your time, Set up, Go. A numbered list of
  the steps on wide screens (jump to any; a tick when done), "Step N of 5" on phones; Back / Next always work,
  ticking is optional. Go leads to Record or Impromptu.
- Breathing: press Start, three breaths of in 4 s / out 6 s (30 s). A teal circle grows and shrinks with the
  timer (50 ms steps, eased), with the words and seconds inside; Pause holds it, Start over resets. With
  reduced motion the circle stays still and only the words and seconds change. Screen readers hear each
  "Breathe in / out" once.
- Nothing is saved (ticks reset on leaving), so no privacy change. No health or anxiety advice; a test checks
  the copy for those words and for short items.

| Piece | File |
|---|---|
| Steps and timer (pure) | `lib/warm-up/warm-up.ts` |
| Page | `app/(app)/warm-up/page.tsx`, `components/warm-up/warm-up.tsx`, `components/warm-up/breathing.tsx` |
| Links | `components/site-nav.tsx`, `components/record/practice-recorder.tsx` |
| Tests | `tests/warm-up.test.ts` |

## Printable reports (take and week)

- **Take report**: "Print report" on a results page opens `/history/<id>/report`: date, length, kind and
  topic, the coach's summary, the three numbers with their rating and what they're judged against (and how
  they're measured), personal goals, filler words by word, the timeline (SVG), what went
  well and what to work on, and the transcript on its own page (untick "Include the full transcript" to leave
  it out). Fits one Letter/A4 page with long feedback.
- **Week report**: "Print a weekly report" on Progress opens `/progress/report`: the last 7 days in the
  reader's time zone (Previous week / Next week), runs and time spoken, typical pace / fillers / pauses
  (median) against the week before, goals met, and every run in a table. Names and numbers only.
- "Print or save as PDF" calls `window.print()`; the browser's dialog saves the PDF. No library, no server
  work. Print CSS (globals.css): white paper even in dark mode, 14 mm margins, smaller type, no splitting of
  sections or table rows; the top bar, footer, cookie notice and the report's own controls are `print:hidden`.
- Privacy: the take report says before printing that it contains the name, topic, comments and transcript.
- Tone: plain statements for a teacher; ratings say what they're judged against; AI-written parts say so.

| Piece | File |
|---|---|
| What goes on them (pure) | `lib/report/report.ts` |
| Take report | `app/(app)/history/[id]/report/page.tsx`, `components/report/take-report.tsx` |
| Week report | `app/(app)/progress/report/page.tsx`, `components/report/week-report.tsx` |
| Frame (print button, privacy note, transcript choice) | `components/report/report-frame.tsx` |
| Printed timeline | `components/report/print-timeline.tsx` |
| Tests | `tests/report.test.ts` |

## Longest clean stretch (results page and report)

"Your longest stretch with no filler or long pause was 47 seconds." Code only, nothing saved, works on old
recordings. Fillers (start to the end of their word in the transcript) and long pauses (start to start + length)
become intervals, are sorted and merged, and the biggest gap wins, counting before the first and after the last.
The edges are the first word's start and the last word's end, so silence before and after isn't "clean". No
interruptions at all: "Clean all the way through". No fillers but some pauses: says so. Under 5 seconds of speech:
nothing shown. The sentence opens the "Where it happened" bubble and the stretch is a lighter band on the timeline
(and a pale band on the printed report's timeline), with a legend entry and a line in the timeline's help popup.

| Piece | File |
|---|---|
| Intervals, gap, wording | `lib/metrics/clean-stretch.ts` |
| Sentence | `components/results/results-view.tsx` |
| Band on the timeline | `components/results/speech-timeline.tsx`, `components/report/print-timeline.tsx` |
| Report sentence | `components/report/take-report.tsx` |
| Tests | `tests/clean-stretch.test.ts` |

## Best and roughest 10 seconds (results page)

"Hear the difference", under the timeline: two play buttons, each with one line saying why it was picked and the
words said. While one plays, that stretch is outlined on the timeline and lit up in the transcript. Code only,
nothing saved, so old recordings get it. Not on the printed report or the tutorial.

- **Roughest**: the 10-second window with the most points, earlier on a tie: filler word 2, long pause
  mid-sentence 1, any pause over 3 s 3, unclear word 1 (at most 2 a window). A shorter pause at a sentence end or
  comma scores 0. It needs 3 points from fillers and pauses, so one "um" never counts and unclear words can't
  make a window rough alone. It opens about 2 s before its first slip.
- **Best**: about 10 s of the longest clean stretch, preferring fewer unclear words, then the start of a
  sentence; it stops at a sentence end after 8 s. Under 4 s of clean speech: no best moment, and a line says so.
- The two never share a word and both start and end between words. Under 30 seconds of speech: nothing shown.
  Poems and dramatic readings: pauses count against neither.
- Audio: the results page has one player, shared through `recording-audio.tsx`. No working audio (missing,
  unsupported, load error) leaves the words and drops the buttons; a jump that lands in the wrong place stops the
  clip and drops them too, so the wrong part is never played under that label.

| Piece | File |
|---|---|
| Picking the two windows (pure) | `lib/metrics/moments.ts` |
| Unclear word positions | `lib/metrics/unclear-words.ts` (`unclearPositions`) |
| Buttons, reasons and quotes | `components/results/moments.tsx` |
| Shared player, timeline outline and legend entry | `components/results/recording-audio.tsx` |
| Playing a span, stopping on time, failed jumps | `components/results/use-recording-audio.ts` |
| "?" popup | `components/help/help-topics.tsx` (`moments`) |
| Tests | `tests/moments.test.ts` |

## Filler words a minute (everywhere a filler rate appears)

One function for the rate, so the results card, Progress, goals, drills, redo comparison, share card and
printed reports agree. Minutes = the speaking span (first word's start to last word's end), so silence before
and after the speech doesn't lower the rate; pauses in the middle still count. New recordings save it as
`metrics.speakingMs` (inside the existing metrics JSON, no migration); older ones use their full length, so a
recording shows the same rate on every page. One decimal, no trailing ".0". Under 30 seconds no rate is printed
(the card says "Under 30 seconds, so rated as 30") and a filler goal says "Too short to judge"; for the rating and comparisons a short take
counts as 30 seconds, so 2 fillers in 20 seconds rates as 4 a minute, not 6. Bands: up to 2 "Few fillers",
up to 5 "Some fillers", more "Lots of fillers". Long pauses still use the full length.

| Piece | File |
|---|---|
| Span, rate, rating, wording | `lib/metrics/filler-rate.ts` |
| Saved span | `lib/metrics/calculateMetrics.ts`, `lib/metrics/types.ts` (`speakingMs`) |
| Users | `components/results/metrics-cards.tsx`, `lib/progress/progress.ts`, `lib/goals/goals.ts`, `lib/drills/drills.ts`, `lib/report/report.ts`, `lib/share-card/card.ts`, `components/redo/redo-compare.tsx` |
| Tests | `tests/filler-rate.test.ts` |

## Pace across the take (results page)

Did the speaker hold their pace, speed up or slow down? Code only, no AI, nothing saved, works on every old
recording (it reads the saved transcript's word times). The first and last few seconds are left out (10% of
the take, 3 to 10 seconds) because slow starts and finishes are normal. The rest is cut into equal parts: two
halves under 45 seconds, thirds up to 2 minutes, then about 30 seconds each (at most 8). Each part's pace
counts words starting in it over its speaking time only (pauses over a second left out, the drills' rule).
A part with under 8 words or 5 seconds of speaking isn't measured; under 2 measured parts, the section is
hidden. Score = (fastest - slowest) / average: up to 25% "Steady pace", up to 40% "A bit uneven", over that
"Uneven pace" (cautious until there's real data). Direction = first half of the parts against the second:
15%+ faster "sped up", 15%+ slower "slowed down", otherwise "up and down". Dramatic readings are described,
not judged. The display is a sentence plus a small line with each part's number over the target band. The
"Hold a steady pace" drill and the printed report's "Pace across the take" row use the same numbers.

| Piece | File |
|---|---|
| Parts, score, direction, wording | `lib/metrics/pace-consistency.ts` |
| Results section (sentence and line) | `components/results/pace-consistency.tsx` |
| Uneven-pace drill | `lib/drills/drills.ts` |
| Report row | `lib/report/report.ts` (`metricLines`), `components/report/take-report.tsx` |
| Tests | `tests/pace-consistency.test.ts` |

## Share card (results page)

- "Share card" in the results header opens a popup with a picture of the take's numbers: words a minute,
  filler words, long pauses, the length, the date, the logo and the site address. Never the transcript or
  audio; the recording's name and the topic only if their boxes are ticked (off each time it opens).
- Made in the browser on a canvas (no server, no public link, nothing uploaded). Square 1080x1080 or Story
  1080x1920 (footer kept clear of the bottom edge apps cover), light or dark; Archivo is loaded before drawing.
- Honest but never shaming: the numbers are the real ones; only good ratings get a label ("Good pace", "Few
  fillers", "Steady flow"); the top line is an improvement since the last take (per minute), else what went
  well, else "Another practice run done...".
- Share uses the Web Share API with the PNG where the browser can share files (most phones); otherwise only
  "Download picture". Cancelling the share sheet does nothing; a share error falls back to downloading.

| Piece | File |
|---|---|
| What's on it (pure) | `lib/share-card/card.ts` |
| Popup and drawing | `components/results/share-card.tsx` |
| Button in header | `app/(app)/history/[id]/page.tsx` |
| Tests | `tests/share-card.test.ts` |

## Quality of life (Record and uploads)

- **Space to start and stop** on Record and Impromptu (also "Start speaking now" while thinking). Only when
  focus isn't on something Space already uses (buttons, links, fields, the player, sliders, switches...), no
  popup is open and the key isn't held. Never "Record again" (that would throw away a take). A hint under the
  Start button says it exists; it turns off on the Settings page (`space_shortcut`).
- **Mic level**: the bars already showed the level in the mic check and while recording; now they also say
  when nothing has been heard for 5 seconds ("We can't hear anything..."), counting only while the audio
  engine really runs (iPhone Safari can start it paused), with the prefixed Safari AudioContext as fallback.
  The mic is still switched off by the recorder/mic check on stop, close and leaving the page.
- **Resumable uploads**: Supabase's TUS endpoint in 6 MB pieces with automatic retries; a failed upload says
  how far it got, and pressing Get feedback again with the same file carries on (unfinished upload address
  kept in localStorage by tus-js-client, only for your own folder and under 23 hours old). If the resumable
  route refuses before any byte is sent, it falls back to the ordinary upload. The row is only made after
  the file is stored, so nothing half-made is left. The waiting screen shows the percent.

| Piece | File |
|---|---|
| Space rules / hook | `lib/space-shortcut.ts`, `components/record/use-space-shortcut.ts`, `components/record/practice-recorder.tsx` |
| Quiet-mic warning | `components/record/volume-bars.tsx`, `components/record/mic-check.tsx` |
| Resumable upload | `lib/resumable-upload.ts` (tus-js-client), used by `lib/upload-recording.ts` |
| Upload percent | `components/upload/waiting.tsx`, `components/practice/use-get-feedback.tsx` |
| Tests | `tests/quality-of-life.test.ts` |

## Onboarding (first-run welcome)

A popup on the home page (where every sign-up path lands) the first time a new account arrives: three steps
(record, get feedback, redo), then "Record your first run" (the shortest path: no file needed), "See a
sample" (the /demo tutorial, labelled as a made-up example) or Skip. Shown once: any way of closing it counts.
Only for accounts made from 2026-12-21 (`WELCOME_SINCE`) with no recordings, so existing users never get it.
"Seen" is saved in `user_metadata.welcome` (follows the account) and in localStorage (`l2s-welcome-seen:<id>`,
so later visits skip the check). History's empty state now leads with "Record your first run".
The shared dialog (`components/ui/dialog.tsx`) now wraps Tab inside the popup: Base UI's trap let focus
slip out of popups that open by themselves.

| Piece | File |
|---|---|
| Who sees it | `lib/onboarding/onboarding.ts` |
| The popup and the check | `components/onboarding/welcome.tsx` (mounted in `app/(app)/page.tsx`) |
| First-recording prompt | `app/(app)/history/page.tsx` (empty state) |
| Tests | `tests/onboarding.test.ts` |

## Practice reminders (email)

Opt-in emails, set in the "Reminders" row on the Progress page. Weekly: on the day picked, in the user's own
time zone, only after 5 days with no finished practice. Speech date (optional, up to 90 days ahead): one email
2 days before (1 if the job missed the 2-day mark); while a speech is under a week away the weekly email
waits. Cap: nothing if an email went in the last 6 days. No AI. No table, so no migration: choices are in
`user_metadata.reminders` (re-checked on the server), what was sent in `app_metadata.reminders_sent` (users
can't edit it, so they can't get around the cap). Deleting the account deletes both.
Every email has a signed one-click unsubscribe link (`/unsubscribe`, a button so link scanners can't
unsubscribe people) plus `List-Unsubscribe` / `List-Unsubscribe-Post` headers for the mail app's own button.
Browser push notifications are not built: they need a service worker and only work for installed web apps on
iPhone; email first.

**Needs on Vercel (main project):** `CRON_SECRET` (16+ characters; Vercel sends it to the job and it signs
unsubscribe links, so changing it breaks links in emails already sent), `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY` and `EMAIL_FROM` (an address on a domain verified in Resend, with its SPF/DKIM records, or
emails land in spam). Without them the job does nothing. The job runs daily at 15:00 UTC (`vercel.json`;
Vercel runs crons only on production deployments). At most 80 emails a run, 0.6 s apart (Resend free plan:
100 a day).

| Piece | File |
|---|---|
| Rules, saved shapes, email text | `lib/reminders/reminders.ts` |
| Signed unsubscribe links (server only) | `lib/reminders/unsubscribe.ts` |
| Daily job | `app/api/cron/reminders/route.ts`, `vercel.json` |
| Unsubscribe (API + page) | `app/api/reminders/unsubscribe/route.ts`, `app/(app)/unsubscribe/page.tsx`, `components/reminders/unsubscribe-button.tsx` |
| Progress page row and form | `components/reminders/reminders-row.tsx` |
| Email headers | `lib/email/send-email.ts` |
| Tests | `tests/reminders.test.ts` |

## Practice drills (results page)

One or two short exercises after the coach's feedback, picked by code from the take's numbers (no AI, no
cost, nothing saved). Four rules: pace off target, filler words, long pauses, uneven pace (the "Pace across the take" measure, lib/metrics/pace-consistency.ts, when it
isn't "Steady pace"). A rule
only fires when the matching results card is not "good" (lib/metrics/describe.ts), so drills can't
disagree with the numbers. Gaps share one scale (0 = just past good, 1 = worst label); biggest first, a
second only at 0.5+ and never two pace drills. Free practice says a part of the take again (quoted from
where the problem was thickest), script mode re-reads a part of the script, impromptu draws a new topic.
Poems/dramatic readings skip the pause and uneven drills. Under 15 seconds: no drill.
"Practice this" goes to /record, /record?redo=<id> for script runs (brings the script back), or /impromptu.

| Piece | File |
|---|---|
| Rules, priorities, wording | `lib/drills/drills.ts` |
| Section after the feedback | `components/results/practice-drills.tsx` |
| Wired in | `components/results/results-view.tsx` |
| Tests | `tests/drills.test.ts` |

## Transcript tools (results page)

Play the recording, click any word to hear it from there (the word being said lights up and stays in view),
search the transcript (one word finds longer words; several words match in a row; Enter / Shift+Enter step
through), and download it as a .txt file. The words are one Tab stop with arrow keys inside. The tutorial gets
search and download but no player.
The audio link comes from `GET /api/recordings/<id>/audio`: owner only (RLS plus a user_id check), signed for
15 minutes, never public, never cached. The page swaps an old link while paused, fetches a new one once if
playback fails, and resumes from the same spot. The CSP's `media-src` allows the Supabase URL for this.

| Piece | File |
|---|---|
| Signed link for the owner | `app/api/recordings/[id]/audio/route.ts` |
| Player: link refresh, WebM length fix, current word, seek check | `components/results/use-recording-audio.ts` |
| Transcript with player, clickable words, search, download | `components/results/transcript-view.tsx` |
| Word at a time, search, file type, .txt text and name | `lib/transcript-tools.ts` |
| Tests | `tests/transcript-tools.test.ts` |

## Pause quality (results page, report)

Where each long pause fell, from the punctuation on the word before it: "6 pauses: 4 at sentence ends, 2
mid-sentence." Shown beside the pause count, never instead of it, so the count, dial, rating, History and
Progress are unchanged. Worked out from the saved transcript, so old recordings get it; no AI, no migration.

- `lib/metrics/pause-quality.ts`: `pauseQuality(pauses, words, dramatic)` and `kindAfter(word)`.
  Kinds: sentence (. ? ! …), clause (, ; : dash, its own mild group), mid (anything else). A pause right after a
  filler word is always mid (hesitation). Sentence-end pauses over 3 s (`LONG_END_MS`) are named, so the wording
  never says every sentence-end pause is good. Dramatic readings soften the mid-sentence line. A transcript of 20+
  words with no punctuation gives nothing (the transcriber gave none to go on).
- `components/results/metrics-cards.tsx`: `note` (the split) and `aside` (what it tends to mean, and that the
  punctuation comes from speech recognition) under the Long pauses dial. Needs `words` from results-view.
- `components/results/transcript-view.tsx`: mid-sentence pause pills are solid with ink text, the rest dashed;
  screen readers hear where each fell; the legend has both.
- `components/results/speech-timeline.tsx`: a pause's tooltip names where it fell.
- `components/report/take-report.tsx`: the split under the Measured table.
- `components/help/help-topics.tsx`: the pauses popup explains it.
- Tests: `tests/pause-quality.test.ts`.

## Most-used filler (results page, report)

One line under the Filler words dial: "“Um” made up 70% of your filler words." (or "Every filler word was “um”."),
the summary the "Your filler words" breakdown further down expands. Same line at the top of the report's Filler
words box. No new data, no AI, no migration; works on old recordings.

- `lib/metrics/filler-breakdown.ts`: `topFiller(fillers)`, using the breakdown's own grouping and rounding.
  Hidden under 5 fillers (`PERCENT_MIN`, where the breakdown also stops showing percentages) and when no word
  clearly leads: the top word must be at least half (`DOMINANT_SHARE`) and at least twice the next (`DOMINANT_LEAD`).
- `components/results/metrics-cards.tsx`: the `note` line on the filler Readout.
- `components/report/take-report.tsx`: the sentence in the Filler words section.
- `components/help/help-topics.tsx`: the fillers popup explains when it shows.
- Tests: `tests/top-filler.test.ts`.

## Time vs target (impromptu and script runs)

How close the run was to the length it was meant to be: "42 seconds under", "on time". Free practice has no
target, so nothing shows. No AI, no migration; old runs get it.

- `lib/metrics/time-target.ts`: `impromptuTime(actual, target)` and `scriptTime(actual, scriptWords, coverage, pace)`.
  Impromptu: on time within 10% of the run's own target (custom lengths from migration 0010 included). The Use of
  time rating is NOT recomputed or duplicated: it stays the saved `rateTimeUse` (15% Strong band) and the gap
  is written beside it, so 13% under can read "Strong" next to "16 seconds under".
  Script: no saved target, so the script's words at the run's pace range (120 to 160, or the typed topic's) give a
  window; inside is on time, outside is measured to the nearest end. Scripts under 30 words get nothing; running
  short with under 90% of the script said adds "You skipped part of it".
- `components/results/impromptu-review.tsx`: the Use of time row's detail ("1:18 of 2:00, 42 seconds under").
- `components/script/script-review.tsx`: a "Length:" line under the word count (needs `durationMs` from results-view).
- `components/report/take-report.tsx`: a "Length:" line in the header.
- Tests: `tests/time-target.test.ts`.
## Unclear words (results page, transcript)

"Words the transcriber found unclear": up to 5 words speech recognition was least sure of, each with "Hear it"
(plays just that word) or "Show" (finds it in the transcript when there's no player), and a Hide button for the
visit. Uses the saved per-word confidence, so old recordings get it; no AI, no migration, nothing stored.
Owner only: the results page, not the printable report or the share card.

- `lib/metrics/unclear-words.ts`: `unclearWords(words)`. Confidence under `THRESHOLD` (0.5, set low until
  checked on real and accented recordings), skipping fillers, numbers, words under 3 letters and capitalised
  words mid-sentence (names, jargon). One entry per word at its least clear moment. Under 30 judgeable words:
  nothing. Over 15% of the take unclear: no words, a "Hard to hear in places" note about the recording instead.
  Wording never says a word was said wrong.
- `components/results/unclear-words.tsx`: the list, inside `transcript-view.tsx` (which owns the player).
- `components/results/use-recording-audio.ts`: `playFrom(seconds, untilSeconds)` can stop by itself.
- Tests: `tests/unclear-words.test.ts`.

## Q&A practice (any finished recording's results, /questions/<id>)

After an impromptu run, a coach asks follow-up questions out loud and reacts to each spoken answer. "Ready for
questions?" sits under the detail behind the numbers on the results page (start, resume, review, flagged questions with their last
score). The session is full screen (no top bar): level Friendly 60 s / Judge 60 s / Grill 90 s, 3, 5 or 8 questions.
Each question: spoken (on-device voices only), a 3-second ready beat (the mic opens here), a countdown ring with
Done and a 10-second warning, then the coach's reaction (streamed, and spoken as soon as it's written), three
scores, one tip and a stronger answer. Flag, Try again (once), Next, then a summary worked out in code.
Migration **0017** (adds tables only; ask before running it).

- Limits and what uses what: `lib/qa/limits.ts` (3 rounds and 20 answers per person a day; app-wide
  `QA_APP_DAILY_ANSWERS` 200, `QA_APP_MONTHLY_ANSWERS` 2000, `QA_APP_DAILY_ROUNDS` 120, 0 = off). Round sizes that
  don't fit the answers left aren't offered. Counted in `qa_usage_log` (reserve, then count: `lib/qa/usage.ts`); an
  overlong clip counts as several answers (`billableAnswers`).
- Before a speech, Record, Impromptu and Upload ask "Want Q&A with your results?" (`components/qa/qa-ask.tsx`,
  setting `qa_offer`). "No" turns the results box into one line with "Turn it on"; recordings that already have rounds
  or flags always show it. Unanswered means yes.
- Audio is never stored: `lib/qa/transcribe.ts` sends it from memory to AssemblyAI Sync (one request), falling back to
  a direct upload plus their usual transcriber, checked every second and deleted from AssemblyAI after.
  **Before release:** AssemblyAI dashboard, Data Controls, opt out of model training (zero retention for Sync).
- Claude (Haiku 5.5, no thinking, low effort, structured output): `lib/qa/prompts.ts` (one call per round for the
  questions, one streamed call per answer, reaction first), `lib/qa/claude.ts`; replies checked in
  `lib/qa/validate.ts`; the reaction is read early by `lib/qa/partial-json.ts`. What people said is fenced as data.
- Routes: `app/api/qa/rounds` (start), `.../[roundId]/answers` (a stream of JSON lines; the unique
  round + question + attempt row stops paying twice; `reuse=1` re-runs only the coach on a saved transcript),
  `.../progress`, `app/api/qa/flags`.
- Feedback (Dec 23): the reply is read while it streams (`lib/qa/feedback.ts` partialEvaluation): scores, a 5-item
  checklist from Claude plus 2 counted in code (time, fillers; `countChecks`), what worked, the one fix with a line
  said better (kept only if the quote is in the transcript), a model answer in Point / Reason / Example / Close, and
  a practice step. The coach hops, nods or tilts by mood (`moodOf`, `data-mood` in globals.css). The summary adds the
  checklist across the round and a 3-step plan worked out in code (`lib/qa/summary.ts`).
- Voices: `lib/qa/voices.ts` (12 natural AssemblyAI voices plus the device's own), `components/qa/voice-panel.tsx`
  (picker with Hear, opened from the session top bar, setup and Settings; setting `qa_voice_id`),
  `app/api/qa/voice` (speaks only the user's own coach text or a fixed sample; limits `lib/qa/voice-limits.ts`,
  counted as `voice` in `qa_usage_log`, migration 0018).
- Page: `app/questions/[id]/page.tsx`; `components/qa/qa-session.tsx`, `coach.tsx` (the logo with a blue glow, five
  states, `.coach` in globals.css), `use-coach-voice.ts` (settings `qa_voice`, `qa_voice_id`), `use-answer-recorder.ts` (32 kbps;
  silence is never sent), `qa-entry.tsx`. Summary: `lib/qa/summary.ts`. Data for pages: `lib/qa/load.ts`.
- Also: data download (`lib/download/my-data.ts`), Privacy Policy, Settings switch, `/questions` needs a login (proxy).
- Microphone: Permissions-Policy stays `microphone=(self)` site-wide. Per-page values don't work in this app: the
  policy belongs to the first page loaded, and Next.js moves between pages without loading a new one.
- Tests: `tests/qa-*.test.ts`.

## Interview mode (/interview)

The Q&A coach asks interview questions with no speech first: pick College, First job, Scholarship or Club role, a
level (Friendly / Standard / Tough: the same three keys and answer times as Q&A), 3, 5 or 8 questions, and an
optional "What is it for?" (120 characters, the free typed-topic check, used only by the coach's feedback).
Migration **0019** (additive; ask before running it): `qa_rounds.kind` and `qa_flags.kind`
('speech' | 'interview' | 'rebuttal'), `qa_rounds.context` ({ type, purpose }), `recording_id` may be empty only when
kind isn't 'speech', one active round per person per kind, unique interview flags per person and question.
Until it runs, `/interview` says "opens soon" and speech Q&A works as before (it never sends kind).

- Questions: `lib/interview/bank.ts` (24 per type, warm and probing; `pickQuestions` mixes them by level, starts
  warm, avoids the last round's). No Claude call to start, so no round is used; answers share the 20 a day.
- One session screen: `components/qa/qa-session.tsx` takes a `context` (speech recording or interview); the kind
  picks the checklist (`checksFor`: answered directly, specific example, what you learned, tied to the role), the
  model answer's names (`modelPartsFor`: Answer / Example / What you learned / Why it fits) and the level names.
- Server: `lib/qa/server.ts` `loadQaContext` (speech: the owner's finished recording; interview: the round read
  through row level security), `notMigrated`. `lib/qa/prompts.ts` `interviewEvaluationRequest`: experiences, school,
  goals and skills only; never asks about or repeats health, family, money, religion, politics, identity or
  immigration; the answer and purpose are fenced as data.
- Routes: `app/api/qa/rounds` (`kind: "interview"`), `app/api/qa/flags` (interview flags have no recording),
  `app/api/interview` (DELETE: all of your own interview rounds, answers and flags).
- Page: `app/interview/page.tsx` (full screen, needs a login, `?round=` reviews), `lib/interview/load.ts`,
  `components/interview/interview-past.tsx` (past rounds, delete). Privacy note on the setup screen and in /privacy.
  In the Practice menu (not the practice switch: it wouldn't fit 320px). Tests: `tests/interview.test.ts`.

## Home page: the Acoustic Seascape (/)

Six stops walked sideways over a 3D sea (Welcome, Try a sample, Your delivery, Practice, Award and privacy, Start), or the
same six as one page with "Read all at once" (top right; remembered in localStorage `l2s-home-view`, listed in /privacy).
Moves with the wheel, drag, swipe, left/right, Page Up/Down, Home/End, and the rail. Wheel down at the last stop goes on to
the footer. Less motion starts on the one-page view. Each stop has an address (`/#sample`, `/#practice`...); `/#today` still works.

Two things to try, with no account, server call or cost: **Make a card** (kind of speech + topic; the particles gather into a fixed, made-up
card labelled as one) and **With coaching / Just the transcript** (the sample result, laid out like the real results page).

The scene is fetched only on `/`, after the page has loaded and gone quiet (about 150 KB zipped, mostly three.js). It starts at a modest sharpness and
adjusts every 45 frames (never above 1.75), pauses when hidden or scrolled away, and is thrown away completely when you leave.

| Piece | File |
|---|---|
| The words and links | `app/(app)/page.tsx` |
| The walk, rail, view switch, starting and stopping the scene | `components/home/sea/sea-shell.tsx` |
| Styles (this page only) | `components/home/sea/sea.css` |
| One-page or sideways, and the script that decides before the first paint | `components/home/sea/view.ts`, `view-script.ts` |
| The 3D scene, its shaders and its light at each stop | `components/home/sea/scene/{world,shaders,moods}.ts` |
| Still picture (no WebGL, less motion, data saver) | `components/home/sea/still.tsx` |
| Make a card, coaching switch, parts of a stop | `components/home/sea/{sandbox,coaching-switch,parts}.tsx` |
| The walk's maths and the made-up cards | `lib/home/walk.ts`, `lib/home/example-card.ts` |
| Tests | `tests/home-walk.test.ts` |

## Topic of the day (home, Impromptu, results page)

- One impromptu topic for everyone each day, numbered from day #1 = 2026-12-24, changing at the person's local
  midnight. `lib/daily/daily-topic.ts` (day number, topic by a fixed stride over the first 50 topics, which take
  counts, streak, grid squares, share text); `components/daily/use-today.ts` (the day, browser only, updates at
  midnight).
- Home: `components/daily/todays-topic.tsx` (section `#today`, visible logged out). Impromptu:
  `/impromptu?daily=1` starts on it, and the topic box has a "Today's topic" button
  (`components/record/practice-recorder.tsx`); it runs 1:00 unless the length is changed.
- Results: `components/daily/daily-take.tsx`. The first finished take of a day on that day's topic gets the grid
  (same ratings as the results cards: `describePace`, `describeFillers`, `describePauses`, `rateTimeUse`), Share
  (share sheet on phones, clipboard, else a text box to copy by hand) and the streak; later takes are practice.
- No migration: the page loads the person's own finished runs on daily topics (id, topic, created_at, max 400).
  The share text has squares, the day number and a link to `#today`, never words, audio or name.
- Tests: `tests/daily-topic.test.ts`.

## Memorize mode (/memorize)

Learn a script by heart: six rounds (full text, 25%, 50%, 75% hidden, first letters only, blank). Tap a hidden
word to peek; peeked words stay marked and their sentences are listed under "Lines to work on". Open to
everyone, no AI, nothing sent: the script, round and marks live in localStorage (`l2s-memorize`, in
/privacy#cookies, removed on log out). Builds on script mode; no migration.

- `lib/memorize/memorize.ts`: `tokenize`, `weight` (small words 0 ... names/numbers 3), `hideOrder` (weight, then a
  hash of the script, so a reload hides the same words; each level hides more of the same order), `hiddenAt`,
  `hint`, `weakLines`, `readSaved` (checks what comes back from the browser).
- `components/memorize/memorize.tsx`: the page. Paste, try the example, or pick a script from your own recordings
  (`app/(app)/(workspace)/memorize/page.tsx`, logged in only, newest 5).
- Final take: `/record?memorize=1` (`components/memorize/use-memorize-script.ts`) loads the script into Record's
  script row with no fold-out ("from memory"); the normal script comparison shows the skipped words.
- Menus: `components/nav-links.ts` (OTHER_WAYS). Logout: `components/settings/settings-sync.tsx`.
- Tests: `tests/memorize.test.ts`.

## Limits, usage warnings and checks

- First-day limit: `lib/limits.ts` `userLimit(createdAt)` gives 5 analyses during an account's first 24 hours, then 20.
  Used by the analyze route and `/api/usage`; the limit box (`components/usage/runs-left.tsx`) says why. An unknown
  creation time gets the normal limit. Tests: `tests/new-account-limit.test.ts`.
- Usage for the team (`lib/usage/usage-report.ts`, pure): the Monday recap (`app/api/cron/feedback-recap`) starts with
  analyses and Q&A answers against the limits; the run that passes 80% of the app's daily or monthly limit emails
  the team (`lib/usage/warn.ts`, after the response, using that run's place in the window so only one run sends it).
  Counts only, no user details. Needs RESEND_API_KEY and EMAIL_FROM (and CRON_SECRET for the recap).
- No credit left: a 402 or a billing message from AssemblyAI or Anthropic logs "OUT OF CREDIT: ..." and the recording
  fails with "Feedback is paused on our side for now..." so Try again works later. Tests: `tests/usage-report.test.ts`.
- GitHub: `.github/workflows/ci.yml` (types, lint, tests, build with placeholder public values, read-only, no secrets)
  and `.github/dependabot.yml` (weekly, minor and patch grouped, majors of Next.js and React left to a person).

## Video practice (shelved)

Taken out of the app on 2026-12-19; the whole feature is saved in git. The Practice menu shows an unclickable
"Video feature incoming!". How to find it and bring it back: `docs/VIDEO_ARCHIVE.md`.

## Shared page parts

Design rules are in `DESIGN.md`; the short version for building is `.claude/skills/l2s/SKILL.md`.

| Piece | File |
|---|---|
| "Options" on Record and Impromptu (script, filler counter, Space, mic test) | `components/record/practice-options.tsx` |
| Panel that slides in (right on computers, bottom on phones) | `components/ui/drawer.tsx` |
| Small panel under a button, such as Filters | `components/ui/popover.tsx` |
| Section that folds open | `components/ui/fold.tsx` |
| "More" menu, and the one for a recording | `components/ui/more-menu.tsx`, `components/history/recording-menu.tsx` |
| Dropdown that looks like a pill | `components/ui/pill-select.tsx` |
| `rows`, `press` and `lift` styles | `app/globals.css` |

## Results page layout (`/history/<id>` and `/demo`)

"What to work on" and the three numbers are the centre of the page; everything else backs them up. Top to bottom:

| Order | What | File |
|---|---|---|
| 1 | Off-topic warning (impromptu only, when the topic wasn't answered) | `components/results/results-view.tsx` |
| 2 | The centre, left: summary and what to work on (one bubble), then what went well | `components/results/feedback-panel.tsx` |
| 2 | The centre, right: pace, filler words, long pauses, with your goal, most-used filler and pause quality | `components/results/metrics-cards.tsx` |
| 2 | Under the numbers: the change since your last recording | `components/results/since-last-time.tsx` |
| 3 | Redo: both takes side by side. Topic of the day grid | `components/redo/redo-compare.tsx`, `components/daily/daily-take.tsx` |
| 4 | Practice drills | `components/results/practice-drills.tsx` |
| 5 | Pace across the take, beside your filler words | `components/results/pace-consistency.tsx`, `components/results/filler-breakdown.tsx` |
| 6 | Ready for questions? | `components/qa/qa-entry.tsx` |
| 7 | Where it happened: longest clean stretch, timeline, best and roughest 10 seconds | `components/results/speech-timeline.tsx`, `components/results/moments.tsx` |
| 8 | Transcript: player, unclear words, search, copy, download | `components/results/transcript-view.tsx` |
| 9 | Impromptu checks, topic tips or script comparison (time against the target is in the impromptu and script ones) | `components/results/impromptu-review.tsx`, `components/topic/topic-review.tsx`, `components/script/script-review.tsx` |

On phones the centre is one column: what to work on, the numbers, what went well. The tutorial's steps
(`components/tour.tsx`) follow the same order, by the `data-tour` names.

## Shared plumbing

| Piece | File |
|---|---|
| "Get feedback" step: checks the topic, uploads, sends topic, script and redo | `components/practice/use-get-feedback.tsx` |
| Upload a file and call the analyze route | `lib/upload-recording.ts` |
| Analyze route: checks, transcription, feedback, save | `app/api/recordings/[id]/analyze/route.ts` |
| Feedback pipeline | `lib/feedback/getFeedback.ts` |
| Prompt (base plus optional impromptu, topic and script sections) | `lib/feedback/buildPrompt.ts` |
| Reading Claude's reply safely | `lib/feedback/anthropic.ts` |
| Saved feedback shape (`feedback.topic`, `.script`, `.redoOf`) | `lib/feedback/types.ts` |
| Results page layout | `components/results/results-view.tsx` |

Topic, script and redo data are stored inside the `feedback` column, which only the server writes, so none of
these features needed a database migration.
