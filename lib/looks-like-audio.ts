// Is this really an audio file? Reads the first bytes, because the name and type come from the browser and can say
// anything. Checked on the server before a file is sent to (and billed by) the transcription service.
// Kept wide on purpose: any real audio format passes, even one saved under the wrong name.
export function looksLikeAudio(bytes: Uint8Array): boolean {
  let start = 0;
  while (start < bytes.length && bytes[start] === 0) start++; // some MP3s begin with empty padding
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[start] === 0xff && (bytes[start + 1] & 0xe0) === 0xe0) return true; // MP3 or AAC with no tag
  if (text(start, start + 3) === "ID3") return true; // MP3 with a tag
  if (["RIFF", "RF64"].includes(text(0, 4))) return text(8, 12) === "WAVE";
  if (["OggS", "fLaC"].includes(text(0, 4))) return true;
  if (["ftyp", "moov", "mdat", "wide", "free"].includes(text(4, 8))) return true; // MP4 / M4A
  return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3; // WebM
}

// The same check on a stored file, by its signed link. Only the start is downloaded.
export async function linkIsAudio(link: string): Promise<boolean> {
  const response = await fetch(link, { headers: { Range: "bytes=0-4095" } });
  if (!response.ok) return false;
  return looksLikeAudio(new Uint8Array(await response.arrayBuffer()));
}
