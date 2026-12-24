"use client"; // popups that use the browser's login
// Settings, the Account box: change your password, log out everywhere, delete your account.
import { useState } from "react";
import DeleteAccountDialog from "@/components/auth/delete-account-dialog";
import { AuthMessage } from "@/components/auth/auth-card";
import PasswordInput from "@/components/auth/password-input";
import { leaveNow } from "@/components/leave-page";
import { BOX, ROW } from "@/components/settings/preferences";
import { finishSaving } from "@/components/settings/use-setting";
import { DIALOG_CLASS } from "@/components/topic/topic-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { BLANK_PASSWORD } from "@/lib/form-checks";
import { createClient } from "@/lib/supabase";

const TITLE = "text-xl font-semibold tracking-[-0.03em]";
const BIG = "h-12 px-6 text-base";

export default function AccountSettings({ email, hasPassword, provider }: { email: string; hasPassword: boolean; provider: string }) {
  const [open, setOpen] = useState<"password" | "everywhere" | "delete" | null>(null);
  const [changed, setChanged] = useState("");
  // the popups stay mounted so they can shrink back into their button; a new key empties them for next time
  const [opened, setOpened] = useState(0);
  const show = (which: "password" | "everywhere" | "delete") => { setOpened((n) => n + 1); setOpen(which); };
  const close = () => setOpen(null);
  return (
    <div className={BOX}>
      <div>
        <p className="font-medium">Email</p>
        <p className="break-all text-muted-foreground">{email}</p>
      </div>
      <div className={ROW}>
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium">Password</p>
          <p className="text-sm text-muted-foreground">
            {hasPassword ? "Changing it logs out your other devices." : `You log in with ${provider}, so there's no password to change here.`}
          </p>
          {/* always there, so screen readers hear the message arrive */}
          <p role="status" className={changed ? "mt-1 text-sm font-medium" : undefined}>{changed}</p>
        </div>
        {hasPassword && <Button variant="outline" onClick={() => { setChanged(""); show("password"); }} className="h-11 bg-background px-4">Change password</Button>}
      </div>
      <div className={ROW}>
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium">Log out on all devices</p>
          <p className="text-sm text-muted-foreground">For when you left yourself logged in somewhere, like a school computer.</p>
        </div>
        <Button variant="outline" onClick={() => show("everywhere")} className="h-11 bg-background px-4">Log out everywhere</Button>
      </div>
      <div className={ROW}>
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium">Delete account</p>
          <p className="text-sm text-muted-foreground">Removes your account and every recording for good.</p>
        </div>
        <Button variant="destructive" onClick={() => show("delete")} className="h-11 bg-background px-4 dark:bg-background">Delete account</Button>
      </div>
      <PasswordDialog key={`password-${opened}`} open={open === "password"} email={email} onClose={close} onDone={(text) => { setChanged(text); close(); }} />
      <EverywhereDialog key={`everywhere-${opened}`} open={open === "everywhere"} onClose={close} />
      <DeleteAccountDialog open={open === "delete"} onClose={close} />
    </div>
  );
}

function PasswordDialog({ open, email, onClose, onDone }: { open: boolean; email: string; onClose: () => void; onDone: (text: string) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (next.length < 8) return setErrorMessage("Use at least 8 characters.");
    if (!next.trim()) return setErrorMessage(BLANK_PASSWORD);
    if (next !== again) return setErrorMessage("The two new passwords don't match.");
    setSaving(true);
    setErrorMessage("");
    const { auth } = createClient();
    // ask for the current one, so someone at an unlocked computer can't take over the account
    const { error: wrong } = await auth.signInWithPassword({ email, password: current });
    if (wrong) {
      setSaving(false);
      return setErrorMessage(wrong.code === "invalid_credentials" ? "Your current password isn't right." : "Couldn't check your password. Please try again in a minute.");
    }
    const { error } = await auth.updateUser({ password: next });
    if (error) {
      setSaving(false);
      return setErrorMessage(error.code === "same_password" ? "Choose a password that's different from your current one."
        : error.code === "weak_password" ? "That password is too easy to guess. Try a longer one." : "Couldn't save your new password. Please try again.");
    }
    const { error: others } = await auth.signOut({ scope: "others" });
    onDone(others ? "Password changed, but your other devices may still be logged in. Use Log out everywhere." : "Password changed.");
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <PasswordInput id={id} value={value} onChange={(e) => set(e.target.value)} autoComplete={autoComplete} required />
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={() => { if (!saving) onClose(); }}>
      <DialogContent showCloseButton={false} className={`${DIALOG_CLASS} max-h-[calc(100dvh-2rem)] overflow-y-auto`}>
        <DialogHeader>
          <DialogTitle className={TITLE}>Change your password</DialogTitle>
          <DialogDescription className="text-base">At least 8 characters. Your other devices will be logged out.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {/* tells password managers which account this is */}
          <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
          {field("current-password", "Current password", current, setCurrent, "current-password")}
          {field("new-password", "New password", next, setNext, "new-password")}
          {field("new-password-again", "New password again", again, setAgain, "new-password")}
          {errorMessage && <AuthMessage kind="error">{errorMessage}</AuthMessage>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving} className={BIG}>Cancel</Button>
            <Button type="submit" disabled={saving} className={BIG}>{saving ? "Saving..." : "Change password"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EverywhereDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  async function logOut() {
    setBusy(true);
    setErrorMessage("");
    await finishSaving(); // a setting changed a moment ago still reaches the account
    const { error } = await createClient().auth.signOut({ scope: "global" });
    if (error) {
      setBusy(false);
      return setErrorMessage("Couldn't log you out everywhere. Please try again.");
    }
    leaveNow("/"); // full reload, so no page keeps the account's data
  }
  return (
    <Dialog open={open} onOpenChange={() => { if (!busy) onClose(); }}>
      <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
        <DialogHeader>
          <DialogTitle className={TITLE}>Log out on all devices?</DialogTitle>
          <DialogDescription className="text-base">You&apos;ll be logged out here too. Other devices are logged out the next time they open a page.</DialogDescription>
        </DialogHeader>
        {errorMessage && <AuthMessage kind="error">{errorMessage}</AuthMessage>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={busy} className={BIG}>Cancel</Button>
          <Button variant="destructive" onClick={logOut} disabled={busy} className={BIG}>{busy ? "Logging out..." : "Log out everywhere"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
