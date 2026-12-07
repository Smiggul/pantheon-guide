import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { matchupDir, assertPrivate, runesAndItems } from "../matchup/read-files.mjs";

const ROOT = path.resolve("repo");

test("the data folder is private by default", () => {
  assert.equal(matchupDir(ROOT, {}), path.join(ROOT, ".scratch", "matchups"));
  assert.doesNotThrow(() => assertPrivate(ROOT, matchupDir(ROOT, {})));
  assert.doesNotThrow(() => assertPrivate(ROOT, path.resolve("elsewhere")));
});
test("refuses a folder that would be committed or shipped", () => {
  for (const d of ["public/data/matchups", "dist/data", "src", "."]) assert.throws(() => assertPrivate(ROOT, path.join(ROOT, d)), /stay out of the app/);
});
test("keeps only runes and items", () => {
  const d = { runes: 1, path: 2, boots: 3, start: 4, quest: 5, skill: 6, spells: 7, scaling: 8 };
  assert.deepEqual(runesAndItems({ patch: "x", pairs: { a: d } }), { patch: "x", pairs: { a: { runes: 1, path: 2, boots: 3, start: 4, quest: 5 } } });
});
