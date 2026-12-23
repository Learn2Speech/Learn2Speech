"use client"; // builds the file in the browser
// Settings, "Your data": one press downloads every recording and result as a .zip (lib/download/my-data.ts).
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { AuthMessage } from "@/components/auth/auth-card";
import { useLeaveWarning } from "@/components/leave-page";
import { BOX, ROW } from "@/components/settings/preferences";
import { playSound } from "@/components/ui-sounds";
import { Button } from "@/components/ui/button";
import { buildDownload } from "@/lib/download/my-data";
import { createClient } from "@/lib/supabase";

export default function DownloadData() {
  const [progress, setProgress] = useState<string | null>(null); // null when nothing is running
  const [result, setResult] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useLeaveWarning(progress !== null);

  async function download() {
    setProgress("Getting your recordings...");
    setResult(null);
    try {
      const { zip, missing } = await buildDownload(createClient(), (done, total) => setProgress(`Recording ${done + 1} of ${total}...`));
      const url = URL.createObjectURL(zip);
      const link = document.createElement("a");
      link.href = url;
      link.download = `learn2speech-data-${new Date().toLocaleDateString("en-CA")}.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000); // a big file needs a moment to start saving
      playSound("done");
      setResult(missing.length === 0 ? { kind: "success", text: "Done. Look for the .zip file in your downloads." }
        : { kind: "error", text: `Downloaded, but ${missing.length} ${missing.length === 1 ? "file is" : "files are"} missing. "missing files.txt" inside lists them. If your connection dropped, try again.` });
    } catch {
      setResult({ kind: "error", text: "Couldn't get your data. Check your connection and try again." });
    }
    setProgress(null);
  }

  return (
    <div className={BOX}>
      <div className="space-y-3">
        <div className={ROW}>
          <div className="min-w-0 flex-1 basis-56">
            <p className="font-medium">Download your data</p>
            <p className="text-sm text-muted-foreground">All your recordings, with their transcripts and feedback, in one .zip file.</p>
          </div>
          <Button variant="outline" onClick={download} disabled={progress !== null} className="h-11 bg-background px-4">
            {progress === null ? <><Download /> Download</> : <><Loader2 className="animate-spin" /> Working...</>}
          </Button>
        </div>
        <p role="status" className="text-sm text-muted-foreground tabular-nums empty:hidden">{progress && `${progress} Keep this page open.`}</p>
        {result && <AuthMessage kind={result.kind}>{result.text}</AuthMessage>}
      </div>
    </div>
  );
}
