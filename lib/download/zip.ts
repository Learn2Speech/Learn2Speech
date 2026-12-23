// Puts files into one .zip in the browser. Not compressed: audio is already as small as it gets.
// shortcut: classic zip, so under 4 GB and 65,535 files (one account stores at most 300 MB of audio); zip64 if that ever grows
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
export function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}

// fields as [value, size in bytes], little endian
function pack(fields: [number, 2 | 4][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [, size]) => sum + size, 0)));
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

export class Zip {
  private parts: BlobPart[] = [];
  private index: BlobPart[] = [];
  private offset = 0;
  private indexSize = 0;
  private count = 0;

  // one file at a time, so only the current one has to be read into memory
  async add(path: string, content: string | Blob, date: Date) {
    const blob = new Blob([content]);
    const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
    const name = new TextEncoder().encode(path);
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    // 0x0800: the names are UTF-8, so Arabic and accents survive. The first 0 is "not compressed".
    const shared: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [day, 2], [crc, 4], [blob.size, 4], [blob.size, 4], [name.length, 2], [0, 2]];
    const header = pack([[0x04034b50, 4], ...shared]);
    const entry = pack([[0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [this.offset, 4]]);
    this.parts.push(header, name, blob);
    this.index.push(entry, name);
    this.offset += header.length + name.length + blob.size;
    this.indexSize += entry.length + name.length;
    this.count++;
  }

  finish(): Blob {
    const end = pack([[0x06054b50, 4], [0, 2], [0, 2], [this.count, 2], [this.count, 2], [this.indexSize, 4], [this.offset, 4], [0, 2]]);
    return new Blob([...this.parts, ...this.index, end], { type: "application/zip" });
  }
}
