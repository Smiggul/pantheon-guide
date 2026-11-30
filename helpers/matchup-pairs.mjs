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
