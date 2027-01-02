"use client"
import {useState, Suspense} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import AuthCard, {AuthMessage} from "@/components/auth/auth-card";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import SocialButtons from "@/components/auth/social-buttons";
import PasswordInput from "@/components/auth/password-input";
import {Label} from "@/components/ui/label";
import VerifyCodeForm from "@/components/auth/verify-code-form";
import {BLANK_PASSWORD} from "@/lib/form-checks";
import {isOldEnough} from "@/lib/age-check";

// Options for the birth month / year dropdowns. Years go back 100 years from now.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({length: 100}, (_, i) => THIS_YEAR - i);
// Remembers for this browser session (until the browser is closed) that someone was too young, so going
// back and picking an older year doesn't work. Session only, so one misclick doesn't lock anyone out forever.
const UNDER_AGE_KEY = "l2s-under-13";
// Same look as our text inputs
const SELECT_CLASS = "h-12 w-full rounded-lg border-2 border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
export default function SignUpPage() {
    const[email, setEmail]=useState("")
    const[password, setPassword]=useState("")
    const[confirmPassword, setConfirmPassword]=useState("")
    const[errorMessage, setErrorMessage]=useState("")
    // empty until sign-up works; then it holds the email the code was sent to,
    // and the page swaps the form for the "type your code" step
    const[codeSentTo, setCodeSentTo]=useState("")
    // true while we wait for Supabase, so the button can't be clicked twice
    const[loading, setLoading]=useState(false)
    // the Sign up button stays disabled until the terms + privacy box is ticked
    const[agreed, setAgreed]=useState(false)
    // birth month (1-12) and year, only used for the age check below and never sent to Supabase
    const[birthMonth, setBirthMonth]=useState("")
    const[birthYear, setBirthYear]=useState("")
    const router = useRouter();
    async function newSubmission(event: React.FormEvent) {
        event.preventDefault();
        setErrorMessage("")
        if (password !== confirmPassword) {
            setErrorMessage("The two passwords don't match.")
            return;
        }
        if (!password.trim()) {
            setErrorMessage(BLANK_PASSWORD)
            return;
        }
        // Age check (Claude wrote this part at Rian's request): Learn2Speech is 13+ only (COPPA)
        if (!birthMonth || !birthYear) {
            setErrorMessage("Please choose your birth month and year.")
            return;
        }
        // The first version saved the block permanently (localStorage); clear that so stuck browsers recover
        try { localStorage.removeItem(UNDER_AGE_KEY); } catch {}
        let blockedBefore = false;
        try { blockedBefore = sessionStorage.getItem(UNDER_AGE_KEY) === "1"; } catch {}
        if (blockedBefore || !isOldEnough(Number(birthYear), Number(birthMonth))) {
            try { sessionStorage.setItem(UNDER_AGE_KEY, "1"); } catch {}
            // Says WHY (age) so it doesn't look broken, but not the number, so it doesn't tell anyone what to
            // pick next time (FTC: keep age screens neutral). The Terms, linked just below, state the age, and
            // this tab won't accept a different date now (UNDER_AGE_KEY above).
            setErrorMessage("Sorry, you don't meet the age requirement in our Terms and Conditions, so we can't create an account.")
            return;
        }
        setLoading(true)
        // The server checks the age again and creates the account (app/api/signup/route.ts)
        let result: {status?: string; error?: string; code?: string} = {}
        try {
            const response = await fetch("/api/signup", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({email, password, birthMonth, birthYear}),
            })
            result = await response.json()
        } catch {
            result = {error: "Could not reach the server. Check your connection and try again."}
        }
        setLoading(false)
        if (result.code === "underage") {
            try { sessionStorage.setItem(UNDER_AGE_KEY, "1"); } catch {}
        }
        if (result.error) {
            setErrorMessage(result.error)
        } else if (result.status === "exists") {
            setErrorMessage("An account with this email already exists. Try logging in.")
        } else if (result.status === "signed_in") {
            router.push("/")
            // refresh() throws away pages Next.js pre-loaded before the login state changed; without it,
            // clicking Upload or History can replay an old "go to login" answer until the page is refreshed
            router.refresh()
        } else {
            setCodeSentTo(email)
        }
    }
    if (codeSentTo) {
        return (
            <AuthCard
                title="Check your email"
                subtitle="One last step to create your account."
                footer={<p>Wrong email? <button type="button" onClick={() => setCodeSentTo("")} className="font-medium text-foreground underline-offset-4 hover:underline">Go back</button></p>}>
                <VerifyCodeForm email={codeSentTo} />
            </AuthCard>
        );
    }
    return (
        <AuthCard
            title="Welcome to Learn2Speech"
            subtitle="Create a free account and get feedback on your first speech in seconds."
            footer={<p>Already have an account? <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Log in</Link></p>}>
            <form onSubmit={newSubmission} className="space-y-5 [&_[data-slot=input]]:h-12">
                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input value={email} onChange={(e) => setEmail(e.target.value)} id="email" type="email" autoComplete="email" required />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} id="password" autoComplete="new-password" required minLength={8} />
                    <p className="text-sm text-muted-foreground">At least 8 characters.</p>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm password</Label>
                    <PasswordInput value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} id="confirm-password" autoComplete="new-password" required minLength={8} />
                </div>
                {/* Neutral age question: asks the date without hinting at the cutoff (FTC guidance) */}
                <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">Date of birth</legend>
                    <div className="grid grid-cols-2 gap-2">
                        <select aria-label="Birth month" value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)} required className={SELECT_CLASS}>
                            <option value="" disabled>Month</option>
                            {MONTHS.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}
                        </select>
                        <select aria-label="Birth year" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} required className={SELECT_CLASS}>
                            <option value="" disabled>Year</option>
                            {YEARS.map((year) => <option key={year} value={year}>{year}</option>)}
                        </select>
                    </div>
                    {/* short on purpose: the full explanation is in the Privacy Policy */}
                    <p className="text-sm text-muted-foreground">We don&apos;t save this.</p>
                </fieldset>
                {/* The terms and privacy policy open in a new tab so the email and password typed here aren't lost */}
                <div className="flex items-start gap-2">
                    <input checked={agreed} onChange={(e) => setAgreed(e.target.checked)} id="agree" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" />
                    <Label htmlFor="agree" className="text-sm font-normal leading-snug">
                        <span>I agree to the <Link href="/terms" target="_blank" className="font-medium text-foreground underline underline-offset-4">Terms and Conditions</Link> and the <Link href="/privacy" target="_blank" className="font-medium text-foreground underline underline-offset-4">Privacy Policy</Link></span>
                    </Label>
                </div>
                {errorMessage && <AuthMessage kind="error">{errorMessage}</AuthMessage>}
                <Button type="submit" disabled={loading || !agreed} className="h-12 w-full text-base">
                    {loading ? "Creating account..." : "Sign up"}
                </Button>
            </form>
            <div className="mt-4"><Suspense fallback={null}><SocialButtons /></Suspense></div>
        </AuthCard>
    );
}

