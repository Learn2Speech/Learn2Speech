"use client"; // plays a file from this device
// Plays a recording before it's sent. The link to the file is made each time the player appears and dropped when it goes
// away: Next.js keeps a page you left in memory, so a link made once would be dead when you come back.
import { useCallback } from "react";

export default function FilePreview({ file, label }: { file: File; label: string }) {
  const attach = useCallback((audio: HTMLAudioElement | null) => {
    if (!audio) return;
    const url = URL.createObjectURL(file);
    audio.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <audio ref={attach} controls aria-label={label} className="w-full" />;
}
