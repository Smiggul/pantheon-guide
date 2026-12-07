import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMatchupRates, ratesFor, rateVs, bestInto, hardestInto, bansFrom, banList } from "../../src/data/matchupRates.js";
import { DDRAGON_VERSION } from "../../src/data/lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const LOW = [["Yorick", 40, 4000], ["Malphite", 42, 6500], ["Garen", 45, 7500], ["Teemo", 46, 10000], ["Akali", 51, 3800], ["Vayne", 56, 1800]];
const HIGH = [["Gragas", 47, 500], ["Vayne", 55, 600]];
const FILE = { patch: PATCH, rates: { "Pantheon|Top": { low: LOW, high: HIGH } } };
const fake = (body, ok = true) => async () => ({ ok, json: async () => body });

test("loads this patch's file only; anything else is null", async () => {
  assert.equal((await loadMatchupRates(fake(FILE))).patch, PATCH);
  assert.equal(await loadMatchupRates(fake({ ...FILE, patch: "15.1" })), null);
  assert.equal(await loadMatchupRates(fake({ patch: PATCH })), null);
  assert.equal(await loadMatchupRates(fake(FILE, false)), null);
  assert.equal(await loadMatchupRates(async () => { throw new Error("offline"); }), null);
});
test("the player's bracket, else Emerald+, else nothing", () => {
  assert.equal(ratesFor(FILE, "Pantheon", "Top", "low").length, 6);
  assert.equal(ratesFor(FILE, "Pantheon", "Top", "mid")[0].dd, "Gragas");
  assert.deepEqual(ratesFor(FILE, "Pantheon", "Bot", "low"), []);
  assert.deepEqual(ratesFor(null, "Pantheon", "Top", "low"), []);
});
test("one matchup's rate", () => {
  const rows = ratesFor(FILE, "Pantheon", "Top", "low");
  assert.deepEqual(rateVs(rows, "Vayne"), { dd: "Vayne", wr: 56, games: 1800 });
  assert.equal(rateVs(rows, "Ahri"), null);
  assert.equal(rateVs(rows, null), null);
});
test("best and hardest never share a champion", () => {
  const rows = ratesFor(FILE, "Pantheon", "Top", "low");
  assert.deepEqual(hardestInto(rows, 2).map((r) => r.dd), ["Yorick", "Malphite"]);
  assert.deepEqual(bestInto(rows, 2).map((r) => r.dd), ["Vayne", "Akali"]);
  const few = rows.slice(0, 3);
  const both = [...hardestInto(few, 6), ...bestInto(few, 6)].map((r) => r.dd);
  assert.equal(new Set(both).size, both.length);
});
test("bans weigh how badly you lose by how often you meet them", () => {
  const rows = ratesFor(FILE, "Pantheon", "Top", "low");
  assert.deepEqual(bansFrom(rows, 2).map((r) => r.dd), ["Malphite", "Yorick"]);
  assert.ok(!bansFrom(rows, 6).some((r) => r.dd === "Vayne"), "never ban a lane you win");
  assert.deepEqual(bansFrom([], 3), []);
});

test("banList: data bans first, the authored ones fill up to three without repeats", () => {
  const name = (dd) => ({ Yorick: "Yorick", DrMundo: "Dr. Mundo" })[dd];
  const rows = [{ dd: "Yorick", wr: 42, games: 1000 }, { dd: "Garen", wr: 53, games: 1000 }];
  assert.deepEqual(banList(rows, name, ["Malphite", "Yorick", "Jax", "Teemo"]), ["Yorick", "Malphite", "Jax"]);
  assert.deepEqual(banList([], name, ["Malphite", "Gangplank", "Jax"]), ["Malphite", "Gangplank", "Jax"]);
  assert.deepEqual(banList([], name, undefined), []);
});
