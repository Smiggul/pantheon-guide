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
// The bundled item list has names only; starting items get their price, the rest count as finished.
const START_GOLD = { 1055: 450, 2003: 50, 3865: 400 };
const ITEMS = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, "public", "ddragon", "data", "item.json"), "utf8")).data)
  .map(([id, i]) => [id, { name: i.name, maps: { 11: true }, gold: { total: START_GOLD[id] ?? 3000, purchasable: true } }]));
const VOLI_STATIC = { keystone: "Lethal Tempo", primary: "Precision", primaryRunes: ["Triumph", "Legend: Haste", "Last Stand"],
  secondary: "Resolve", secondaryRunes: ["Demolish", "Revitalize"], shards: ["Attack Speed", "Adaptive Force", "Health (scaling)"] };
const IRELIA_STATIC = { keystone: "Conqueror", primary: "Precision", primaryRunes: ["Triumph", "Legend: Alacrity", "Last Stand"],
  secondary: "Resolve", secondaryRunes: ["Second Wind", "Overgrowth"], shards: ["Attack Speed", "Adaptive Force", "Health (scaling)"] };

const voli = (tiers) => pairData({
  vsByTier: Object.fromEntries(tiers.map((t) => [t, fx("volibear_top_vs_fiora")])),
  roleByTier: Object.fromEntries(tiers.map((t) => [t, fx("volibear_top")])),
  staticPage: VOLI_STATIC, trees: TREES, runeNames: NAMES, items: ITEMS,
});

test("tiers map to the three brackets", () => {
  assert.deepEqual(BRACKET_OF, { iron: "low", bronze: "low", silver: "low", gold: "mid", platinum: "mid", emerald_plus: "high" });
});

test("writes all three brackets for fixture pages", () => {
  const d = voli(["emerald_plus"]);
  for (const b of ["low", "mid", "high"]) {
    assert.ok(d.runes[b], `runes.${b}`);
    assert.ok(Array.isArray(d.path[b]), `path.${b}`);
  }
  // No low/mid pages: those brackets fall back to the high data.
  assert.equal(d.runes.low.bracket, "high");
  // Volibear vs Fiora at Emerald+ keeps Lethal Tempo (research 2026-11-30).
  assert.equal(d.runes.high.keystone, "Lethal Tempo");
  // Five items in buying order, none twice (the fixture's item pages are whole).
  assert.equal(new Set(d.path.high).size, d.path.high.length);
  assert.equal(d.path.high.length, 5);
  assert.ok(d.decided.high >= 1, "the matchup decided something");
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

// A whole build from one page each: every part follows the rule of 2026-12-01.
const FULL = (over = {}) => ({ header: { n: 2000, wr: 50 }, runes: { stats: {} }, sidebar: { time: { time: { 4: 1000 }, timeWin: { 4: 500 } } },
  spells: [["4_14", 50, 80, 900], ["4_12", 49, 20, 200]], startSet: [["1055_2003", 50, 80, 900], ["1055", 60, 10, 200]],
  skillOrder: [["QEW", 50, 90, 900]], skill15: [[132114131343322, 50, 60, 800]], boots: [[9999, 20, 10, 5000], [3047, 50, 60, 900]],
  mods: [[[5005, 5008, 5001], 50, 600]], item1: [[6692, 50, 70, 900, 12]], item2: [[3071, 50, 70, 900, 18]], ...over });
const full = (page, role = "Top") => pairData({ vsByTier: { emerald_plus: page }, roleByTier: { emerald_plus: page },
  staticPage: VOLI_STATIC, trees: TREES, runeNames: NAMES, items: ITEMS, role });
test("a pair carries the whole build", () => {
  const d = full(FULL());
  assert.deepEqual(d.spells.high, ["Flash", "Ignite"]);
  assert.equal(d.start.high, "1055_2003");
  assert.equal(d.skill.high, "QEW|QEWQQRQEQEREEWW" + "RWW");
  assert.equal(d.boots.high, 3047, "'no boots' is not a choice");
  assert.deepEqual(d.path.high, [6692, 3071]);
  assert.equal(d.quest.high, null);
  assert.deepEqual(d.spells.low, d.spells.high, "low falls back upwards");
});
test("Mejai's is never recommended: its win rate says the buyer was already ahead", () => {
  const d = full(FULL({ item1: [[3041, 78, 60, 900, 9], [6692, 50, 40, 600, 12]] }));
  assert.equal(d.path.high[0], 6692);
});
test("a support's quest item is its own field, not an item slot", () => {
  const d = full(FULL({ startSet: [["3865_2003_2003", 50, 90, 900]], item1: [[3877, 50, 80, 900, 10], [3179, 50, 20, 300, 12]] }), "Support");
  assert.equal(d.quest.high, 3877);
  assert.deepEqual(d.path.high, [3179, 3071]);
  assert.equal(d.start.high, "3865_2003_2003");
});
test("a champion's file: rune pages stored once, and the app reads back what was decided", async () => {
  const { packChampion } = await import("../matchup/pair-data.mjs");
  const { matchupFor } = await import("../../src/data/matchupData.js");
  const d = voli(["iron", "gold", "emerald_plus"]);
  const file = packChampion({ "Volibear|Top|Fiora": d, "Volibear|Top|Garen": d }, ITEMS, { patch: "x" });
  assert.equal(file.pages.length, new Set(file.pages.map((p) => JSON.stringify(p))).size, "no page twice");
  for (const b of ["low", "mid", "high"]) {
    const m = matchupFor(JSON.parse(JSON.stringify(file)), "Volibear", "Top", "Garen", b);
    const { bracket: _b, ...page } = d.runes[b]; // eslint-disable-line no-unused-vars
    assert.deepEqual(m.runes, JSON.parse(JSON.stringify(page)));
    assert.deepEqual(m.path, d.path[b].map((id) => ITEMS[id].name));
  }
  assert.ok(JSON.stringify(file.pairs["Volibear|Top|Fiora"]).length < 700);
});
