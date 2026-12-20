// Transcript tools (lib/transcript-tools.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { audioType, clock, findMatches, transcriptFileName, transcriptFileText, wordAt } from "@/lib/transcript-tools";

const words = "Hi everyone, um, today I want to talk about sleep. Sleeping well matters.".split(" ")
  .map((text, i) => ({ text, start: i * 500, end: i * 500 + 400, confidence: 1 }));

test("player: the word being said is the last one that started", () => {
  assert.equal(wordAt(words, -1), -1);   // before the first word
  assert.equal(wordAt(words, 0), 0);
  assert.equal(wordAt(words, 499), 0);   // in the gap after word 0
  assert.equal(wordAt(words, 500), 1);
  assert.equal(wordAt(words, 99_999), words.length - 1);
  assert.equal(wordAt([], 100), -1);
});

test("player: file endings map to types the browser is asked about", () => {
  assert.deepEqual(audioType("user/abc.m4a"), { mime: "audio/mp4", label: "M4A" });
  assert.equal(audioType("user/abc.WEBM").mime, "audio/webm");
  assert.equal(audioType("user/abc.mp3").mime, "audio/mpeg");
  assert.equal(audioType("user/abc.xyz").mime, ""); // unknown: the page says it can't play it
});

test("search: case and punctuation ignored; one word finds longer words; several words match in a row", () => {
  assert.deepEqual(findMatches(words, "SLEEP").map((m) => m.first), [9, 10]);   // "sleep." and "Sleeping"
  assert.deepEqual(findMatches(words, "um"), [{ first: 2, length: 1 }]);
  assert.deepEqual(findMatches(words, "talk ab"), [{ first: 7, length: 2 }]);  // the last word can be half typed
  assert.deepEqual(findMatches(words, "want talk"), []);                       // not next to each other
  assert.deepEqual(findMatches(words, "   "), []);
  assert.deepEqual(findMatches(words, ",,,"), []);
});

test("download: a short header, the text, and a safe file name", () => {
  const text = transcriptFileText("Hello there.", "Debate prep", "2026-12-19T12:00:00Z", 65_000);
  const lines = text.split("\r\n");
  assert.equal(lines[0], "Debate prep");
  assert.match(lines[1], /2026.*1:05 long/);
  assert.equal(lines.at(-2), "Hello there.");
  assert.equal(transcriptFileName("speech.m4a"), "speech - transcript.txt");
  assert.equal(transcriptFileName("a/b\\c:*?<>|.mp3"), "a b c - transcript.txt");
  assert.equal(transcriptFileName(undefined), "transcript - transcript.txt");
  assert.equal(transcriptFileName("x".repeat(200)).length, 60 + " - transcript.txt".length);
  assert.equal(clock(65.9), "1:05");
  assert.equal(clock(Number.POSITIVE_INFINITY), "0:00");
});
