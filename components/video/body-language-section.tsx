// The "Body language" part of a video recording's results, under the speech results. It leads with the
// verdict in words, then the interactive player (components/video/pose-player.tsx), then three numbers
// with what to aim for. After the 90-day clean-up the notes stay; only the playback goes.
import PosePlayer from "@/components/video/pose-player";
import { formatTime, partsLabel } from "@/lib/body/copy";
import type { BodyFeedback } from "@/lib/body/types";
import { VIDEO_PAGE_WARN_DAYS, daysUntil } from "@/lib/video/limits";

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "long" });

export default function BodyLanguageSection({ body, durationMs, links, expiresAt, deletedAt }: {
  body: BodyFeedback;
  durationMs: number;
  links: { video: string; pose: string; download: string } | null; // 10-minute links, made on the server for the owner
  expiresAt: string | null;
  deletedAt: string | null;
}) {
  const m = body.metrics;
  const flags = body.flags;
  const toFix = flags.filter((f) => f.tone !== "good").length;
  const good = flags.length - toFix;
  const daysLeft = expiresAt ? daysUntil(expiresAt) : null;
  const posture = m.swayCount === 0 ? "Steady" : m.swayCount === 1 ? "Swayed once" : `Swayed ${m.swayCount} times`;
  const cards = [
    { label: "Facing the camera", value: m.facingPct === null ? "—" : `${m.facingPct}%`, aim: m.facingPct === null ? "Your face wasn't clear enough to measure" : "Aim for 70% or more" },
    { label: "Gestures", value: m.gesturesPerMin === null ? "—" : `${m.gesturesPerMin}/min`, aim: m.gesturesPerMin === null ? "Your hands weren't in view enough" : "Aim for 6 to 15 a minute" },
    { label: "Posture", value: posture, aim: m.legsInView ? "Feet planted, moving with purpose" : "Legs weren't in view, so stance wasn't checked" },
  ];

  return (
    <section aria-labelledby="body-heading" className="border-t border-foreground pt-6">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">Body language</p>
      <h2 id="body-heading" className="mt-1 max-w-[30ch] text-3xl leading-[1.05] font-semibold sm:text-4xl">{body.verdict}</h2>
      <p className="mt-3 text-lg text-muted-foreground">
        {toFix === 0 ? "Nothing to fix" : toFix === 1 ? "1 thing to fix" : `${toFix} things to fix`}
        {good > 0 && `, ${good} good moment${good === 1 ? "" : "s"}`} in {formatTime(durationMs)}
        {m.facingPct !== null && ` · facing the camera ${m.facingPct}% of the time`}
      </p>
      <p className="mt-2 max-w-[65ch] text-lg">{body.summary}</p>

      {deletedAt ? (
        <p className="mt-6 rounded-lg border p-4 text-muted-foreground">
          This video was deleted on {longDate(deletedAt)}, 90 days after you uploaded it. Your body language notes stay below.
        </p>
      ) : expiresAt && daysLeft !== null && daysLeft <= VIDEO_PAGE_WARN_DAYS && (
        <p className="mt-6 rounded-lg border border-primary p-4">
          <span className="font-semibold">This video will be deleted on {longDate(expiresAt)}.</span>{" "}
          <span className="text-muted-foreground">Use Download video below to keep a copy. Your notes stay.</span>
        </p>
      )}

      <div className="mt-8">
        {links ? (
          <PosePlayer src={links.video} poseSrc={links.pose} downloadSrc={links.download} flags={flags} durationMs={durationMs} />
        ) : flags.length > 0 && (
          // no playback (deleted): the flags as a plain list
          <ul className="divide-y border-y">
            {flags.map((f) => (
              <li key={f.id} className="grid gap-1 py-4 sm:grid-cols-[6rem_minmax(0,1fr)]">
                <span className="text-sm text-muted-foreground tabular-nums">{formatTime(f.startMs)}</span>
                <div>
                  <p>
                    <span className={f.tone === "good" ? "font-semibold text-(--good)" : "font-semibold"}>{f.tone === "good" ? "Good: " : ""}{partsLabel(f.parts)}</span> · {f.title}
                  </p>
                  <p className="text-muted-foreground">{f.why} {f.fix}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* three numbers, split by hairlines (not boxed cards), each with what to aim for */}
      <dl className="mt-10 grid divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {cards.map((c) => (
          <div key={c.label} className="py-5 sm:px-6 sm:first:pl-0">
            <dt className="text-base text-muted-foreground">{c.label}</dt>
            <dd className="mt-1 text-4xl font-black tracking-[-0.03em] text-(--brand) tabular-nums">{c.value}</dd>
            <dd className="mt-1 text-base text-muted-foreground">{c.aim}</dd>
          </div>
        ))}
      </dl>

      {body.strengths.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg font-semibold">What went well</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground marker:text-brand">
            {body.strengths.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
      )}
      <p className="mt-6 text-sm text-muted-foreground">
        Measured from your outline on your device{body.framesSent > 0 ? `, with ${body.framesSent} still frame${body.framesSent === 1 ? "" : "s"} for Claude` : ""}.
        &quot;Facing the camera&quot; means your face pointed at the camera, not true eye contact.
      </p>
    </section>
  );
}
