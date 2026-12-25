// /memorize: learn a script by heart. Open to everyone (no login), free: it all runs in the browser
// (components/memorize). Logged in, it also lists scripts from your own recordings to pick from.
import type { Metadata } from "next";
import { connection } from "next/server";
import PageHeader from "@/components/page-header";
import Memorize, { type EarlierScript } from "@/components/memorize/memorize";
import { createServerSupabase } from "@/lib/supabase-server";
import { MAX_SCRIPT_LENGTH } from "@/lib/script/types";

export const metadata: Metadata = { title: "Memorize" };

async function earlierScripts(): Promise<EarlierScript[]> {
  await connection();
  try {
    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    // RLS: only this person's own recordings
    const { data } = await supabase
      .from("recordings")
      .select("id, original_name, script:feedback->script->>text")
      .eq("user_id", user.id)
      .not("feedback->script->>text", "is", null)
      .order("created_at", { ascending: false })
      .limit(20);
    const seen = new Set<string>();
    const list: EarlierScript[] = [];
    for (const row of (data ?? []) as { id: string; original_name: string | null; script: unknown }[]) {
      const text = typeof row.script === "string" ? row.script.trim() : "";
      if (!text || text.length > MAX_SCRIPT_LENGTH || seen.has(text)) continue;
      seen.add(text);
      list.push({ id: row.id, name: row.original_name?.trim() || "Untitled recording", text });
      if (list.length === 5) break;
    }
    return list;
  } catch {
    return []; // the list is a nice-to-have; pasting still works
  }
}

export default function MemorizePage() {
  return (
    <main className="w-full py-8 sm:py-10">
      <PageHeader title="Memorize" description="Learn a script by heart. It hides a bit more each round. Free, and nothing is sent anywhere." />
      <Memorize earlier={earlierScripts()} />
    </main>
  );
}
