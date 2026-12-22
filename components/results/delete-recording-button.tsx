"use client"; // needs clicks, state and the browser's Supabase login
// "Delete recording" on a results page: asks to confirm, then removes the audio file from
// storage and the row (transcript, metrics, feedback) from the database, so users can
// erase their own data. The Row Level Security delete rules from Akshith's migrations
// only let people delete their own files and rows.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ExpandingButton from "@/components/ui/expanding-button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {DIALOG_CLASS} from "@/components/topic/topic-dialog";
import { createClient } from "@/lib/supabase";

// compact: the red trash-can icon used on each History row (name says which recording, for screen readers)
// videoPaths: a video recording's video and body-tracking files (migration 0014 lets owners delete their own)
export default function DeleteRecordingButton({ id, filePath, videoPaths = [], compact, name, onDeleted }: { onDeleted?: () => void; id: string; filePath: string; videoPaths?: (string | null)[]; compact?: boolean; name?: string }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();

  async function deleteRecording() {
    setDeleting(true);
    setErrorMessage("");
    const supabase = createClient();
    // File first: if that fails we stop, and nothing is half-deleted. If the file went
    // but the row didn't, the user can just try again (removing a missing file is fine).
    const { error: fileError } = await supabase.storage.from("recordings").remove([filePath]);
    const videoFiles = videoPaths.filter((p): p is string => Boolean(p));
    const { error: videoError } = videoFiles.length ? await supabase.storage.from("videos").remove(videoFiles) : { error: null };
    if (fileError || videoError) {
      setErrorMessage("Couldn't delete the audio file. Please try again.");
      setDeleting(false);
      return;
    }
    const { error: rowError } = await supabase.from("recordings").delete().eq("id", id);
    if (rowError) {
      setErrorMessage("Couldn't delete the results. Please try again.");
      setDeleting(false);
      return;
    }
    if (onDeleted) {
      setOpen(false);
      onDeleted(); // on the History list: the row slides away, then the list closes the gap
    } else router.push("/history");
    router.refresh(); // so the History list doesn't show the deleted row from before
  }

  return (
    <>
      {compact ? (
        <ExpandingButton label="Delete" onClick={() => setOpen(true)} aria-label={`Delete ${name ?? "recording"}`}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 />
        </ExpandingButton>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)}>
          <Trash2 /> Delete recording
        </Button>
      )}
      <Dialog open={open} onOpenChange={(value) => { if (!deleting) setOpen(value); }}>
        <DialogContent showCloseButton={false} className={DIALOG_CLASS}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-[-0.03em]">Delete this recording?</DialogTitle>
            <DialogDescription className="text-base">
              This permanently deletes the {videoPaths.some(Boolean) ? "video, audio" : "audio"}, transcript and feedback. You can&apos;t undo it.
            </DialogDescription>
          </DialogHeader>
          {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-12 border-foreground/30! px-6 text-base" onClick={() => setOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" className="h-12 px-6 text-base" onClick={deleteRecording} disabled={deleting}>
              {deleting ? "Deleting..." : "Yes, delete it"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
