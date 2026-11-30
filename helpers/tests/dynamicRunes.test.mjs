import { test } from "node:test";
import assert from "node:assert/strict";
import { dynamicRunesFor } from "../../src/data/matchupData.js";
import { DDRAGON_VERSION } from "../../src/data/lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const STATIC = { keystone: "Lethal Tempo", primary: "Precision", primaryRunes: ["Triumph", "Legend: Haste", "Last Stand"], secondary: "Resolve", secondaryRunes: ["Demolish", "Revitalize"], shards: ["Attack Speed", "Adaptive Force", "Health (scaling)"], reason: "static" };
const GRASP = { keystone: "Grasp of the Undying", primary: "Resolve", primaryRunes: ["Shield Bash", "Bone Plating", "Revitalize"], secondary: "Precision", secondaryRunes: ["Triumph", "Legend: Haste"], shards: STATIC.shards, bracket: "low" };
const DATA = { patch: PATCH, pairs: { "Volibear|Top|Fiora": { runes: { low: GRASP, mid: null, high: null }, items: { low: [], mid: [], high: [] }, scaling: { low: null, mid: null, high: null } } } };
const base = { dd: "Volibear", role: "Top", foeDd: "Fiora", bracket: "low", data: DATA, staticPage: STATIC, override: null, isAlt: false };

test("override beats dynamic", () => {
  const r = dynamicRunesFor({ ...base, override: { keystone: "Conqueror" } });
  assert.equal(r.source, "override");
  assert.equal(r.page.keystone, "Conqueror");
  assert.equal(r.page.primary, "Precision"); // merged over the static page
});
test("dynamic used when the opponent is known", () => {
  const r = dynamicRunesFor(base);
  assert.equal(r.source, "matchup");
  assert.equal(r.page.keystone, "Grasp of the Undying");
  // The class page's reason explains its own keystone, so it is dropped when the keystone changes.
  assert.equal(r.page.reason, undefined);
});
test("the reason text stays when the matchup page keeps the keystone", () => {
  const lt = { ...STATIC, primaryRunes: ["Triumph", "Legend: Alacrity", "Last Stand"], reason: undefined };
  const data = { ...DATA, pairs: { "Volibear|Top|Fiora": { ...DATA.pairs["Volibear|Top|Fiora"], runes: { low: lt, mid: null, high: null } } } };
  const r = dynamicRunesFor({ ...base, data });
  assert.equal(r.page.reason, "static");
  assert.equal(r.page.primaryRunes[1], "Legend: Alacrity");
});
test("no opponent keeps the static runes", () => {
  const r = dynamicRunesFor({ ...base, foeDd: null });
  assert.deepEqual([r.source, r.page], ["static", STATIC]);
});
test("a bracket without a page keeps the static runes", () => {
  assert.equal(dynamicRunesFor({ ...base, bracket: "high" }).page, STATIC);
});
test("an alternate keeps its page", () => {
  const r = dynamicRunesFor({ ...base, isAlt: true });
  assert.deepEqual([r.source, r.page], ["static", STATIC]);
});
test("no data keeps the static runes", () => {
  assert.equal(dynamicRunesFor({ ...base, data: null }).page, STATIC);
});

test("rune reset key: the Vs lane & team build changes key with the opponent and bracket", async () => {
  const { runeResetKey } = await import("../../src/data/matchupData.js");
  const a = runeResetKey({ laneTeam: true, source: "static", foeDd: "Fiora", bracket: "high", hasData: true });
  const b = runeResetKey({ laneTeam: true, source: "static", foeDd: "Camille", bracket: "high", hasData: true });
  const c = runeResetKey({ laneTeam: true, source: "static", foeDd: "Fiora", bracket: "low", hasData: true });
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.notEqual(runeResetKey({ laneTeam: false, source: "matchup", foeDd: "Fiora", bracket: "high", hasData: true }),
    runeResetKey({ laneTeam: false, source: "matchup", foeDd: "Camille", bracket: "high", hasData: true }));
  assert.equal(runeResetKey({ laneTeam: false, source: "static", foeDd: "Fiora", bracket: "high", hasData: true }), "");
});
