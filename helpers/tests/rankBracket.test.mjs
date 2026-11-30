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
