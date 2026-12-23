"use client"; // only the browser knows your time zone
// A date in the visitor's own time zone. The server's clock is UTC, so a date written there can be a day off in the evening.
import { useSyncExternalStore } from "react";

const never = () => () => {};

export default function LocalDate({ iso, ...options }: { iso: string } & Pick<Intl.DateTimeFormatOptions, "dateStyle" | "month" | "day" | "year">) {
  const local = () => new Date(iso).toLocaleDateString(undefined, options);
  // while the page starts up, the browser has to write exactly what the server wrote; the local date follows at once
  const server = () => new Date(iso).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
  return <>{useSyncExternalStore(never, local, server)}</>;
}
