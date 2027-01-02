"use client";
// The "More" menu on a recording: on each History row (rename, delete) and on a results page (share card, report, and a way
// to another speech as well). The popups live here, outside the menu, because the menu is gone once something is picked.
import { useState } from "react";
import { Image as Picture, Pencil, Printer, Shuffle, Trash2, Upload } from "lucide-react";
import RenameRecordingDialog from "@/components/history/rename-recording-dialog";
import DeleteRecordingDialog from "@/components/results/delete-recording-dialog";
import { ShareCardDialog, type ShareCardProps } from "@/components/results/share-card";
import MoreMenu, { type MoreItem } from "@/components/ui/more-menu";

export default function RecordingMenu({ id, name, filePath, videoPaths, compact, share, report, another, onDeleted }: {
  id: string;
  name: string;
  filePath: string;
  videoPaths?: (string | null)[];
  compact?: boolean;
  share?: ShareCardProps | null; // the numbers for the share card, once there are results
  report?: boolean; // there is a printable report
  another?: "impromptu" | "upload" | null; // the way to a different speech
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState<"share" | "rename" | "delete" | null>(null);
  const items: MoreItem[] = [];
  if (another === "impromptu") items.push({ label: "Try another topic", Icon: Shuffle, href: "/impromptu" });
  if (another === "upload") items.push({ label: "Upload another speech", Icon: Upload, href: "/upload" });
  if (share) items.push({ label: "Share card", Icon: Picture, onSelect: () => setOpen("share") });
  if (report) items.push({ label: "Print report", Icon: Printer, href: `/history/${id}/report` });
  items.push({ label: "Rename", Icon: Pencil, onSelect: () => setOpen("rename") });
  // available in every state, so people can always erase their own data
  items.push({ label: "Delete", Icon: Trash2, destructive: true, onSelect: () => setOpen("delete") });
  const change = (which: "rename" | "delete") => (o: boolean) => setOpen(o ? which : null);
  return (
    <>
      <MoreMenu items={items} of={name} compact={compact} />
      {share && open === "share" && <ShareCardDialog {...share} onClose={() => setOpen(null)} />}
      <RenameRecordingDialog id={id} name={name} open={open === "rename"} onOpenChange={change("rename")} />
      <DeleteRecordingDialog id={id} filePath={filePath} videoPaths={videoPaths} onDeleted={onDeleted} open={open === "delete"} onOpenChange={change("delete")} />
    </>
  );
}
