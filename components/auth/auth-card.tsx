// The frame the login, sign-up and password pages sit in, so they always match: the form on the left and, on wide
// screens, an example result on the right, so people see what the account is for.
import Link from "next/link";
import Logo from "@/components/brand/logo";
import SiteFooter from "@/components/site-footer";
import SpeechTimeline from "@/components/results/speech-timeline";
import { sampleFeedback, sampleMetrics, sampleTranscript } from "@/components/home/sample-result";

type AuthCardProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode; // the page's own form goes here
  footer: React.ReactNode; // e.g. "Don't have an account? Sign up"
};

export default function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-2">
      <div className="flex flex-col gap-10 px-6 py-6 sm:px-10">
        <Link href="/" aria-label="Learn2Speech home" className="self-start">
          <Logo className="text-lg" />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          <h1 className="text-4xl leading-[1.05] font-bold">{title}</h1>
          <p className="mt-2 mb-8 text-muted-foreground">{subtitle}</p>
          {children}
          <div className="mt-6 text-sm text-muted-foreground">{footer}</div>
        </main>
        <SiteFooter compact />
      </div>
      {/* an example conversation: a line of the speech, the sound of it, and the coach's answer */}
      <aside aria-label="Example result" className="m-4 flex flex-col justify-center gap-4 rounded-[2.5rem] bg-accent dark:bg-card p-12 max-lg:hidden xl:p-16">
        <p className="text-sm text-muted-foreground">Example: an 18-second practice run</p>
        <div className="bubble from-you say on-teal ml-8 bg-teal p-8">
          <SpeechTimeline metrics={sampleMetrics} durationMs={sampleTranscript.durationMs} words={sampleTranscript.words} />
        </div>
        <p className="bubble from-coach say mr-8 bg-card p-8 dark:bg-secondary text-xl leading-snug font-medium text-pretty">{sampleFeedback.summary}</p>
      </aside>
    </div>
  );
}

// A message box under the form. "error" is red, "success" is green.
export function AuthMessage({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  const colors =
    kind === "error"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : "border-green-600/30 bg-green-600/10 text-green-800 dark:text-green-400";
  // role="alert" makes screen readers announce the message as soon as it appears
  return (
    // errors shake once as they appear (the "shake" rule in globals.css) so a wrong password can't be missed
    <p role="alert" className={`rounded-2xl border px-4 py-2.5 text-sm ${kind === "error" ? "shake" : ""} ${colors}`}>
      {children}
    </p>
  );
}
