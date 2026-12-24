// Memorize mode (lib/memorize/memorize.ts): which words hide, in what order, and what survives a reload.
// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { hiddenAt, hideOrder, hint, LAST_LEVEL, readSaved, tokenize, weakLines, weight, words } from "@/lib/memorize/memorize";

const SCRIPT = "Good morning everyone. In 1969, Neil Armstrong walked on the Moon.\n\nThe mission of the crew was to land safely and return home.";

test("splits words from punctuation and spaces, and numbers the sentences", () => {
  const list = words(tokenize(SCRIPT));
  assert.equal(list.length, 23);
  assert.deepEqual([list[2].before, list[2].core, list[2].after], ["", "everyone", "."]);
  assert.deepEqual([list[3].core, list[4].core, list[4].after], ["In", "1969", ","]);
  assert.equal(list[0].line, 0);
  assert.equal(list[3].line, 1);
  assert.equal(list[11].line, 2); // "The" after the blank line: the next sentence, not one skipped
  assert.equal(words(tokenize("Stop — then go.")).length, 3); // a lone dash is not a word
});

test("small words hide first, key words last", () => {
  assert.equal(weight("the", false), 0);
  assert.equal(weight("Of", true), 0);
  assert.equal(weight("1969", false), 3);
  assert.equal(weight("Armstrong", false), 3);
  assert.equal(weight("Good", true), 1); // capital only because it starts the sentence
  assert.equal(weight("mission", false), 2);
  const list = words(tokenize(SCRIPT));
  const order = hideOrder(SCRIPT);
  const first = hiddenAt(order, 1); // 25%
  for (const i of first) assert.equal(weight(list[i].core, false), 0, `${list[i].core} should be a small word`);
  const lastFew = order.slice(-4).map((i) => list[i].core).sort();
  assert.deepEqual(lastFew, ["1969", "Armstrong", "Moon", "Neil"].sort());
});

test("the same words hide after a reload, and each level keeps the last one's", () => {
  assert.deepEqual(hideOrder(SCRIPT), hideOrder(SCRIPT));
  const order = hideOrder(SCRIPT);
  const sizes = [0, 1, 2, 3, 4, 5].map((l) => hiddenAt(order, l).size);
  assert.deepEqual(sizes, [0, 6, 12, 17, 23, 23]);
  for (let l = 1; l < LAST_LEVEL; l++) for (const i of hiddenAt(order, l)) assert.ok(hiddenAt(order, l + 1).has(i));
  assert.notDeepEqual(hideOrder(SCRIPT + " Thank you."), order.concat([23, 24])); // a different script, its own order
});

test("first-letter hints only on the first-letters level", () => {
  assert.equal(hint("Armstrong", 4), "A");
  assert.equal(hint("Armstrong", 5), "");
  assert.equal(hint("Armstrong", 2), "");
});

test("weak lines: the sentences peeked in most", () => {
  const tokens = tokenize(SCRIPT);
  assert.deepEqual(weakLines(tokens, []), []);
  const lines = weakLines(tokens, [12, 13, 14, 5]);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].peeks, 3);
  assert.match(lines[0].text, /^The mission of the crew/);
  assert.match(lines[1].text, /^In 1969, Neil Armstrong/);
});

test("reads back only sensible saved data", () => {
  assert.equal(readSaved(null, 6000), null);
  assert.equal(readSaved("not json", 6000), null);
  assert.equal(readSaved(JSON.stringify({ script: "  " }), 6000), null);
  assert.equal(readSaved(JSON.stringify({ script: "x".repeat(6001) }), 6000), null);
  const saved = readSaved(JSON.stringify({ script: SCRIPT, level: 99, peeked: [1, 1, -2, 3.5, "4", 500, 7] }), 6000);
  assert.deepEqual(saved, { script: SCRIPT, level: LAST_LEVEL, peeked: [1, 7] });
});
