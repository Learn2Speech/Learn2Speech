"use client"; // saves with the browser's login
// The weekly practice goal, changed on History and on Settings. Saved in the account (user_metadata.weekly_goal).
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase";

export function useWeeklyGoal(savedGoal: number) {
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
  return { goal, changeGoal, errorMessage };
}
