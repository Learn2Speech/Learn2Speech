"use client"; // listens for logging in and out
// Brings an account's settings to this browser when it logs in, and clears them when it logs out: the screen goes
// back to light mode and the rest to normal, so the next person on a shared computer starts fresh.
// The auth listener covers every way out: the Log out button, 30 minutes away, deleting the account, another tab.
import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { sessionId } from "@/components/auth/session-timeout";
import { announceSettings, forgetUnsaved, LOGGED_OUT, OWNER_KEY, readSetting, readStored, saveToAccount, writeStored } from "@/components/settings/use-setting";
import { atLogin, fromAccount, pickValid, SETTING_NAMES, SETTINGS } from "@/lib/settings/settings";
import { createClient } from "@/lib/supabase";
import { MEMORIZE_KEY } from "@/lib/memorize/memorize";
import { BEST_KEY } from "@/lib/game/no-um";

export default function SettingsSync() {
  const { setTheme } = useTheme();
  const theme = useRef(setTheme);
  useEffect(() => { theme.current = setTheme; });

  useEffect(() => {
    const { data: { subscription } } = createClient().auth.onAuthStateChange((event, session) => {
      const owner = readStored(OWNER_KEY);
      if (!session) {
        // a visitor who isn't just logging out keeps their choices
        if (event !== "SIGNED_OUT" && (!owner || owner === LOGGED_OUT)) return;
        forgetUnsaved();
        writeStored(OWNER_KEY, LOGGED_OUT);
        for (const name of SETTING_NAMES) if (name !== "theme") writeStored(SETTINGS[name].key, null);
        writeStored(MEMORIZE_KEY, null); // a script being memorized is personal too
        writeStored(BEST_KEY, null); // and so is their No-um game best
        theme.current("light");
        announceSettings();
        return;
      }
      // once per login: after that, this browser already has them
      const id = sessionId(session.access_token);
      if (!id || id === owner) return;
      const { apply, save, theme: shown } = atLogin(fromAccount(session.user.user_metadata), pickValid(readSetting), owner === LOGGED_OUT);
      writeStored(OWNER_KEY, id);
      for (const name of SETTING_NAMES) if (apply[name] !== undefined) writeStored(SETTINGS[name].key, apply[name]);
      if (shown) theme.current(shown);
      announceSettings();
      // later, because Supabase must not be called from inside its own listener
      if (Object.keys(save).length > 0) setTimeout(() => void saveToAccount(save));
    });
    return () => subscription.unsubscribe();
  }, []);
  return null;
}
