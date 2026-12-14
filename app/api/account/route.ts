import {createServerSupabase} from "@/lib/supabase-server"
import {createAdminSupabase} from "@/lib/supabase-admin"

// "Delete account": removes the signed-in person's audio and video files, then the account itself. Their recordings rows
// are removed by the database along with the account (on delete cascade). Only ever acts on the user in the
// session cookie; nothing in the request says whom to delete.
export async function DELETE() {
    const supabase = await createServerSupabase()
    const {data: {user}} = await supabase.auth.getUser()
    if (!user) return Response.json({error: "Please log in again."}, {status: 401})
    const failed = (step: string, reason: string) => {
        console.error(`Account deletion failed (${step}): ${reason}`)
        return Response.json({error: "Couldn't delete your account. Please try again, or email learn2speechteam@gmail.com."}, {status: 500})
    }
    try {
        const admin = createAdminSupabase()
        // Files first (audio, then videos and their body tracking): if this stops halfway the account still
        // exists, so they can press the button again. The folders are listed (not the database) so files
        // without a row go too.
        for (const bucket of ["recordings", "videos"]) {
            const files = admin.storage.from(bucket)
            while (true) {
                const {data, error} = await files.list(user.id, {limit: 100})
                if (error) return failed(`listing ${bucket}`, error.message)
                if (data.length === 0) break
                const {data: removed, error: removeError} = await files.remove(data.map((f) => `${user.id}/${f.name}`))
                if (removeError || removed.length === 0) return failed(`removing ${bucket}`, removeError?.message ?? "nothing removed")
            }
        }
        const {error} = await admin.auth.admin.deleteUser(user.id)
        if (error) return failed("removing account", error.message)
    } catch (err) {
        return failed("unexpected", err instanceof Error ? err.message : String(err))
    }
    return Response.json({ok: true})
}
