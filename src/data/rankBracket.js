// The player's rank -> the matchup data bracket (spec: 2026-11-30 dynamic matchup builds).
// low = Iron, Bronze, Silver; mid = Gold, Platinum; high = Emerald and above.
// Order: current Solo/Duo tier, then Flex, then last season's Solo/Duo end tier, else high.
// The rank is held in memory only, never stored.

const BRACKET_OF_TIER = {
  IRON: "low", BRONZE: "low", SILVER: "low",
  GOLD: "mid", PLATINUM: "mid",
  EMERALD: "high", DIAMOND: "high", MASTER: "high", GRANDMASTER: "high", CHALLENGER: "high",
};
const DEFAULT = { bracket: "high", source: "default" };

/** Only the three tier strings from the LCU's current-ranked-stats body (upper-cased, "" when absent). */
export function rankTiers(stats) {
  const q = stats?.queueMap || {};
  const up = (t) => (typeof t === "string" ? t.toUpperCase() : "");
  return { solo: up(q.RANKED_SOLO_5x5?.tier), flex: up(q.RANKED_FLEX_SR?.tier), lastSeason: up(q.RANKED_SOLO_5x5?.previousSeasonEndTier) };
}

/** {solo, flex, lastSeason} -> {bracket, source}. The first ranked tier decides; an unknown one means high. */
export function bracketForTiers(tiers) {
  if (!tiers) return DEFAULT;
  for (const source of ["solo", "flex", "lastSeason"]) {
    const t = tiers[source];
    if (!t || t === "NONE" || t === "UNRANKED") continue;
    return BRACKET_OF_TIER[t] ? { bracket: BRACKET_OF_TIER[t], source } : DEFAULT;
  }
  return DEFAULT;
}

export const bracketForRanked = (stats) => (stats ? bracketForTiers(rankTiers(stats)) : DEFAULT);

/** The League client is running (the champ-select poll found it), lobby or later. */
export const clientUp = (csState) => !!csState && csState.reason !== "no-client";

/**
 * The rank tiers via getRank (window.frge.getRank), retried while the client is still
 * logging in (the ranked endpoint answers null or fails for a while after boot).
 * -> tiers, or null after `tries` attempts or once isLive() turns false.
 */
export async function readRank(getRank, { tries = 6, waitMs = 10000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), isLive = () => true } = {}) {
  for (let i = 0; i < tries && isLive(); i++) {
    if (i) await sleep(waitMs);
    if (!isLive()) break;
    const tiers = await getRank().catch(() => null);
    if (tiers) return tiers;
  }
  return null;
}
