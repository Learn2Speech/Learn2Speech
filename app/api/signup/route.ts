import {createServerSupabase} from "@/lib/supabase-server"
import {BLANK_PASSWORD} from "@/lib/form-checks"
import {isOldEnough, parseBirth} from "@/lib/age-check"

// Sign-up goes through here so the age check runs on the server, not only in the browser.
// The birth month and year are checked and then thrown away: nothing about them is stored or logged.
// shortcut: someone who calls Supabase's sign-up address directly with the public key skips this check;
// closing that needs a Supabase "before user created" hook (a Supabase change, so ask Rian first).
export async function POST(request: Request) {
    let body: {email?: unknown; password?: unknown; birthMonth?: unknown; birthYear?: unknown} = {}
    try {
        body = await request.json()
    } catch {
        return Response.json({error: "Something went wrong. Please try again."}, {status: 400})
    }
    const {email, password} = body
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
        return Response.json({error: "Please enter your email and a password."}, {status: 400})
    }
    if (!password.trim()) return Response.json({error: BLANK_PASSWORD}, {status: 400})
    const birth = parseBirth(body.birthMonth, body.birthYear)
    if (!birth) {
        return Response.json({error: "Please choose your birth month and year."}, {status: 400})
    }
    if (!isOldEnough(birth.year, birth.month)) {
        // Same neutral wording as the sign-up page: says why, not the age.
        return Response.json({error: "Sorry, you don't meet the age requirement in our Terms and Conditions, so we can't create an account.", code: "underage"}, {status: 403})
    }
    const supabase = await createServerSupabase()
    const {data, error} = await supabase.auth.signUp({email, password})
    if (error) return Response.json({error: error.message}, {status: 400})
    // Supabase answers "fine" for an email that already has a confirmed account but sends no code.
    if (data.user && data.user.identities?.length === 0) return Response.json({status: "exists"})
    // only when email confirmation is off in Supabase: already logged in
    if (data.session) return Response.json({status: "signed_in"})
    return Response.json({status: "code_sent"})
}
