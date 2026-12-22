"use client"; // needs the browser's time zone and calendar, and saves the goal with the browser's login
// History: "Days in a row" and a weekly goal ring ("2 of 3 practices this week").
// The server only sends the times of the recordings that count (lib/streak/streak.ts practiceTimes). The days
// are worked out here, in the browser, because only the browser knows the user's time zone. Until then (the
// server render) a placeholder of the same size is shown, so nothing jumps.
// The goal is saved in the account (auth user_metadata.weekly_goal), like "Start chart fresh", so it follows
// the user across devices without a database change.
import HelpTip from "@/components/help/help-tip";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { MAX_WEEKLY_GOAL, MIN_WEEKLY_GOAL, addDays, dayKey, summarize, weekStartDay, weekStartKey } from "@/lib/streak/streak";

const EVENING_HOUR = 18; // from 6 pm a gentle "still time today" instead of "practice today"

// The calendar as the browser sees it, as one string so React only re-renders when it really changes:
// "time zone|first day of the week|today|evening". Checked every minute and when the tab comes back.
function readCalendar(): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = new Date();
  return [timeZone, weekStartDay(navigator.language), dayKey(now, timeZone), now.getHours() >= EVENING_HOUR ? "1" : "0"].join("|");
}
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onChange); };
}

const STEP_CLASS = "flex size-10 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40 disabled:hover:bg-transparent";
const shortDay = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const practices = (n: number) => `${n} ${n === 1 ? "practice" : "practices"}`;

export default function PracticeStreak({ times, savedGoal }: { times: string[]; savedGoal: number }) {
  const calendar = useSyncExternalStore(subscribe, readCalendar, () => null);
  const [goal, setGoal] = useState(savedGoal);
  const [errorMessage, setErrorMessage] = useState("");
  const pending = useRef<number | null>(null); // a goal not saved yet
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function save(value: number) {
    pending.current = null;
    const { error } = await createClient().auth.updateUser({ data: { weekly_goal: value } });
    setErrorMessage(error ? "Couldn't save your weekly goal. Please try again." : "");
  }
  // wait until the presses stop, so pressing + three times saves once
  function changeGoal(value: number) {
    setGoal(value);
    pending.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(value), 700);
  }
  // leaving the page right after a press still saves it
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (pending.current !== null) void createClient().auth.updateUser({ data: { weekly_goal: pending.current } });
  }, []);

  return (
    <section aria-labelledby="streak-heading" className="mb-10">
      <h2 id="streak-heading" className="sr-only">Your practice</h2>
      {calendar === null ? (
        <div className="grid h-[30rem] gap-4 sm:h-64 sm:grid-cols-2" aria-hidden="true"><div className="rounded-[1.75rem] bg-teal" /><div className="rounded-[1.75rem] bg-accent" /></div>
      ) : (
        <Calendar calendar={calendar} times={times} goal={goal} onGoal={changeGoal} errorMessage={errorMessage} />
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        Counts finished recordings of 15 seconds or more, by your own calendar day. Deleting a recording takes it out.
      </p>
    </section>
  );
}

function Calendar({ calendar, times, goal, onGoal, errorMessage }: {
  calendar: string; times: string[]; goal: number; onGoal: (goal: number) => void; errorMessage: string;
}) {
  const [timeZone, firstDayText, today, evening] = calendar.split("|");
  const firstDay = Number(firstDayText);
  const { streak, practicedToday, best, thisWeek, totalDays } = summarize(times, today, timeZone, firstDay);
  const weekStart = weekStartKey(today, firstDay);
  const reached = thisWeek >= goal;

  // plain encouragement, never guilt: no "you lost it", no countdowns
  const streakLine = practicedToday
    ? `You practiced today. Come back tomorrow to make it ${days(streak + 1)}.`
    : streak > 0
      ? evening === "1" ? `Still time today to make it ${days(streak + 1)}.` : `Practice today to make it ${days(streak + 1)}.`
      : totalDays > 0 ? "Practice today to start a new streak." : "Finish a practice run to start your streak.";
  const weekLine = reached
    ? thisWeek > goal ? `Goal reached, with ${practices(thisWeek - goal)} to spare.` : "Goal reached. Nice work."
    : `${goal - thisWeek} more to reach your goal.`;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="on-teal rounded-[1.75rem] bg-teal p-6 sm:p-8">
        <div className="flex items-center gap-1"><p className="font-medium">Streak</p><HelpTip topic="streak" /></div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
          <span className="text-7xl leading-none font-bold tracking-[-0.04em] tabular-nums">{streak}</span>
          <span className="text-xl font-semibold">{streak === 1 ? "day" : "days"} in a row</span>
        </p>
        <p className="mt-4 max-w-[45ch] text-lg">{streakLine}</p>
        {best > streak && <p className="mt-1 text-sm text-muted-foreground tabular-nums">Your best: {days(best)} in a row</p>}
      </div>

      <div className="rounded-[1.75rem] bg-accent p-6 sm:p-8">
        <p className="font-medium">This week</p>
        <div className="mt-2 flex items-center gap-5">
          <GoalRing done={thisWeek} goal={goal} />
          <div>
            <p className="text-xl font-semibold tabular-nums">{thisWeek > goal ? `${practices(thisWeek)} this week` : `${thisWeek} of ${practices(goal)}`}</p>
            <p className="mt-1 flex items-center gap-1.5 text-lg">
              {reached && <Check className="size-5 shrink-0 text-(--brand)" aria-hidden="true" />}
              {weekLine}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{shortDay(weekStart)} to {shortDay(addDays(weekStart, 6))}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span id="goal-label" className="text-sm font-medium text-muted-foreground">Weekly goal</span>
          <div role="group" aria-labelledby="goal-label" className="inline-flex items-center rounded-full bg-background p-1">
            <button type="button" onClick={() => onGoal(goal - 1)} disabled={goal <= MIN_WEEKLY_GOAL}
              data-sound="tick" aria-label="Lower weekly goal" className={STEP_CLASS}><Minus className="size-4" /></button>
            <span className="min-w-20 text-center text-sm font-medium tabular-nums" aria-live="polite">{goal} a week</span>
            <button type="button" onClick={() => onGoal(goal + 1)} disabled={goal >= MAX_WEEKLY_GOAL}
              data-sound="tick" aria-label="Raise weekly goal" className={STEP_CLASS}><Plus className="size-4" /></button>
          </div>
        </div>
        {errorMessage && <p role="alert" className="mt-2 text-sm text-destructive">{errorMessage}</p>}
      </div>
    </div>
  );
}

// The weekly ring: a faint full circle and a teal arc for the share of the goal done (full once reached).
// The same facts are in the words beside it, so it's hidden from screen readers.
function GoalRing({ done, goal }: { done: number; goal: number }) {
  const r = 42, around = 2 * Math.PI * r;
  const share = Math.min(1, done / goal);
  return (
    <div className="relative size-20 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx={50} cy={50} r={r} fill="none" strokeWidth={10} className="stroke-foreground/12" />
        {share > 0 && (
          <circle cx={50} cy={50} r={r} fill="none" strokeWidth={10} strokeLinecap={share < 1 ? "round" : "butt"}
            strokeDasharray={`${share * around} ${around}`} className="stroke-(--brand)" />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xl font-bold tracking-[-0.04em] tabular-nums">
        {done > goal ? done : `${done}/${goal}`}
      </span>
    </div>
  );
}
