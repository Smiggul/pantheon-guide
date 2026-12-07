// Lane matchup win rates for one champion-role and bracket, from lolalytics' lane
// matchup tables. Pure, so the rules are tested without any pages.
export const MIN_GAMES = 200;
export const MIN_SHARE = 0.003; // of the role's games: keeps 170-game oddities out of a big role

/**
 * tables: one lane table per tier, rows [champion key, win rate %, delta1, delta2, pick %, games].
 * Returns [[dd, win rate %, games], ...], hardest opponent first.
 */
export function combineRates(tables, ddByKey, selfDd) {
  const sum = new Map();
  let total = 0;
  for (const table of tables) for (const r of table || []) {
    if (!Array.isArray(r) || typeof r[1] !== "number" || typeof r[5] !== "number" || !(r[5] > 0)) continue;
    total += r[5];
    const dd = ddByKey[r[0]];
    if (!dd || dd === selfDd) continue;
    const s = sum.get(dd) || { games: 0, won: 0 };
    s.games += r[5];
    s.won += r[1] * r[5];
    sum.set(dd, s);
  }
  const need = Math.max(MIN_GAMES, MIN_SHARE * total);
  return [...sum].filter(([, s]) => s.games >= need)
    .map(([dd, s]) => [dd, Math.round((s.won / s.games) * 10) / 10, s.games])
    .sort((a, b) => a[1] - b[1] || b[2] - a[2]);
}
