"use client"
import {useState, useEffect} from "react";
import {createClient} from "@/lib/supabase";
import Link from "next/link";
import type {User} from "@supabase/supabase-js";
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from "@/components/ui/dialog";
import {DIALOG_CLASS} from "@/components/topic/topic-dialog";
import {Button, buttonVariants} from "@/components/ui/button";
import {DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger} from "@/components/ui/dropdown-menu";
import {Accessibility, LogOut, MessageCircle, Settings, Trash2, TrendingUp} from "lucide-react";
import {leaveNow} from "@/components/leave-page";
import {authErrorText} from "@/lib/form-checks";
import {finishSaving} from "@/components/settings/use-setting";
import DeleteAccountDialog from "@/components/auth/delete-account-dialog";
export default function AuthButton() {
    const [user, setUser]=useState<User | null>(null);
    const [loading, setLoading]=useState(true);
    const [errorMessage, setErrorMessage]=useState("");
    const supabase = createClient();
    const [showConfirm, setShowConfirm] = useState(false);
    const [showDelete, setShowDelete] = useState(false);
    const [leaving, setLeaving] = useState(false);
    useEffect(() => {
        async function check() {
            const {data} = await supabase.auth.getUser();
            setUser(data.user);
            setLoading(false)
        }
        check();
    }, [supabase]);
    async function Logout() {
        setLeaving(true)
        await finishSaving() // a setting changed a moment ago still reaches the account
        const {error} = await supabase.auth.signOut()
        if (error) {
            setErrorMessage(authErrorText(error))
            setShowConfirm(false)
            setLeaving(false)
        } else {
            leaveNow("/") // full reload, so the next person on this computer can't go back to an unsent recording
        }
    }

    if (loading) {
        return null;
    }
    if (user) {
        return (
            <>
                {/* account menu: a round button with your first letter; shows who's signed in, since phones have no hover tooltips */}
                <DropdownMenu>
                    <DropdownMenuTrigger aria-label="Account menu" data-sound="pop" className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9">
                        <span className="flex size-8 items-center justify-center rounded-full bg-teal text-sm font-semibold text-teal-foreground uppercase dark:bg-teal-mark dark:text-background">{user.email?.[0] ?? "?"}</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                        <DropdownMenuGroup>
                            <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                            <p className="px-1.5 pb-1 text-sm font-medium break-all">{user.email}</p>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        {/* render as a real link, so it works like any other link (new tab, right-click) */}
                        {/* the top bar hides Progress on phones, so it's here for everyone */}
                        <DropdownMenuItem render={<Link href="/progress" prefetch={false} />}><TrendingUp /> Your progress</DropdownMenuItem>
                        <DropdownMenuItem render={<Link href="/settings" prefetch={false} />}><Settings /> Settings</DropdownMenuItem>
                        <DropdownMenuItem render={<Link href="/accessibility" />}><Accessibility /> Accessibility</DropdownMenuItem>
                        <DropdownMenuItem render={<Link href="/contact" />}><MessageCircle /> Contact us</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setShowConfirm(true)}><LogOut /> Log out</DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={() => setShowDelete(true)}><Trash2 /> Delete account</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                {errorMessage && <p className="text-xs text-destructive">{errorMessage}</p>}
                <DeleteAccountDialog open={showDelete} onClose={() => setShowDelete(false)} />
                {/* The popup lives here in the code but is drawn on top of the whole page.
                    It only appears while its "open" prop is true. */}
                <Dialog open={showConfirm} onOpenChange={() => { if (!leaving) setShowConfirm(false) }}>
                    <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
                        <DialogHeader>
                            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Log out?</DialogTitle>
                            <DialogDescription className="text-base">
                                Are you sure you want to log out of Learn2Speech?
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <Button onClick={() => setShowConfirm(false)} variant="outline" disabled={leaving} className="h-12 px-6 text-base">Cancel</Button>
                            <Button onClick={Logout} disabled={leaving} variant="destructive" className="h-12 px-6 text-base">{leaving ? "Logging out..." : "Yes, log out"}</Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </>
        );
    }
    return (
        <>
            <Link href="/login" className={buttonVariants({className: "max-sm:h-11"})}>Log in</Link>
            {/* Teal, so it can't be mistaken for Log in. On narrow screens it takes History's place (components/site-nav.tsx);
                the smallest have no room for it, and the login page links to it. */}
            <Link href="/signup" data-sign-up className={buttonVariants({className: "max-sm:ml-0.5 max-[360px]:hidden bg-teal text-teal-foreground hover:bg-teal/85 max-sm:h-11 dark:bg-teal-mark dark:text-background dark:hover:bg-teal-mark/85"})}>Sign up</Link>
        </>
    );
}
