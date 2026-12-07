// Which lane opponents get a matchup page: the most played opponents that together make up
// 80% of the role's games, each with at least 300 games against it.
export const COVER = 0.8;
export const MIN_PAIR = 300;

/** enemy: [[championKey, games], ...] from a role page -> opponent Data Dragon keys. */
export function selectPairs(enemy, ddByKey, selfDd) {
  if (!Array.isArray(enemy)) return [];
  const list = enemy.filter(([cid]) => ddByKey[cid] && ddByKey[cid] !== selfDd).sort((a, b) => b[1] - a[1]);
  const total = list.reduce((s, [, n]) => s + n, 0);
  const out = [];
  let run = 0;
  for (const [cid, n] of list) {
    if (run >= COVER * total) break;
    run += n;
    if (n < MIN_PAIR) break; // sorted by games: nothing further down qualifies either
    out.push(ddByKey[cid]);
  }
  return out;
}

export const MIN_ALL_TIERS = 1500;

/**
 * Opponents for the full matchup build: everyone met in the same lane MIN_ALL_TIERS+ times
 * over all tiers, plus any the Emerald+ rule above picks. pagesByTier: tier -> role page
 * extract ({enemy: [[championKey, games], ...]}) or null. Most played first.
 */
export function sameLanePairs(pagesByTier, ddByKey, selfDd, { minGames = MIN_ALL_TIERS } = {}) {
  const games = {};
  for (const p of Object.values(pagesByTier || {})) {
    for (const [cid, n] of p?.enemy || []) {
      const dd = ddByKey[cid];
      if (dd && dd !== selfDd) games[dd] = (games[dd] || 0) + n;
    }
  }
  const keep = new Set(selectPairs(pagesByTier?.emerald_plus?.enemy, ddByKey, selfDd));
  return Object.entries(games).filter(([dd, n]) => n >= minGames || keep.has(dd)).sort((a, b) => b[1] - a[1]).map(([dd]) => dd);
}
