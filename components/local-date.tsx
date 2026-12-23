"use client"; // only the browser knows your time zone
// A date in the visitor's own time zone. The server's clock is UTC, so a date written there can be a day off in the evening.
import { useSyncExternalStore } from "react";

const never = () => () => {};

export default function LocalDate({ iso, ...options }: { iso: string } & Pick<Intl.DateTimeFormatOptions, "dateStyle" | "month" | "day" | "year">) {
  const text = () => new Date(iso).toLocaleDateString(undefined, options);
  return <>{useSyncExternalStore(never, text, text)}</>;
}
