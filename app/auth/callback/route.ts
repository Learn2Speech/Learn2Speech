import {NextResponse} from "next/server"
import {cookies} from "next/headers"
import {createServerSupabase} from "@/lib/supabase-server"
import {isKnownPage, pagePath, RETURN_COOKIE} from "@/lib/page-names"

// Google/Apple send people back here with a one-time ?code=. We swap it for a logged-in session
// (stored in the usual cookies), then send them back to the page they started from (the short-lived
// cookie set by components/auth/social-buttons.tsx) or home. Only known page names count, so this can't
// be used to bounce someone to another site.
export async function GET(request: Request) {
    const {origin, searchParams} = new URL(request.url)
    const code = searchParams.get("code")
    const cookieStore = await cookies()
    const from = cookieStore.get(RETURN_COOKIE)?.value
    cookieStore.delete(RETURN_COOKIE) // used once
    if (code) {
        const supabase = await createServerSupabase()
        const {error} = await supabase.auth.exchangeCodeForSession(code)
        if (!error) return NextResponse.redirect(`${origin}${isKnownPage(from) ? pagePath(from) : "/"}`)
        console.error("OAuth sign-in failed:", error.code)
    }
    return NextResponse.redirect(`${origin}/login?oauth_error=1`)
}
