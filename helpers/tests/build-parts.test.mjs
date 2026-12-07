import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseRow, itemPath, shardSet, skillPlan, startOk, spellsOk } from "../matchup/build-parts.mjs";
import { itemsClash } from "../../src/data/itemGroups.js";

const page = (o) => ({ header: { n: 1000 }, ...o });
const only = (o) => ({ emerald_plus: page(o) });
const NAMES = { 1: "Eclipse", 2: "Voltaic Cyclosword", 3: "Black Cleaver", 4: "Lord Dominik's Regards", 5: "Death's Dance",
  6: "Liandry's Torment", 7: "Bloodsong", 3047: "Plated Steelcaps" };

test("a common choice holds unless another is expected to win 1+ point more", () => {
  const role = only({ boots: [[10, 50, 60, 20000], [11, 50, 30, 10000]] });
  const keep = only({ boots: [[10, 48, 60, 600], [11, 49, 30, 300]] });
  const move = only({ boots: [[10, 46, 60, 600], [11, 54, 30, 300]] });
  assert.equal(chooseRow(keep, role, "boots", "high", {}).id, 10);
  assert.equal(chooseRow(move, role, "boots", "high", {}).id, 11);
});
test("too few games in the matchup: the champion's own most common choice", () => {
  const r = chooseRow(only({ boots: [[11, 90, 100, 20]] }), only({ boots: [[10, 50, 60, 20000], [11, 50, 30, 10000]] }), "boots", "high", {});
  assert.equal(r.id, 10);
  assert.equal(r.own, true);
  assert.equal(chooseRow({}, {}, "boots", "high", {}), null);
});
test("items that may not be chosen are left out before deciding", () => {
  const role = only({ boots: [[9999, 50, 60, 20000], [10, 50, 30, 10000]] });
  assert.equal(chooseRow(role, role, "boots", "high", { keep: (id) => id !== 9999 }).id, 10);
});

test("the item path never repeats, never clashes and skips boots and quest items", () => {
  const rows = (...ids) => ids.map((id, i) => [id, 50, 30, 1000 - i * 100, 12]);
  const p = only({ item1: rows(7, 1, 2), item2: rows(1, 3), item3: rows(3047, 3, 4), item4: rows(4, 5), item5: rows(5, 2) });
  const { path } = itemPath(p, p, "high", { names: NAMES, skip: (n) => n === "Bloodsong" || n === "Plated Steelcaps" });
  // 1 Eclipse; slot 2 has Eclipse taken -> Cleaver; slot 3 has Cleaver taken and LDR clashes -> none;
  // slot 4 LDR clashes -> Death's Dance; slot 5 Death's Dance taken -> Cyclosword.
  assert.deepEqual(path.map((id) => NAMES[id]), ["Eclipse", "Black Cleaver", "Death's Dance", "Voltaic Cyclosword"]);
});
test("an item players never combine with the path so far is left out", () => {
  const rows = (...ids) => ids.map((id, i) => [id, 50, 30, 1000 - i * 100, 12]);
  // Two builds on one champion: 6 goes with 5, never with 1 or 2.
  const sets = { "1_2": [5000, 2500], "1_2_5": [5000, 2500], "6_5": [4000, 2000], "6_5_3047": [4000, 2000] };
  const p = only({ item1: rows(1, 6), item2: rows(6, 2), item3: rows(6, 5), item4: [], item5: [], sets });
  assert.deepEqual(itemPath(p, p, "high", { names: NAMES, skip: () => false }).path, [1, 2, 5]);
});
test("an item can be kept for the late slots only", () => {
  const rows = (...ids) => ids.map((id, i) => [id, 50, 30, 1000 - i * 100, 12]);
  const p = only({ item1: rows(1), item2: rows(2), item3: rows(5, 7), item4: rows(5), item5: [] });
  const late = NAMES[5];
  assert.deepEqual(itemPath(p, p, "high", { names: NAMES, skip: (n, bought) => n === late && bought < 3 }).path, [1, 2, 7, 5]);
});
test("items the matchup decided are told apart from the champion's own", () => {
  const rows = (id, n) => [[id, 50, 90, n, 12]];
  const r = itemPath(only({ item1: rows(1, 900), item2: rows(2, 20) }), only({ item1: rows(1, 9000), item2: rows(3, 9000) }), "high", { names: NAMES, skip: () => false });
  assert.deepEqual(r.path, [1, 3]);
  assert.equal(r.decided, 1);
});

test("clashing items", () => {
  assert.equal(itemsClash("Manamune", "Archangel's Staff"), true, "one Tear item");
  assert.equal(itemsClash("Black Cleaver", "Lord Dominik's Regards"), true);
  assert.equal(itemsClash("Black Cleaver", "Black Cleaver"), false);
  assert.equal(itemsClash("Black Cleaver", "Death's Dance"), false);
});

const seqPages = (order, seqs) => only({ skillOrder: order, skill15: seqs });
test("the sequence is the most common one for the chosen max order, over 18 levels", () => {
  const p = seqPages([["QWE", 50, 90, 900], ["QEW", 48, 10, 100]],
    [[123114131343322, 70, 60, 800], [123114121242233, 52, 30, 400], [213114121242233, 60, 10, 100]]);
  const s = skillPlan(p, p, "high");
  assert.equal(s.order, "QWE");
  // The most common row maxes E second, so it does not belong to QWE.
  assert.equal(s.seq, "QWEQQRQWQWRWWEE" + "REE");
});
test("no sequence when none fits the order", () => {
  const p = seqPages([["WQE", 50, 90, 900]], [[123114121242233, 52, 30, 400]]);
  assert.deepEqual(skillPlan(p, p, "high"), { order: "WQE", seq: null });
  assert.equal(skillPlan({}, {}, "high"), null);
});
test("no ultimate to rank: Jayce levels three abilities six times", () => {
  const p = seqPages([["QWE", 50, 90, 900]], [[123112121212233, 48, 60, 800]]);
  const { seq } = skillPlan(p, p, "high");
  assert.equal(seq.length, 18);
  assert.ok(!seq.includes("R"));
  for (const k of "QWE") assert.equal([...seq].filter((x) => x === k).length, 6, k);
});
test("Udyr: four stances, the missing one last, no ultimate at 16", () => {
  const p = seqPages([["QEW", 50, 90, 900]], [[142311131313332, 58, 60, 800]]);
  const s = skillPlan(p, p, "high", { noUlt: true });
  assert.equal(s.order, "QEWR");
  assert.equal(s.seq, "QRWEQQQEQEQEEEW" + "WWW");
});

test("stat mods: the most used legal set, else null", () => {
  const A = [5008, 5008, 5001], B = [5005, 5008, 5001];
  assert.deepEqual(shardSet({ emerald_plus: page({ mods: [[A, 48, 400], [A, 48, 400]] }) }, "high"), ["Adaptive Force", "Adaptive Force", "Health (scaling)"]);
  assert.deepEqual(shardSet({ iron: page({ mods: [[A, 48, 100]] }), silver: page({ mods: [[B, 48, 160]] }) }, "low"), ["Attack Speed", "Adaptive Force", "Health (scaling)"]);
  assert.equal(shardSet({ emerald_plus: page({ mods: [[A, 48, 90]] }) }, "high"), null, "too few games");
  assert.equal(shardSet({ emerald_plus: page({ mods: [[[5001, 5001, 5001], 48, 900]] }) }, "high"), null, "Health is not in the first row");
});

test("starts: affordable, with something to drink or a ward, and the role's own item", () => {
  const cost = { 1055: 450, 1054: 450, 2003: 50, 1036: 350, 2031: 150, 3865: 400, 1101: 450, 2055: 75 };
  assert.equal(startOk("1055_2003", "Top", cost), true);
  assert.equal(startOk("1036_2031", "Top", cost), true);
  assert.equal(startOk("1055", "Top", cost), false, "50 gold left unspent");
  assert.equal(startOk("1055_1054", "Top", cost), false, "900 gold");
  assert.equal(startOk("1055_2003", "Support", cost), false, "no World Atlas");
  assert.equal(startOk("3865_2055", "Support", cost), true);
  assert.equal(startOk("1101_2003", "Jungle", cost), true);
  assert.equal(startOk("1055_2003", "Jungle", cost), false, "no pet");
});
test("spells: two known ones, Smite for junglers and only for them", () => {
  assert.equal(spellsOk("4_14", "Top"), true);
  assert.equal(spellsOk("4_11", "Jungle"), true);
  assert.equal(spellsOk("4_14", "Jungle"), false);
  assert.equal(spellsOk("4_11", "Top"), false);
  assert.equal(spellsOk("4_99", "Top"), false);
});
