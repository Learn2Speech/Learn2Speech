"use client";
// A password box with a Show/Hide button, so people can check what they typed.
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import IconSwap from "@/components/ui/icon-swap";
import { Input } from "@/components/ui/input";

export default function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <IconSwap swapped={shown} from={Eye} to={EyeOff} className="size-4" />
      </button>
    </div>
  );
}
