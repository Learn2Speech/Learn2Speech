// Claude's evaluation streams in as JSON, reaction first (it's the first field of the schema). This reads the
// reaction out of the part that has arrived so far, so the coach can start talking before the rest is written.
// Pure, so it can be tested; the browser calls it on every piece that arrives.
export function partialString(json: string, key: string): { text: string; complete: boolean } | null {
  const keyAt = json.indexOf(`"${key}"`);
  if (keyAt === -1) return null;
  let i = keyAt + key.length + 2;
  while (i < json.length && /\s/.test(json[i])) i++;
  if (json[i] !== ":") return null;
  i++;
  while (i < json.length && /\s/.test(json[i])) i++;
  if (json[i] !== '"') return null;
  i++;
  let text = "";
  while (i < json.length) {
    const c = json[i];
    if (c === '"') return { text, complete: true };
    if (c !== "\\") { text += c; i++; continue; }
    const next = json[i + 1];
    if (next === undefined) break; // the escape is cut in half: wait for the next piece
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return { text, complete: false };
      text += String.fromCharCode(parseInt(hex, 16));
      i += 6;
      continue;
    }
    text += ({ n: " ", t: " ", r: " ", b: "", f: "" } as Record<string, string>)[next] ?? next; // \" \\ \/ stay as they are
    i += 2;
  }
  return { text, complete: false };
}
