// One lane pair's matchup data from lolalytics pages (per tier) -> the decisions the app
// ships: a rune page, up to 3 items per slot and the scaling verdict, per rank bracket.
// Pure: helpers/gen-matchup-data.mjs does the downloading and writing.
import { acrossBrackets, expectedDecide, runePage, scalingVerdict } from "./decide.mjs";
import { pageProblems } from "./rune-legality.mjs";

export const BRACKET_OF = { iron: "low", bronze: "low", silver: "low", gold: "mid", platinum: "mid", emerald_plus: "high" };
const BRACKETS = ["low", "mid", "high"];
const SLOTS = ["item1", "item2", "item3", "item4", "item5"];
const ITEMS_KEPT = 3;
const MIN_GAMES = 150;
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

/**
 * Sums per-tier page data into brackets. lolalytics shapes: runes.stats[id] =
 * [[pick%, wr%, games] as primary, [...] as secondary]; itemN rows = [id, wr%, pick%,
 * games, avgMinute]; sidebar.time = {time: {1..7: games}, timeWin: {1..7: wins}}.
 */
export function bracketStats(pagesByTier, runeNames) {
  const acc = { runes: {}, items: {}, time: {} };
  for (const [tier, page] of Object.entries(pagesByTier || {})) {
    const b = BRACKET_OF[tier];
    if (!b || !page) continue;
    const runes = (acc.runes[b] ||= {});
    for (const [id, uses] of Object.entries(page.runes?.stats || {})) {
      const name = runeNames[id];
      if (!name) continue; // stat shards and unknown ids
      ["primary", "secondary"].forEach((use, k) => {
        const u = uses?.[k];
        if (!u || !u[2]) return;
        const o = ((runes[name] ||= {})[use] ||= { wins: 0, n: 0 });
        o.wins += (u[1] / 100) * u[2];
        o.n += u[2];
      });
    }
    const slots = (acc.items[b] ||= SLOTS.map(() => ({})));
    SLOTS.forEach((slot, k) => {
      for (const [id, wr, , n, minute] of page[slot] || []) {
        if (!n) continue;
        const o = (slots[k][id] ||= { wins: 0, n: 0, mins: 0 });
        o.wins += (wr / 100) * n;
        o.n += n;
        o.mins += (minute || 0) * n;
      }
    });
    const t = (acc.time[b] ||= { time: {}, timeWin: {} });
    for (const [k, n] of Object.entries(page.sidebar?.time?.time || {})) t.time[k] = (t.time[k] || 0) + n;
    for (const [k, w] of Object.entries(page.sidebar?.time?.timeWin || {})) t.timeWin[k] = (t.timeWin[k] || 0) + w;
  }
  for (const runes of Object.values(acc.runes)) {
    for (const r of Object.values(runes)) for (const u of Object.values(r)) { u.wr = u.n ? u.wins / u.n : 0; delete u.wins; }
  }
  const items = {};
  for (const [b, slots] of Object.entries(acc.items)) {
    items[b] = slots.map((s) => Object.entries(s).map(([id, o]) => ({ id: Number(id), wr: o.wins / o.n, n: o.n, minute: o.mins / o.n })));
  }
  return { runes: acc.runes, items, time: acc.time };
}

/**
 * Per slot: the rule's choice first, then the next most common with 150+ games, as
 * [id, wr, games, minute]. The rule is the rune rule (owner, 2026-12-01): expected win
 * rate against the champion's own data for that item and slot, switching on a 1+ point gain.
 */
function itemsFor(items, roleItems, start, offset) {
  return SLOTS.map((_, k) => {
    const byB = Object.fromEntries(BRACKETS.map((b) => {
      const role = new Map((roleItems[b]?.[k] || []).map((o) => [o.id, o]));
      return [b, items[b]?.[k]?.map((o) => ({ ...o, roleWr: role.get(o.id)?.wr || 0, roleN: role.get(o.id)?.n || 0 }))];
    }));
    const r = acrossBrackets(byB, start, { minGames: MIN_GAMES, offset }, expectedDecide);
    if (!r) return [];
    const rest = items[r.bracket][k].filter((o) => o.id !== r.choice.id && o.n >= MIN_GAMES).sort((a, b) => b.n - a.n);
    return [r.choice, ...rest].slice(0, ITEMS_KEPT).map((o) => [o.id, round(o.wr, 3), o.n, round(o.minute, 1)]);
  });
}

// Win rate from sidebar.time ({time, timeWin} by game-length bucket); 0.5 without data.
function overallWr(t) {
  let n = 0, w = 0;
  for (const k of Object.keys(t?.time || {})) { n += t.time[k]; w += t.timeWin?.[k] || 0; }
  return n ? w / n : 0.5;
}

function scalingFor(vsTime, roleTime, start) {
  for (const b of BRACKETS.slice(BRACKETS.indexOf(start))) {
    const v = scalingVerdict(vsTime[b], roleTime[b]);
    if (v) return v;
  }
  return null;
}

/** {runes, items, scaling}, each keyed low / mid / high (the player's starting bracket). */
export function pairData({ vsByTier, roleByTier, staticPage, trees, runeNames }) {
  const vs = bracketStats(vsByTier, runeNames);
  const role = bracketStats(roleByTier, runeNames);
  const out = { runes: {}, items: {}, scaling: {} };
  // Rune and item rule (owner, 2026-12-01): expected win rate against the champion's own
  // data, switching on a 1+ point gain; the matchup's offset is its win rate minus the champion's.
  const offset = Object.fromEntries(BRACKETS.map((b) => [b, overallWr(vs.time[b]) - overallWr(role.time[b])]));
  const runeOpts = { minGames: MIN_GAMES, roleStats: role.runes, offset };
  for (const b of BRACKETS) {
    const page = runePage(vs.runes, trees, b, staticPage, runeOpts);
    out.runes[b] = page && pageProblems(page, trees, { strict: true }).length === 0 ? page : null;
    out.items[b] = itemsFor(vs.items, role.items, b, offset);
    out.scaling[b] = scalingFor(vs.time, role.time, b);
  }
  return out;
}

/**
 * Shrinks the shipped file: a bracket whose value equals the next bracket up's (usually a
 * fallback) is stored as that bracket's name ("mid" / "high"). src/data/matchupData.js
 * resolves the references. A rune page's `bracket` (where its keystone was decided) is
 * generator-only and is dropped, so fallback pages compare equal.
 */
const shipped = (field, v) => {
  if (field !== "runes" || !v || typeof v !== "object") return v;
  const { bracket: _b, ...page } = v; // eslint-disable-line no-unused-vars
  return page;
};
export function compactBrackets(d) {
  const out = {};
  for (const [field, raw] of Object.entries(d)) {
    const byB = { low: shipped(field, raw.low), mid: shipped(field, raw.mid), high: shipped(field, raw.high) };
    out[field] = { high: byB.high };
    out[field].mid = JSON.stringify(byB.mid) === JSON.stringify(byB.high) ? "high" : byB.mid;
    out[field].low = JSON.stringify(byB.low) === JSON.stringify(byB.mid) ? "mid" : byB.low;
    out[field] = { low: out[field].low, mid: out[field].mid, high: out[field].high };
  }
  return out;
}
