import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMatchupData, matchupFor } from "../../src/data/matchupData.js";
import { DDRAGON_VERSION } from "../../src/data/lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const HIGH = { keystone: "Lethal Tempo" }, LOW = { keystone: "Grasp of the Undying" };
const FILE = { patch: PATCH, window: "30", pairs: {
  "Volibear|Top|Fiora": { runes: { low: LOW, mid: "high", high: HIGH }, items: { low: "mid", mid: "high", high: [[[2510, 0.53, 1925, 13]]] }, scaling: { low: "mid", mid: "high", high: { verdict: "fade", turnMinute: 35 } } },
} };
const fakeFetch = (body, ok = true) => async () => ({ ok, json: async () => (typeof body === "string" ? JSON.parse(body) : body) });

test("loads a good file", async () => {
  assert.equal((await loadMatchupData(fakeFetch(FILE))).patch, PATCH);
});
test("bad file falls back", async () => {
  assert.equal(await loadMatchupData(fakeFetch('{"patch":')), null, "truncated JSON");
  assert.equal(await loadMatchupData(fakeFetch({ ...FILE, patch: "15.1" })), null, "wrong patch");
  assert.equal(await loadMatchupData(fakeFetch({ patch: PATCH })), null, "no pairs");
  assert.equal(await loadMatchupData(fakeFetch(FILE, false)), null, "HTTP error");
  assert.equal(await loadMatchupData(async () => { throw new Error("offline"); }), null, "network error");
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
  assert.equal(low.items[0][0][0], 2510);
  assert.equal(matchupFor(FILE, "Volibear", "Top", "Fiora", "bogus").runes, HIGH, "unknown bracket reads high");
});
