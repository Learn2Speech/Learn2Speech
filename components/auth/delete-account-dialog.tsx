"use client";
// The "Delete account" popup, opened from the account menu. Typing the word guards against a stray click,
// since nothing can be brought back (app/api/account/route.ts).
import {useState} from "react";
import {createClient} from "@/lib/supabase";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from "@/components/ui/dialog";

export default function DeleteAccountDialog({open, onClose}: {open: boolean; onClose: () => void}) {
    const [typed, setTyped] = useState("");
    const [deleting, setDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const confirmed = typed.trim().toLowerCase() === "delete";

    function close() {
        if (deleting) return;
        setTyped("");
        setErrorMessage("");
        onClose();
    }

    async function deleteAccount(event: React.FormEvent) {
        event.preventDefault();
        if (!confirmed || deleting) return;
        setDeleting(true);
        setErrorMessage("");
        try {
            const response = await fetch("/api/account", {method: "DELETE"});
            if (!response.ok) throw new Error((await response.json()).error);
        } catch (err) {
            setErrorMessage(err instanceof Error && err.message ? err.message : "Couldn't delete your account. Please try again.");
            setDeleting(false);
            return;
        }
        // the account is gone, so only this browser's saved login needs clearing
        await createClient().auth.signOut({scope: "local"});
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/"); // full reload, so no page keeps the old account's data
    }

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>Delete your account?</DialogTitle>
                    <DialogDescription>
                        This permanently deletes your account and every recording, transcript and piece of feedback. You can&apos;t undo it.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={deleteAccount} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="confirm-delete">Type delete to confirm</Label>
                        <Input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
                    </div>
                    {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={close} disabled={deleting}>Cancel</Button>
                        <Button type="submit" variant="destructive" disabled={!confirmed || deleting}>
                            {deleting ? "Deleting..." : "Delete my account"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
