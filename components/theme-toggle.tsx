"use client"; // needs useTheme and a click handler
// Light/dark switch: an icon button in the top bar. The choice follows your account (lib/settings/settings.ts).
import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { setSetting } from "@/components/settings/use-setting";

export default function ThemeToggle() {
  // resolvedTheme is "light" or "dark" even when the setting is "system"
  const { resolvedTheme, setTheme } = useTheme();
  const [pressed, setPressed] = useState(false); // the icon only turns after a press, not on page load

  function toggle() {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setPressed(true);
    setTheme(next);
    setSetting("theme", next);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="max-sm:size-11"
      aria-label="Switch theme"
      onClick={toggle}
    >
      {/* The server can't know your theme, so both icons are sent and CSS (dark:) shows the right one. */}
      <Moon className={cn("dark:hidden", pressed && "icon-in")} />
      <Sun className={cn("hidden dark:block", pressed && "icon-in")} />
    </Button>
  );
}
