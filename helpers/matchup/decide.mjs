// Matchup decisions: the owner's rule, rank-bracket fallback, legal rune pages and the
// scaling verdict. Pure functions, shared by the generator (helpers/gen-matchup-data.mjs)
// and its tests. Research behind the thresholds: .scratch/matchup-research/report.md.
//
// The rule (memory: frge-winrate-over-pickrate): take the most common option; switch to a
// less common one only if its win rate beats the most common by more than z standard
// errors (two-proportion test) and it has at least minGames games.

const BRACKETS = ["low", "mid", "high"];
const se = (p, n) => Math.sqrt(Math.max(p * (1 - p), 1e-9) / Math.max(n, 1));
const beats = (a, b, z) => a.wr - b.wr > z * Math.hypot(se(a.wr, a.n), se(b.wr, b.n));

/** options: [{id, wr (0-1), n}] -> {choice, common, switched} | null (most common < minGames). */
export function decide(options, { minGames = 150, z = 2 } = {}) {
  const opts = (options || []).filter((o) => o && o.n > 0).sort((a, b) => b.n - a.n);
  const common = opts[0];
  if (!common || common.n < minGames) return null;
  const better = opts
    .filter((o) => o !== common && o.n >= minGames && beats(o, common, z))
    .sort((a, b) => b.wr - a.wr)[0];
  return { choice: better || common, common, switched: !!better };
}

/**
 * The rune rule (owner, 2026-12-01): the highest expected win rate, switching from the most
 * common option only when the expected gain is minGain (1 point) or more. Each option's
 * matchup win rate is shrunk toward its win rate on this champion (role data) plus the
 * matchup's offset from the champion's overall win rate, with a prior of k games.
 * An option needs minN matchup games, minRoleN role games, and minShare of the games on the
 * champion or in the matchup (no off-meta picks on a lucky sample).
 * options: [{id, wr, n, roleWr, roleN}] -> {choice, common, switched, gain} | null.
 */
export function expectedDecide(options, { minGames = 150, k = 300, minGain = 0.01, minShare = 0.05, minN = 30, minRoleN = 300, offset = 0 } = {}) {
  const opts = (options || []).filter((o) => o && o.n > 0).sort((a, b) => b.n - a.n);
  const common = opts[0];
  if (!common || common.n < minGames) return null;
  const tot = opts.reduce((s, o) => s + o.n, 0);
  const roleTot = opts.reduce((s, o) => s + (o.roleN || 0), 0);
  const post = (o) => (o.n * o.wr + k * (o.roleN ? o.roleWr + offset : o.wr)) / (o.n + k);
  const eligible = (o) => o.n >= minN && (o.roleN || 0) >= minRoleN
    && (o.n / tot >= minShare || (roleTot > 0 && o.roleN / roleTot >= minShare));
  const best = opts.filter((o) => o !== common && eligible(o)).sort((a, b) => post(b) - post(a))[0];
  const gain = best ? post(best) - post(common) : 0;
  return gain >= minGain - 1e-12
    ? { choice: best, common, switched: true, gain }
    : { choice: common, common, switched: false, gain: 0 };
}

/** Decide in the start bracket, else the next one up (low -> mid -> high); never downward. */
export function acrossBrackets(byBracket, start, opts = {}, decider = decide) {
  const from = Math.max(0, BRACKETS.indexOf(start));
  for (const bracket of BRACKETS.slice(from)) {
    const r = decider(byBracket?.[bracket], { ...opts, offset: opts.offset?.[bracket] ?? 0 });
    if (r) return { ...r, bracket };
  }
  return null;
}

// statsByBracket[bracket][runeName] = { primary?: {wr, n}, secondary?: {wr, n} }
// (lolalytics' runes.stats: index 0 = taken in the primary tree, index 1 = as secondary).
const optionsFor = (stats, names, use, roleStats) =>
  names.map((id) => {
    const o = { id, ...(stats?.[id]?.[use] || { wr: 0, n: 0 }) };
    const r = roleStats?.[id]?.[use];
    return roleStats ? { ...o, roleWr: r?.wr || 0, roleN: r?.n || 0 } : o;
  });
const perBracket = (statsByBracket, names, use, roleByBracket) =>
  Object.fromEntries(BRACKETS.map((b) => [b, optionsFor(statsByBracket?.[b], names, use, roleByBracket && (roleByBracket[b] || {}))]));
const gamesIn = (stats, names, use) => optionsFor(stats, names, use).reduce((s, o) => s + o.n, 0);
// A secondary tree as one option: its runes' secondary games pooled (halved: two runes a game).
const pooled = (stats, names) => {
  let wins = 0, n = 0;
  for (const o of optionsFor(stats, names, "secondary")) { wins += o.wr * o.n; n += o.n; }
  return { wr: n ? wins / n : 0, n: n / 2 };
};
const treeOptions = (stats, roleStats, trees, names) => names.map((t) => {
  const m = pooled(stats, trees[t].rows.flat());
  const r = roleStats ? pooled(roleStats, trees[t].rows.flat()) : null;
  return r ? { id: t, ...m, roleWr: r.wr, roleN: r.n } : { id: t, ...m };
});

/**
 * A legal rune page chosen from matchup data, or null when it cannot be completed legally
 * (the caller keeps staticPage). Shards stay the static page's: lolalytics pools shard
 * stats across rows (Adaptive Force and Health scaling sit in two rows each), so a row's
 * shard cannot be read from the data.
 */
export function runePage(statsByBracket, trees, start, staticPage, opts = {}) {
  const treeNames = Object.keys(trees);
  const allKeystones = treeNames.flatMap((t) => trees[t].keystones);
  // With role data (opts.roleStats, opts.offset per bracket) every choice is the expected
  // win-rate rule; without it, the 2-SE rule (decide).
  const role = opts.roleStats || null;
  const decider = role ? expectedDecide : decide;
  const pick = (names, use) => acrossBrackets(perBracket(statsByBracket, names, use, role), start, opts, decider);
  // A row the matchup cannot decide takes the champion's own data (a switched keystone's
  // tree is often thin in the matchup).
  const pickRow = (names, use) => pick(names, use)
    || (role ? acrossBrackets(perBracket(role, names, use), start, opts, decide) : null);
  const ks = pick(allKeystones, "primary");
  if (!ks) return null;
  const keystone = ks.choice.id;
  const primary = treeNames.find((t) => trees[t].keystones.includes(keystone));

  const primaryRunes = [];
  for (const [i, row] of trees[primary].rows.entries()) {
    const r = pickRow(row, "primary");
    const fallback = staticPage?.primary === primary ? staticPage.primaryRunes?.[i] : null;
    const rune = r?.choice.id || fallback;
    if (!rune || !row.includes(rune)) return null;
    primaryRunes.push(rune);
  }

  // Secondary tree: the most secondary games summed, in the first bracket (from start up)
  // where the leader reaches minGames; else the static secondary if it is a different tree.
  const minGames = opts.minGames ?? 150;
  let secondary = null, secBracketStats = null;
  if (role) {
    const others = treeNames.filter((t) => t !== primary);
    const byB = Object.fromEntries(BRACKETS.map((b) => [b, treeOptions(statsByBracket?.[b], role[b] || {}, trees, others)]));
    const r = acrossBrackets(byB, start, { ...opts, minGames: minGames / 2 }, expectedDecide);
    if (r) { secondary = r.choice.id; secBracketStats = statsByBracket[r.bracket]; }
    if (!r) { // no matchup games for any other tree: the champion's most played one
      const roleByB = Object.fromEntries(BRACKETS.map((b) => [b, treeOptions(role[b] || {}, null, trees, others)]));
      const q = acrossBrackets(roleByB, start, { ...opts, minGames: minGames / 2 }, decide);
      if (q) { secondary = q.choice.id; secBracketStats = role[q.bracket]; }
    }
    // Rows are chosen from the champion's data when the matchup has too few games in the tree.
    if (secondary && gamesIn(secBracketStats, trees[secondary].rows.flat(), "secondary") < minGames) {
      secBracketStats = BRACKETS.slice(Math.max(0, BRACKETS.indexOf(start))).map((b) => role[b]).find(Boolean) || secBracketStats;
    }
  }
  for (const b of role ? [] : BRACKETS.slice(Math.max(0, BRACKETS.indexOf(start)))) {
    const ranked = treeNames.filter((t) => t !== primary)
      .map((t) => ({ t, n: gamesIn(statsByBracket?.[b], trees[t].rows.flat(), "secondary") }))
      .sort((a, b2) => b2.n - a.n);
    if (ranked[0] && ranked[0].n >= minGames) { secondary = ranked[0].t; secBracketStats = statsByBracket[b]; break; }
  }
  if (!secondary && staticPage?.secondary && staticPage.secondary !== primary && trees[staticPage.secondary]) secondary = staticPage.secondary;
  if (!secondary) return null;

  // Its two rows with the most secondary games (in the bracket that chose the tree), in row order.
  const rows = trees[secondary].rows;
  const rowIdx = secBracketStats
    ? rows.map((row, i) => ({ i, n: gamesIn(secBracketStats, row, "secondary") })).sort((a, b) => b.n - a.n).slice(0, 2).map((x) => x.i)
    : (staticPage.secondaryRunes || []).map((r) => rows.findIndex((row) => row.includes(r)));
  rowIdx.sort((a, b) => a - b);
  if (rowIdx.length !== 2 || rowIdx.some((i) => i < 0) || rowIdx[0] === rowIdx[1]) return null;
  const secondaryRunes = [];
  for (const i of rowIdx) {
    const r = pickRow(rows[i], "secondary");
    const fallback = staticPage?.secondary === secondary ? (staticPage.secondaryRunes || []).find((x) => rows[i].includes(x)) : null;
    const rune = r?.choice.id || fallback;
    if (!rune) return null;
    secondaryRunes.push(rune);
  }
  return { keystone, primary, primaryRunes, secondary, secondaryRunes, shards: staticPage?.shards, bracket: ks.bracket };
}

// lolalytics game-length buckets: 1 <15, 2 15-20, 3 20-25, 4 25-30, 5 30-35, 6 35-40, 7 40+.
const BUCKET_START = { 1: 0, 2: 15, 3: 20, 4: 25, 5: 30, 6: 35, 7: 40 };
const MIN_END_GAMES = 100; // games needed in the early and the late window
const MIN_BUCKET_GAMES = 30; // a bucket below this cannot mark the turning minute

function windowOf(t, ks) {
  const n = ks.reduce((s, k) => s + (t?.time?.[k] || 0), 0);
  const w = ks.reduce((s, k) => s + (t?.timeWin?.[k] || 0), 0);
  return { n, wr: n ? w / n : 0 };
}

/**
 * Does the champion outscale or fade in this matchup, relative to its own curve?
 * (pair late - early) - (base late - early) against the combined standard error;
 * early = under 25 min, late = over 35 min.
 */
export function scalingVerdict(pairTime, baseTime, { z = 2 } = {}) {
  if (!pairTime?.time || !baseTime?.time) return null;
  const pe = windowOf(pairTime, [1, 2, 3]), pl = windowOf(pairTime, [6, 7]);
  const be = windowOf(baseTime, [1, 2, 3]), bl = windowOf(baseTime, [6, 7]);
  if ([pe, pl, be, bl].some((x) => x.n < MIN_END_GAMES)) return null;
  const diff = (pl.wr - pe.wr) - (bl.wr - be.wr);
  const err = Math.hypot(se(pe.wr, pe.n), se(pl.wr, pl.n), se(be.wr, be.n), se(bl.wr, bl.n));
  const verdict = diff > z * err ? "outscale" : diff < -z * err ? "fade" : "even";
  if (verdict === "even") return { verdict, turnMinute: null };
  // The turning minute: from 25 min on, the first bucket where the pair's win rate
  // crosses to the other side of the champion's own win rate in that bucket.
  const earlySide = Math.sign(pe.wr - be.wr);
  let turnMinute = null;
  for (const k of [4, 5, 6, 7]) {
    const p = windowOf(pairTime, [k]), b = windowOf(baseTime, [k]);
    if (p.n < MIN_BUCKET_GAMES || !b.n) continue;
    if (Math.sign(p.wr - b.wr) !== earlySide) { turnMinute = BUCKET_START[k]; break; }
  }
  return { verdict, turnMinute };
}
