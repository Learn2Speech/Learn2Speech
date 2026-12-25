// Memorize mode (app/(app)/(workspace)/memorize): the script hides a bit more each round until it can be said
// from memory. Pure code, no AI, nothing sent anywhere, so tests can check it.
//
// - The order words hide in comes from the script's own text (a hash), so a reload hides the same words.
// - Small words ("the", "of") hide first, key words (names, numbers, long words) last.
// - Each level hides more of the same order, so a word hidden at 25% stays hidden at 50% and 75%.

export type LevelKind = "share" | "letters" | "blank";
export type Level = { label: string; short: string; kind: LevelKind; share: number };

export const LEVELS: Level[] = [
  { label: "Full text", short: "Full", kind: "share", share: 0 },
  { label: "25% hidden", short: "25%", kind: "share", share: 0.25 },
  { label: "50% hidden", short: "50%", kind: "share", share: 0.5 },
  { label: "75% hidden", short: "75%", kind: "share", share: 0.75 },
  { label: "First letters only", short: "Letters", kind: "letters", share: 1 },
  { label: "Blank", short: "Blank", kind: "blank", share: 1 },
];
export const LAST_LEVEL = LEVELS.length - 1;

// the browser key the script, the round and the peeked words are kept under (listed in /privacy#cookies;
// removed on log out by components/settings/settings-sync.tsx)
export const MEMORIZE_KEY = "l2s-memorize";

const SMALL_WORDS = new Set(
  ("a an the of to in on at by for from with and or but nor so as if is are was were be been being am it its " +
    "this that these those there their they them we us our you your i me my he him his she her hers do does did " +
    "has have had will would can could shall should may might must not no yes than then too very just also up " +
    "out into over about all any some each such what which who whom whose when where why how here")
    .split(" "),
);

// One piece of the script: a word (with the punctuation around it kept apart) or the spaces between words
export type Token =
  | { type: "space"; text: string }
  | { type: "word"; index: number; before: string; core: string; after: string; line: number };

// Splits the script into words and spaces. `line` is the sentence (or line) a word belongs to, for weak lines.
export function tokenize(script: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 0;
  for (const piece of script.split(/(\s+)/)) {
    if (!piece) continue;
    if (/^\s+$/.test(piece)) {
      tokens.push({ type: "space", text: piece });
      if (piece.includes("\n") && index > 0) line = nextLine(tokens, line);
      continue;
    }
    const m = piece.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
    const [before, core, after] = m ? [m[1], m[2], m[3]] : ["", piece, ""];
    if (!core) {
      tokens.push({ type: "space", text: piece }); // a lone dash or symbol: always shown, never hidden
      continue;
    }
    tokens.push({ type: "word", index: index++, before, core, after, line });
    if (/[.!?]["')\]]*$/.test(after)) line = nextLine(tokens, line);
  }
  return tokens;
}

// a new sentence starts only once the current one has a word (so "\n\n" after a full stop doesn't skip a number)
function nextLine(tokens: Token[], line: number): number {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    if (t.type === "word") return t.line === line ? line + 1 : line;
  }
  return line;
}

export function words(tokens: Token[]) {
  return tokens.filter((t): t is Extract<Token, { type: "word" }> => t.type === "word");
}

// FNV-1a: a small, stable hash, so the same script always gives the same order
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// How important a word is: 0 = small word (hides first) ... 3 = key word (hides last)
export function weight(core: string, sentenceStart: boolean): number {
  const plain = core.toLowerCase().replace(/[’']/g, "");
  if (SMALL_WORDS.has(plain)) return 0;
  if (/\p{N}/u.test(core)) return 3; // numbers, years, statistics
  if (!sentenceStart && /^\p{Lu}/u.test(core)) return 3; // names and places
  if ([...plain].length >= 7) return 2;
  return 1;
}

// Every word's index, in the order they hide. Ties are broken by the script's hash, so it is stable on reload.
export function hideOrder(script: string, tokens: Token[] = tokenize(script)): number[] {
  const list = words(tokens);
  const seed = hash(script);
  const ranked = list.map((w, i) => {
    const start = i === 0 || list[i - 1].line !== w.line;
    return { index: w.index, weight: weight(w.core, start), tie: hash(`${seed}:${w.index}:${w.core}`) };
  });
  ranked.sort((a, b) => a.weight - b.weight || a.tie - b.tie || a.index - b.index);
  return ranked.map((r) => r.index);
}

// The words hidden at a level: the first share of the order
export function hiddenAt(order: number[], level: number): Set<number> {
  const share = LEVELS[clampLevel(level)].share;
  return new Set(order.slice(0, Math.round(order.length * share)));
}

export function clampLevel(level: unknown): number {
  const n = typeof level === "number" && Number.isFinite(level) ? Math.round(level) : 0;
  return Math.min(LAST_LEVEL, Math.max(0, n));
}

// What a hidden word shows: its first letter at the "First letters" level, nothing at the others
export function hint(core: string, level: number): string {
  return LEVELS[clampLevel(level)].kind === "letters" ? [...core][0] : "";
}

// The sentences the speaker peeked in most: their text and how many peeks, most first (ties: earlier first)
export function weakLines(tokens: Token[], peeked: Iterable<number>, max = 3): { text: string; peeks: number }[] {
  const seen = new Set(peeked);
  const lines = new Map<number, { text: string[]; peeks: number }>();
  for (const w of words(tokens)) {
    const line = lines.get(w.line) ?? { text: [], peeks: 0 };
    line.text.push(w.before + w.core + w.after);
    if (seen.has(w.index)) line.peeks++;
    lines.set(w.line, line);
  }
  return [...lines.entries()]
    .filter(([, l]) => l.peeks > 0)
    .sort((a, b) => b[1].peeks - a[1].peeks || a[0] - b[0])
    .slice(0, max)
    .map(([, l]) => ({ text: shorten(l.text.join(" ")), peeks: l.peeks }));
}

function shorten(text: string, max = 140): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// What is kept in the browser. Read back carefully: it may be old, edited by hand or from another version.
export type Saved = { script: string; level: number; peeked: number[] };

export function readSaved(raw: string | null, maxLength: number): Saved | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const { script, level, peeked } = value as Record<string, unknown>;
    if (typeof script !== "string" || !script.trim() || script.length > maxLength) return null;
    const count = words(tokenize(script)).length;
    const marks = Array.isArray(peeked)
      ? [...new Set(peeked.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < count))]
      : [];
    return { script, level: clampLevel(level), peeked: marks };
  } catch {
    return null;
  }
}
