// The data download (lib/download). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDownload, folderName, resultsText } from "@/lib/download/my-data";
import { crc32 } from "@/lib/download/zip";
import type { Recording } from "@/lib/recording-types";

const row = (name: string, extra: Partial<Recording> = {}) => ({
  original_name: name, created_at: "2026-12-20T12:00:00Z", status: "uploaded", file_path: "u/a.webm", ...extra,
}) as Recording;

test("folder names: unique, and safe on every computer", () => {
  const taken = new Set<string>();
  const names = ["Take", "take", "../a:b?.mp3", "خطابي", "🎤🔥", "🎤"].map((n) => folderName(row(n), taken).slice(11));
  assert.deepEqual(names, ["Take", "take (2)", "a b", "خطابي", "Recording", "Recording (2)"]);
});

test("results text: says so when there are no results", () => {
  assert.match(resultsText(row("Take")), /no results yet/);
  assert.match(resultsText(row("Take", { status: "failed", error_message: "Too quiet" })), /No results: Too quiet/);
});

test("zip: a real unzip accepts it, and a missing file is reported", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  // 150 recordings, so the list takes two pages; the last one's audio is gone
  const rows = Array.from({ length: 150 }, (_, i) => row(i % 2 ? "Same name" : "خطابي", { file_path: i === 149 ? "u/gone.webm" : `u/${i}.webm` }));
  const query = { select: () => query, order: () => query, range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }) };
  const supabase = {
    auth: { getUser: async () => ({ data: { user: { email: "e@test.local", user_metadata: {} } } }) },
    from: () => query,
    storage: { from: () => ({ download: async (path: string) => ({ data: path === "u/gone.webm" ? null : new Blob([`audio ${path}`]) }) }) },
  } as unknown as SupabaseClient;
  const { zip, missing } = await buildDownload(supabase, () => {});
  assert.equal(missing.length, 1);

  const folder = mkdtempSync(join(tmpdir(), "l2s-zip-"));
  try {
    const file = join(folder, "data.zip");
    writeFileSync(file, Buffer.from(await zip.arrayBuffer()));
    // Python reads the names and checks every checksum; it's on Macs and on GitHub's test machines
    const out = execFileSync("python3", ["-I", "-c", "import zipfile,sys,json; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps([z.testzip(), z.namelist(), len(json.loads(z.read('data.json'))['recordings'])]))", file], { encoding: "utf8" });
    const [bad, names, count] = JSON.parse(out) as [string | null, string[], number];
    assert.equal(bad, null);
    assert.equal(count, 150);
    assert.equal(names.length, 149 + 150 + 2); // audio, results, data.json and the list of missing files
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.includes("2026-12-20 خطابي/audio.webm") && names.includes("missing files.txt"));
  } finally { rmSync(folder, { recursive: true }); }
});
