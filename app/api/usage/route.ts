// How many practice runs the signed-in person has left (components/usage/runs-left.tsx). Counts the same
// analysis_log rows as the analyze route, which only the server can read. It says which limit was reached,
// never how many runs everyone else made.
import { usageLeft } from "@/lib/limits";
import { createAdminSupabase } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase-server";

export async function GET() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });

  const admin = createAdminSupabase();
  const since = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const count = (hours: number) => admin.from("analysis_log").select("id", { count: "exact", head: true }).gte("created_at", since(hours));
  const [mine, today, month] = await Promise.all([
    admin.from("analysis_log").select("created_at", { count: "exact" }).eq("user_id", user.id).gte("created_at", since(24)).order("created_at").limit(1),
    count(24), count(30 * 24),
  ]);
  if ([mine, today, month].some((r) => r.error || r.count === null)) {
    return Response.json({ error: "Could not check your limit." }, { status: 500 });
  }
  return Response.json(usageLeft({ user: mine.count!, today: today.count!, month: month.count! }, mine.data?.[0]?.created_at ?? null, process.env, user.created_at),
    { headers: { "cache-control": "no-store" } });
}
