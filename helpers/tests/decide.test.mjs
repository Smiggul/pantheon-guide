import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, acrossBrackets, runePage, scalingVerdict } from "../matchup/decide.mjs";

// --- the owner's rule -------------------------------------------------------
test("keeps the most common when the gap is under 2 SE", () => {
  // Volibear vs Fiora, Bronze: Grasp 61% over 123 games does not beat LT 56.5% over 464.
  assert.equal(decide([{ id: "LT", wr: 0.565, n: 464 }, { id: "Grasp", wr: 0.61, n: 123 }]).choice.id, "LT");
});
test("switches when a less common option wins by more than 2 SE with 150+ games", () => {
  const r = decide([{ id: "A", wr: 0.5, n: 3000 }, { id: "B", wr: 0.56, n: 800 }]);
  assert.equal(r.choice.id, "B");
  assert.equal(r.switched, true);
  assert.equal(r.common.id, "A");
});
test("never switches to an option under 150 games, however high its win rate", () => {
  assert.equal(decide([{ id: "A", wr: 0.5, n: 3000 }, { id: "B", wr: 0.9, n: 149 }]).choice.id, "A");
});
test("returns null under 150 games", () => assert.equal(decide([{ id: "A", wr: 0.6, n: 90 }]), null));
test("returns null for no options", () => assert.equal(decide([]), null));

// --- brackets ---------------------------------------------------------------
test("falls back low -> mid -> high", () => {
  const r = acrossBrackets({ low: [{ id: "A", wr: 0.5, n: 80 }], mid: [{ id: "B", wr: 0.5, n: 400 }] }, "low");
  assert.deepEqual([r.choice.id, r.bracket], ["B", "mid"]);
});
test("never falls back downward from the start bracket", () => {
  assert.equal(acrossBrackets({ low: [{ id: "A", wr: 0.5, n: 4000 }], mid: [{ id: "B", wr: 0.5, n: 40 }] }, "mid"), null);
});
test("uses the start bracket when it has enough games", () => {
  const r = acrossBrackets({ low: [{ id: "A", wr: 0.5, n: 400 }], high: [{ id: "B", wr: 0.5, n: 9000 }] }, "low");
  assert.deepEqual([r.choice.id, r.bracket], ["A", "low"]);
});

// --- rune pages -------------------------------------------------------------
const TREES = {
  Precision: { keystones: ["Conqueror", "Lethal Tempo"], rows: [["Absorb Life", "Triumph", "Presence of Mind"], ["Legend: Alacrity", "Legend: Haste", "Legend: Bloodline"], ["Coup de Grace", "Cut Down", "Last Stand"]] },
  Resolve: { keystones: ["Grasp of the Undying", "Aftershock"], rows: [["Demolish", "Font of Life", "Shield Bash"], ["Conditioning", "Second Wind", "Bone Plating"], ["Overgrowth", "Revitalize", "Unflinching"]] },
  Domination: { keystones: ["Electrocute"], rows: [["Cheap Shot", "Taste of Blood", "Sudden Impact"], ["Sixth Sense", "Grisly Mementos", "Deep Ward"], ["Treasure Hunter", "Relentless Hunter", "Ultimate Hunter"]] },
};
const STATIC = { keystone: "Lethal Tempo", primary: "Precision", primaryRunes: ["Triumph", "Legend: Haste", "Last Stand"], secondary: "Resolve", secondaryRunes: ["Second Wind", "Revitalize"], shards: ["Attack Speed", "Adaptive Force", "Health"] };
const P = (wr, n) => ({ primary: { wr, n } });
const S = (wr, n) => ({ secondary: { wr, n } });
// A Grasp page that clearly wins in this data.
const GRASP = {
  "Grasp of the Undying": P(0.58, 3000), "Lethal Tempo": P(0.5, 900),
  "Shield Bash": P(0.57, 2800), "Demolish": P(0.52, 200),
  "Bone Plating": P(0.57, 2500), "Second Wind": P(0.55, 500),
  "Revitalize": P(0.57, 2600), "Overgrowth": P(0.5, 300),
  "Triumph": S(0.56, 1500), "Legend: Haste": S(0.56, 1400), "Last Stand": S(0.55, 200),
  "Taste of Blood": S(0.5, 300),
};
const rowOf = (tree, rune) => TREES[tree].rows.findIndex((r) => r.includes(rune));

test("rune page is legal by construction", () => {
  const p = runePage({ high: GRASP }, TREES, "high", STATIC);
  assert.equal(p.keystone, "Grasp of the Undying");
  assert.equal(p.primary, "Resolve");
  assert.deepEqual(p.primaryRunes, ["Shield Bash", "Bone Plating", "Revitalize"]);
  assert.equal(p.secondary, "Precision");
  assert.notEqual(p.secondary, p.primary);
  // One primary rune per row, in row order; two secondary runes from two different rows.
  p.primaryRunes.forEach((r, i) => assert.equal(rowOf("Resolve", r), i));
  const secRows = p.secondaryRunes.map((r) => rowOf(p.secondary, r));
  assert.ok(secRows.every((r) => r >= 0));
  assert.notEqual(secRows[0], secRows[1]);
  assert.deepEqual(p.secondaryRunes, ["Triumph", "Legend: Haste"]);
  assert.deepEqual(p.shards, STATIC.shards);
  assert.equal(p.bracket, "high");
});
test("incomplete rune data returns null", () => {
  // Grasp wins the keystone, but its tree's row 2 has no data and the static page is another tree.
  const thin = { ...GRASP };
  delete thin["Bone Plating"]; delete thin["Second Wind"];
  assert.equal(runePage({ high: thin }, TREES, "high", STATIC), null);
});
test("a row without data keeps the static rune when the trees match", () => {
  const lt = { "Lethal Tempo": P(0.55, 3000), "Triumph": P(0.55, 2900), "Legend: Alacrity": P(0.56, 2500),
    "Revitalize": S(0.55, 2000), "Bone Plating": S(0.55, 1800) };
  const p = runePage({ high: lt }, TREES, "high", STATIC);
  assert.deepEqual(p.primaryRunes, ["Triumph", "Legend: Alacrity", "Last Stand"]);
  assert.deepEqual(p.secondaryRunes, ["Bone Plating", "Revitalize"]);
});
test("no keystone data returns null", () => assert.equal(runePage({}, TREES, "low", STATIC), null));

// --- scaling verdict --------------------------------------------------------
// lolalytics sidebar.time, Emerald+, 30 days to 2026-10-22.
const T = (time, timeWin) => ({ time, timeWin });
const IRELIA_VS_KAYLE = T({ 1: 37, 2: 289, 3: 683, 4: 1150, 5: 847, 6: 313, 7: 97 }, { 1: 26, 2: 211, 3: 499, 4: 608, 5: 391, 6: 116, 7: 48 });
const KAYLE_VS_IRELIA = T({ 1: 38, 2: 296, 3: 673, 4: 1133, 5: 835, 6: 307, 7: 92 }, { 1: 14, 2: 85, 3: 196, 4: 570, 5: 485, 6: 200, 7: 51 });
const IRELIA_TOP = T({ 1: 3092, 2: 25850, 3: 50029, 4: 85922, 5: 64818, 6: 25328, 7: 8314 }, { 1: 1774, 2: 14969, 3: 29016, 4: 44243, 5: 30721, 6: 11928, 7: 3917 });
const KAYLE_TOP = T({ 1: 1201, 2: 8584, 3: 21754, 4: 44185, 5: 36222, 6: 14957, 7: 4881 }, { 1: 569, 2: 3833, 3: 9063, 4: 23158, 5: 21558, 6: 9070, 7: 2958 });
const AATROX_VS_AKALI = T({ 1: 44, 2: 427, 3: 713, 4: 1363, 5: 1117, 6: 483, 7: 187 }, { 1: 20, 2: 248, 3: 400, 4: 703, 5: 584, 6: 262, 7: 108 });
const AATROX_TOP = T({ 1: 3771, 2: 34743, 3: 63027, 4: 119112, 5: 92614, 6: 39026, 7: 13793 }, { 1: 2040, 2: 18968, 3: 32794, 4: 61481, 5: 47032, 6: 19472, 7: 6987 });

test("Irelia vs Kayle fades, turning at 30 min", () => {
  assert.deepEqual(scalingVerdict(IRELIA_VS_KAYLE, IRELIA_TOP), { verdict: "fade", turnMinute: 30 });
});
test("Kayle vs Irelia outscales, turning at 35 min", () => {
  assert.deepEqual(scalingVerdict(KAYLE_VS_IRELIA, KAYLE_TOP), { verdict: "outscale", turnMinute: 35 });
});
test("an even pair is even with no turning minute", () => {
  assert.deepEqual(scalingVerdict(AATROX_VS_AKALI, AATROX_TOP), { verdict: "even", turnMinute: null });
});
test("too few games returns null", () => {
  assert.equal(scalingVerdict(T({ 1: 10, 6: 10 }, { 1: 5, 6: 5 }), AATROX_TOP), null);
  assert.equal(scalingVerdict(AATROX_VS_AKALI, null), null);
});

// --- expected win rate (owner, 2026-12-01): switch when the expected gain is 1+ point ---
const O = (id, wr, n, roleWr, roleN) => ({ id, wr, n, roleWr, roleN });
test("expected WR: switches when the gain is 1 point or more (Aatrox vs Tryndamere)", async () => {
  const { expectedDecide } = await import("../matchup/decide.mjs");
  const r = expectedDecide([O("Conqueror", 0.519, 4156, 0.51, 200000), O("Stormraider's Surge", 0.567, 473, 0.52, 20000)]);
  assert.equal(r.choice.id, "Stormraider's Surge");
  assert.equal(r.switched, true);
  assert.ok(r.gain >= 0.01, `gain ${r.gain}`);
});
test("expected WR: keeps the most common under a 1 point gain (Volibear vs Fiora, Emerald+)", async () => {
  const { expectedDecide } = await import("../matchup/decide.mjs");
  const r = expectedDecide([O("Lethal Tempo", 0.522, 2692, 0.511, 150000), O("Stormraider's Surge", 0.528, 318, 0.515, 10000)]);
  assert.equal(r.choice.id, "Lethal Tempo");
  assert.equal(r.switched, false);
});
test("expected WR: ignores tiny samples and options rare on the champion and in the matchup", async () => {
  const { expectedDecide } = await import("../matchup/decide.mjs");
  const base = O("Lethal Tempo", 0.51, 5000, 0.51, 230000);
  assert.equal(expectedDecide([base, O("Electrocute", 1, 1, 0.45, 209)]).choice.id, "Lethal Tempo", "1 game");
  assert.equal(expectedDecide([base, O("Conqueror", 0.65, 120, 0.53, 3000)]).choice.id, "Lethal Tempo", "2% of games both ways");
  assert.equal(expectedDecide([O("A", 0.6, 90, 0.5, 1000)]), null, "most common under 150 games");
});
// LT page whose secondary Resolve row 2 favours Second Wind in this matchup (not by 2 SE).
const LT_PAGE = { "Lethal Tempo": P(0.52, 3000), "Triumph": P(0.52, 2900), "Legend: Haste": P(0.52, 2800), "Last Stand": P(0.52, 2700),
  "Bone Plating": S(0.50, 2000), "Second Wind": S(0.53, 800), "Revitalize": S(0.52, 2500) };
const LT_ROLE = { "Lethal Tempo": P(0.51, 150000), "Triumph": P(0.51, 140000), "Legend: Haste": P(0.51, 140000), "Last Stand": P(0.51, 130000),
  "Bone Plating": S(0.51, 100000), "Second Wind": S(0.51, 60000), "Revitalize": S(0.52, 150000) };
test("whole page: a minor rune follows the matchup with role data, not without", () => {
  assert.deepEqual(runePage({ high: LT_PAGE }, TREES, "high", STATIC).secondaryRunes, ["Bone Plating", "Revitalize"], "2-SE rule");
  const p = runePage({ high: LT_PAGE }, TREES, "high", STATIC, { roleStats: { high: LT_ROLE }, offset: { high: 0 } });
  assert.deepEqual(p.secondaryRunes, ["Second Wind", "Revitalize"]);
});
test("whole page: the secondary tree follows the matchup", () => {
  const page = { ...LT_PAGE, "Taste of Blood": S(0.58, 1200), "Sixth Sense": S(0.58, 1100) };
  const role = { ...LT_ROLE, "Taste of Blood": S(0.52, 40000), "Sixth Sense": S(0.52, 38000) };
  const p = runePage({ high: page }, TREES, "high", STATIC, { roleStats: { high: role }, offset: { high: 0 } });
  assert.equal(p.secondary, "Domination");
  assert.deepEqual(p.secondaryRunes, ["Taste of Blood", "Sixth Sense"]);
});
test("whole page: rows the matchup cannot decide take the champion's data, so the page completes", () => {
  // Grasp clearly wins in this matchup, but its tree's rows have too few games here.
  const page = { ...LT_PAGE, "Grasp of the Undying": P(0.60, 900), "Shield Bash": P(0.6, 100), "Bone Plating": { ...LT_PAGE["Bone Plating"], primary: { wr: 0.6, n: 90 } }, "Revitalize": { ...LT_PAGE.Revitalize, primary: { wr: 0.6, n: 80 } } };
  const role = { ...LT_ROLE, "Grasp of the Undying": P(0.52, 40000), "Demolish": P(0.52, 30000), "Shield Bash": P(0.51, 8000),
    "Second Wind": { ...LT_ROLE["Second Wind"], primary: { wr: 0.52, n: 25000 } }, "Bone Plating": { ...LT_ROLE["Bone Plating"], primary: { wr: 0.52, n: 15000 } },
    "Revitalize": { ...LT_ROLE.Revitalize, primary: { wr: 0.52, n: 35000 } }, "Triumph": { ...LT_ROLE.Triumph, secondary: { wr: 0.52, n: 30000 } }, "Legend: Haste": { ...LT_ROLE["Legend: Haste"], secondary: { wr: 0.52, n: 28000 } } };
  const p = runePage({ high: page }, TREES, "high", STATIC, { roleStats: { high: role }, offset: { high: 0 } });
  assert.ok(p, "a page");
  assert.equal(p.keystone, "Grasp of the Undying");
  assert.deepEqual(p.primaryRunes, ["Demolish", "Second Wind", "Revitalize"], "the champion's most played Resolve runes");
});
