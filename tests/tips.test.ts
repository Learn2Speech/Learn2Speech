// Speaking tips (lib/tips/tips.ts) and their links in the Help menu. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { TIP_PAGES } from "@/components/nav-links";
import { TIPS } from "@/lib/tips/tips";

test("the Help menu lists every tips page", () => {
  assert.deepEqual(TIP_PAGES.map((p) => p.href).sort(), [...TIPS.map((t) => `/tips/${t.slug}`), "/how-to-stop-saying-um"].sort());
});
