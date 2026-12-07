import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMatchupData, matchupFor } from "../../src/data/matchupData.js";
import { DDRAGON_VERSION } from "../../src/data/lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const HIGH = { keystone: "Lethal Tempo" }, LOW = { keystone: "Grasp of the Undying" };
const same = (v) => ({ low: "mid", mid: "high", high: v });
const FILE = { patch: PATCH, window: "30", pages: [LOW, HIGH],
  items: { 2510: "Dusk and Dawn", 3047: "Plated Steelcaps", 3865: "World Atlas", 2003: "Health Potion", 3877: "Bloodsong" }, pairs: {
  "Volibear|Top|Fiora": { runes: { low: 0, mid: "high", high: 1 }, path: same([2510]), boots: same(3047), start: same("3865_2003_2003"),
    spells: { low: ["Flash", "Ghost"], mid: "high", high: ["Flash", "Ignite"] }, skill: same("QEW|QEWQQRQEQEREEWWRWW"), quest: same(3877), scaling: { low: "mid", mid: "high", high: { verdict: "fade", turnMinute: 35 } } },
} };
const fakeFetch = (body, ok = true) => async () => ({ ok, json: async () => (typeof body === "string" ? JSON.parse(body) : body) });

test("loads the champion's own file", async () => {
  const urls = [];
  const fetchOk = fakeFetch(FILE);
  assert.equal((await loadMatchupData("Volibear", (u) => { urls.push(u); return fetchOk(u); })).patch, PATCH);
  assert.deepEqual(urls, ["data/matchups/Volibear.json"]);
});
test("parts without data are null, and an order without a sequence has none", () => {
  const none = same(null);
  const data = { ...FILE, pairs: { "Volibear|Top|Fiora": { runes: none, path: same([]), boots: none, start: none, spells: none, skill: same("QEW|"), quest: none, scaling: none } } };
  const m = matchupFor(data, "Volibear", "Top", "Fiora", "low");
  assert.deepEqual([m.runes, m.path, m.boots, m.start, m.spells, m.skillSequence, m.quest, m.scaling], [null, [], null, null, null, null, null, null]);
  assert.deepEqual(m.skillOrder, ["Q", "E", "W"]);
});
test("bad file falls back", async () => {
  assert.equal(await loadMatchupData("Volibear", fakeFetch('{"patch":')), null, "truncated JSON");
  assert.equal(await loadMatchupData("Volibear", fakeFetch({ ...FILE, patch: "15.1" })), null, "wrong patch");
  assert.equal(await loadMatchupData("Volibear", fakeFetch({ patch: PATCH })), null, "no pairs");
  assert.equal(await loadMatchupData("Volibear", fakeFetch(FILE, false)), null, "HTTP error");
  assert.equal(await loadMatchupData("Volibear", async () => { throw new Error("offline"); }), null, "network error");
});
test("missing pair returns null", () => {
  assert.equal(matchupFor(FILE, "Volibear", "Top", "Teemo", "high"), null);
  assert.equal(matchupFor(null, "Volibear", "Top", "Fiora", "high"), null);
  assert.equal(matchupFor(FILE, "Volibear", "Top", "", "high"), null);
});
test("bracket selects its variant, resolving references upward", () => {
  assert.equal(matchupFor(FILE, "Volibear", "Top", "Fiora", "low").runes, LOW);
  assert.equal(matchupFor(FILE, "Volibear", "Top", "Fiora", "mid").runes, HIGH);
  const low = matchupFor(FILE, "Volibear", "Top", "Fiora", "low");
  assert.equal(low.scaling.verdict, "fade");
  assert.deepEqual(low.path, ["Dusk and Dawn"]);
  assert.equal(low.boots, "Plated Steelcaps");
  assert.deepEqual(low.start, ["World Atlas", ["Health Potion", 2]]);
  assert.deepEqual(low.spells, ["Flash", "Ghost"]);
  assert.deepEqual(low.skillOrder, ["Q", "E", "W"]);
  assert.equal(low.skillSequence.length, 18);
  assert.equal(low.quest, "Bloodsong");
  assert.equal(matchupFor(FILE, "Volibear", "Top", "Fiora", "bogus").runes, HIGH, "unknown bracket reads high");
});
