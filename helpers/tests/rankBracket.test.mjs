import { test } from "node:test";
import assert from "node:assert/strict";
import { bracketForRanked, rankTiers, bracketForTiers } from "../../src/data/rankBracket.js";

// The LCU's /lol-ranked/v1/current-ranked-stats body, trimmed to what is read.
const stats = (solo, flex, prev) => ({ queueMap: {
  RANKED_SOLO_5x5: { tier: solo, previousSeasonEndTier: prev },
  RANKED_FLEX_SR: { tier: flex },
} });

test("Iron Solo/Duo is low", () => {
  assert.deepEqual(bracketForRanked(stats("IRON", "", "")), { bracket: "low", source: "solo" });
});
test("Gold Flex is used when Solo/Duo is unranked, and is mid", () => {
  assert.deepEqual(bracketForRanked(stats("", "GOLD", "")), { bracket: "mid", source: "flex" });
  assert.deepEqual(bracketForRanked(stats("NONE", "PLATINUM", "")), { bracket: "mid", source: "flex" });
});
test("last season is used when both queues are unranked", () => {
  assert.deepEqual(bracketForRanked(stats("", "", "SILVER")), { bracket: "low", source: "lastSeason" });
});
test("Emerald and above are high", () => {
  for (const t of ["EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER"]) assert.equal(bracketForRanked(stats(t, "", "")).bracket, "high");
});
test("unknown tier is high", () => {
  assert.deepEqual(bracketForRanked(stats("WOOD", "", "")), { bracket: "high", source: "default" });
});
test("null is high", () => {
  assert.deepEqual(bracketForRanked(null), { bracket: "high", source: "default" });
  assert.deepEqual(bracketForTiers(null), { bracket: "high", source: "default" });
});
test("rankTiers keeps only the three tier strings", () => {
  assert.deepEqual(rankTiers({ ...stats("bronze", "GOLD", "IRON"), summonerId: 123, lp: 40 }), { solo: "BRONZE", flex: "GOLD", lastSeason: "IRON" });
});
test("the client counts as up once it is detected", async () => {
  const { clientUp } = await import("../../src/data/rankBracket.js");
  assert.equal(clientUp(null), false, "not polled yet");
  assert.equal(clientUp({ active: false, reason: "no-client" }), false);
  assert.equal(clientUp({ active: false, reason: "not-in-select" }), true, "client booted, in the lobby");
  assert.equal(clientUp({ active: true }), true);
});
test("rank read retries while the client is still logging in, then gives up", async () => {
  const { readRank } = await import("../../src/data/rankBracket.js");
  const tiers = { solo: "IRON", flex: "", lastSeason: "" };
  let calls = 0;
  const later = () => (++calls < 3 ? Promise.resolve(null) : Promise.resolve(tiers));
  assert.deepEqual(await readRank(later, { tries: 5, sleep: async () => {} }), tiers);
  assert.equal(calls, 3);
  calls = 0;
  const never = () => { calls++; return Promise.reject(new Error("lcu down")); };
  assert.equal(await readRank(never, { tries: 4, sleep: async () => {} }), null);
  assert.equal(calls, 4);
  calls = 0;
  let live = true;
  const stop = () => { calls++; live = false; return Promise.resolve(null); };
  assert.equal(await readRank(stop, { tries: 5, sleep: async () => {}, isLive: () => live }), null, "stops once unmounted");
  assert.equal(calls, 1);
});
