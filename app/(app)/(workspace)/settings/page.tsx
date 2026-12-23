// /settings: everything you can change, in one place. The switches are the same ones found where you use them
// (lib/settings/settings.ts), so changing one here changes it there. Needs a login (proxy.ts).
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import GoalsRow from "@/components/goals/goals-row";
import PageHeader from "@/components/page-header";
import RemindersRow from "@/components/reminders/reminders-row";
import AccountSettings from "@/components/settings/account-settings";
import DownloadData from "@/components/settings/download-data";
import { LookSettings, PracticeSettings, WeeklyGoal } from "@/components/settings/preferences";
import { Skeleton } from "@/components/ui/skeleton";
import { readGoals } from "@/lib/goals/goals";
import { readReminders } from "@/lib/reminders/reminders";
import { dayKey, readGoal } from "@/lib/streak/streak";
import { createServerSupabase } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Settings" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4 xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-8">
      <h2 id={id} className="text-2xl font-semibold text-balance xl:pt-5">{title}</h2>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

async function SettingsContent() {
  await connection();
  const { data: { user } } = await (await createServerSupabase()).auth.getUser();
  if (!user) return null; // proxy.ts already sent logged-out visitors to the login page
  const meta = user.user_metadata;
  const reminders = readReminders(meta?.reminders);
  // people who only ever used Google have no password here
  const providers: unknown = user.app_metadata?.providers ?? [user.app_metadata?.provider];
  const hasPassword = Array.isArray(providers) && providers.includes("email");
  return (
    <div className="space-y-12">
      <Section id="look" title="Look and sound"><LookSettings /></Section>
      <Section id="practice" title="Practice"><PracticeSettings /></Section>
      <Section id="goals" title="Goals and reminders">
        <WeeklyGoal savedGoal={readGoal(meta?.weekly_goal)} />
        <div className="grid gap-4 md:grid-cols-2">
          <GoalsRow goals={readGoals(meta?.goals)} />
          <RemindersRow reminders={reminders} today={dayKey(new Date(), reminders.timeZone)} email={user.email ?? null} />
        </div>
      </Section>
      <Section id="data" title="Your data"><DownloadData /></Section>
      <Section id="account" title="Account"><AccountSettings email={user.email ?? ""} hasPassword={hasPassword} provider={user.app_metadata?.provider === "apple" ? "Apple" : "Google"} /></Section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main className="w-full py-8 sm:py-10">
      <PageHeader title="Settings" description="Changes save by themselves and follow your account to any device." />
      <Suspense fallback={<div aria-hidden="true" className="space-y-12"><Skeleton className="h-44 rounded-[1.75rem]" /><Skeleton className="h-80 rounded-[1.75rem]" /></div>}>
        <SettingsContent />
      </Suspense>
    </main>
  );
}
