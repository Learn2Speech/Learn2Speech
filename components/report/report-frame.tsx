"use client"; // the print button and the "include transcript" choice
// The frame around a printable report: a bar (screen only) with the way back, a plain note on what the report
// contains, an optional "Include the transcript" choice and "Print or save as PDF" (the browser's own print
// dialog, window.print, which offers Save as PDF on every major browser). The report itself prints light,
// without the top bar or footer (app/globals.css, @media print).
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  back: { href: string; label: string };
  note: string;                  // what's in it, said before printing (privacy)
  transcript?: React.ReactNode;  // offered as an opt-out section; printed on its own page
  children: React.ReactNode;
};

export default function ReportFrame({ back, note, transcript, children }: Props) {
  const [withTranscript, setWithTranscript] = useState(true);
  return (
    <>
      <div className="mb-10 space-y-4 rounded-[1.75rem] bg-accent p-6 print:hidden">
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {back.label}
        </Link>
        <p className="max-w-[65ch] text-muted-foreground">{note}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button type="button" size="lg" onClick={() => window.print()} className="h-12 px-6 text-base">
            <Printer /> Print or save as PDF
          </Button>
          {transcript && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={withTranscript} onChange={(e) => setWithTranscript(e.target.checked)} className="size-4 accent-(--primary)" />
              Include the full transcript
            </label>
          )}
        </div>
      </div>
      <article className="report mx-auto max-w-3xl">
        {children}
        {transcript && withTranscript && <div className="break-before-page">{transcript}</div>}
      </article>
    </>
  );
}
