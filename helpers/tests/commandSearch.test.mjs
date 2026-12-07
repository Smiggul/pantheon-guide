import { test } from "node:test";
import assert from "node:assert/strict";
import { commandEntries, searchCommands, versusRows } from "../../src/data/commandSearch.js";

const c = (id, display, ...lanes) => ({ id, display, dd: display, lanes });
const PANTH = c("pantheon", "Pantheon", "Top", "Mid", "Support"), TRYND = c("tryndamere", "Tryndamere", "Top", "Jungle");
const DARIUS = c("darius", "Darius", "Top"), AHRI = c("ahri", "Ahri", "Mid");
const E = commandEntries([PANTH, TRYND, DARIUS, AHRI], [{ id: "tiers", label: "Tier list", words: "meta" }]);
const me = { champ: PANTH, lane: "Top" };
const names = (r) => r.map((e) => e.label);

test("plain searches are unchanged", () => {
  assert.equal(searchCommands(E, "trynda", { me })[0].champ.id, "tryndamere");
  assert.equal(searchCommands(E, "tier", { me })[0].kind, "page");
});
test("'vs trynda' is against the champion on screen", () => {
  const [r, ...rest] = searchCommands(E, "vs trynda", { me });
  assert.equal(r.kind, "versus");
  assert.deepEqual([r.champ.id, r.lane, r.foe.id, r.label], ["pantheon", "Top", "tryndamere", "Pantheon vs Tryndamere"]);
  assert.equal(rest.length, 0, "one row per opponent, not per lane");
});
test("'darius vs trynda' and a lane word name your side", () => {
  const r = searchCommands(E, "darius vs trynda", { me })[0];
  assert.deepEqual([r.champ.id, r.lane, r.foe.id], ["darius", "Top", "tryndamere"]);
  const m = searchCommands(E, "panth mid vs ahri", { me })[0];
  assert.deepEqual([m.champ.id, m.lane, m.foe.id], ["pantheon", "Mid", "ahri"]);
});
test("'vs' alone lists your lane's opponents, never yourself", () => {
  assert.deepEqual(names(searchCommands(E, "vs", { me })), ["Pantheon vs Tryndamere", "Pantheon vs Darius"]);
  assert.deepEqual(searchCommands(E, "vs panth", { me }), []);
  assert.deepEqual(searchCommands(E, "zzz vs trynda", { me }), []);
});
test("without a champion to play as (champ select) there is no versus", () => {
  assert.ok(searchCommands(E, "vs trynda", {}).every((e) => e.kind !== "versus"));
});
test("one versus button per opponent, on your lane when they play it", () => {
  const rows = searchCommands(E, "a", { me });
  const ids = versusRows(rows, me);
  assert.ok(ids.has("tryndamere|Top") && !ids.has("tryndamere|Jungle"));
  assert.ok(ids.has("ahri|Mid"), "an off-lane champion still gets one");
  assert.ok(![...ids].some((i) => i.startsWith("pantheon")));
  assert.equal(versusRows(rows, null).size, 0);
});
