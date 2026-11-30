import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pairData, bracketStats, BRACKET_OF } from "../matchup/pair-data.mjs";
import { loadRuneTrees, pageProblems, runeNamesById } from "../matchup/rune-legality.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const fx = (name) => JSON.parse(fs.readFileSync(path.join(HERE, "fixtures", `${name}.json`), "utf8"));
const TREES = loadRuneTrees(ROOT);
const NAMES = await runeNamesById(ROOT);
const VOLI_STATIC = { keystone: "Lethal Tempo", primary: "Precision", primaryRunes: ["Triumph", "Legend: Haste", "Last Stand"],
  secondary: "Resolve", secondaryRunes: ["Demolish", "Revitalize"], shards: ["Attack Speed", "Adaptive Force", "Health (scaling)"] };
const IRELIA_STATIC = { keystone: "Conqueror", primary: "Precision", primaryRunes: ["Triumph", "Legend: Alacrity", "Last Stand"],
  secondary: "Resolve", secondaryRunes: ["Second Wind", "Overgrowth"], shards: ["Attack Speed", "Adaptive Force", "Health (scaling)"] };

const voli = (tiers) => pairData({
  vsByTier: Object.fromEntries(tiers.map((t) => [t, fx("volibear_top_vs_fiora")])),
  roleByTier: Object.fromEntries(tiers.map((t) => [t, fx("volibear_top")])),
  staticPage: VOLI_STATIC, trees: TREES, runeNames: NAMES,
});

test("tiers map to the three brackets", () => {
  assert.deepEqual(BRACKET_OF, { iron: "low", bronze: "low", silver: "low", gold: "mid", platinum: "mid", emerald_plus: "high" });
});

test("writes all three brackets for fixture pages", () => {
  const d = voli(["emerald_plus"]);
  for (const b of ["low", "mid", "high"]) {
    assert.ok(d.runes[b], `runes.${b}`);
    assert.ok(d.items[b]?.length === 5, `items.${b} has 5 slots`);
  }
  // No low/mid pages: those brackets fall back to the high data.
  assert.equal(d.runes.low.bracket, "high");
  // Volibear vs Fiora at Emerald+ keeps Lethal Tempo (research 2026-11-30).
  assert.equal(d.runes.high.keystone, "Lethal Tempo");
  // Slot 1: the rule's choice first, then the next most common, each [id, wr, games, minute].
  const [first] = d.items.high[0];
  assert.equal(first.length, 4);
  assert.ok(first[2] >= 150);
});

test("brackets are tier sums", () => {
  const one = bracketStats({ emerald_plus: fx("volibear_top_vs_fiora") }, NAMES);
  const three = bracketStats({ iron: fx("volibear_top_vs_fiora"), bronze: fx("volibear_top_vs_fiora"), silver: fx("volibear_top_vs_fiora") }, NAMES);
  const lt = one.runes.high["Lethal Tempo"].primary;
  assert.equal(three.runes.low["Lethal Tempo"].primary.n, 3 * lt.n);
  assert.ok(Math.abs(three.runes.low["Lethal Tempo"].primary.wr - lt.wr) < 1e-9);
  assert.equal(three.runes.mid, undefined);
  const t1 = one.time.high.time[4];
  assert.equal(three.time.low.time[4], 3 * t1);
});

test("every page passes rune legality", () => {
  for (const d of [voli(["emerald_plus"]), voli(["iron", "gold", "emerald_plus"]),
    pairData({ vsByTier: { emerald_plus: fx("irelia_top_vs_kayle") }, roleByTier: { emerald_plus: fx("irelia_top") },
      staticPage: IRELIA_STATIC, trees: TREES, runeNames: NAMES })]) {
    for (const b of ["low", "mid", "high"]) if (d.runes[b]) assert.deepEqual(pageProblems(d.runes[b], TREES), [], b);
  }
});

test("scaling verdict per bracket: Irelia vs Kayle fades", () => {
  const d = pairData({ vsByTier: { emerald_plus: fx("irelia_top_vs_kayle") }, roleByTier: { emerald_plus: fx("irelia_top") },
    staticPage: IRELIA_STATIC, trees: TREES, runeNames: NAMES });
  assert.equal(d.scaling.high.verdict, "fade");
  assert.equal(d.scaling.low.verdict, "fade"); // falls back to high
});

test("output stays under 2 KB per pair", () => {
  assert.ok(JSON.stringify(voli(["iron", "gold", "emerald_plus"])).length < 2048);
});

test("pageProblems catches an illegal page", () => {
  assert.ok(pageProblems({ ...VOLI_STATIC, secondaryRunes: ["Second Wind", "Bone Plating"] }, TREES).length > 0);
  assert.ok(pageProblems({ ...VOLI_STATIC, shards: ["Health", "Adaptive Force", "Health"] }, TREES).length > 0);
  assert.deepEqual(pageProblems(VOLI_STATIC, TREES), []);
});

test("compactBrackets stores a bracket equal to the next one up as that bracket's name", async () => {
  const { compactBrackets } = await import("../matchup/pair-data.mjs");
  const page = { keystone: "Grasp of the Undying" };
  const c = compactBrackets({ runes: { low: page, mid: { ...page }, high: { ...page } }, items: { low: [[1]], mid: [[2]], high: [[2]] }, scaling: { low: null, mid: null, high: null } });
  assert.deepEqual(c.runes, { low: "mid", mid: "high", high: page });
  assert.deepEqual(c.items, { low: [[1]], mid: "high", high: [[2]] });
  assert.deepEqual(c.scaling, { low: "mid", mid: "high", high: null });
});
test("compactBrackets: rune pages that differ only in the bracket they were decided in are equal", async () => {
  const { compactBrackets } = await import("../matchup/pair-data.mjs");
  const page = (bracket) => ({ keystone: "Lethal Tempo", primaryRunes: ["Triumph"], bracket });
  const c = compactBrackets({ runes: { low: page("low"), mid: page("mid"), high: page("high") }, items: { low: null, mid: null, high: null }, scaling: { low: null, mid: null, high: null } });
  assert.deepEqual(c.runes, { low: "mid", mid: "high", high: { keystone: "Lethal Tempo", primaryRunes: ["Triumph"] } });
});
