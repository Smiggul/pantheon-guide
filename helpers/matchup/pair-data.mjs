// One lane pair's matchup data from lolalytics pages (per tier) -> the build the app ships:
// rune page with stat mods, item path, boots, start, spells, skill order and the scaling
// verdict, per rank bracket. Pure: helpers/gen-matchup-data.mjs downloads and writes.
import { runePage, scalingVerdict } from "./decide.mjs";
import { pageProblems } from "./rune-legality.mjs";
import { BRACKET_OF, chooseRow, itemPath, shardSet, skillPlan, SPELLS, spellsOk, startOk } from "./build-parts.mjs";
import { isBoots } from "../../src/data/gamePlan.js";

export { BRACKET_OF };
const BRACKETS = ["low", "mid", "high"];
const MIN_GAMES = 150;
const QUEST_ITEMS = new Set(["Bloodsong", "Solstice Sleigh", "Celestial Opposition", "Dream Maker", "Zaz'Zak's Realmspike"]);
// Bought when already ahead (78% as a second item on Kassadin, at 15 minutes), so its win
// rate says nothing about buying it.
const SNOWBALL = new Set(["Mejai's Soulstealer"]);
// The same bias, as an early buy: a last item, never one of the first three.
const LAST_BUY = new Set(["Guardian Angel"]);
const MIN_ITEM_GOLD = 1500; // a finished item, not a part or a potion

/**
 * Sums per-tier page data into brackets. lolalytics shapes: runes.stats[id] =
 * [[pick%, wr%, games] as primary, [...] as secondary]; sidebar.time = {time: {1..7: games}, timeWin: {1..7: wins}}.
 */
export function bracketStats(pagesByTier, runeNames) {
  const acc = { runes: {}, time: {} };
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
    const t = (acc.time[b] ||= { time: {}, timeWin: {} });
    for (const [k, n] of Object.entries(page.sidebar?.time?.time || {})) t.time[k] = (t.time[k] || 0) + n;
    for (const [k, w] of Object.entries(page.sidebar?.time?.timeWin || {})) t.timeWin[k] = (t.timeWin[k] || 0) + w;
  }
  for (const runes of Object.values(acc.runes)) {
    for (const r of Object.values(runes)) for (const u of Object.values(r)) { u.wr = u.n ? u.wins / u.n : 0; delete u.wins; }
  }
  return { runes: acc.runes, time: acc.time };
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

/**
 * Every part of the build, each keyed low / mid / high (the player's starting bracket), plus
 * decided: how many items and rune pages the matchup itself decided (0 = nothing to ship).
 * items: Data Dragon's item map (names and prices).
 */
export function pairData({ vsByTier, roleByTier, staticPage, trees, runeNames, items = {}, role: roleName = "Top", noUlt = false }) {
  const vs = bracketStats(vsByTier, runeNames);
  const role = bracketStats(roleByTier, runeNames);
  const out = { runes: {}, path: {}, boots: {}, start: {}, spells: {}, skill: {}, quest: {}, scaling: {}, decided: {} };
  // The rule (owner, 2026-12-01): expected win rate against the champion's own data, switching
  // on a 1+ point gain; the matchup's offset is its win rate minus the champion's.
  const offset = Object.fromEntries(BRACKETS.map((b) => [b, overallWr(vs.time[b]) - overallWr(role.time[b])]));
  const runeOpts = { minGames: MIN_GAMES, roleStats: role.runes, offset };
  const sold = (id) => items[id]?.maps?.["11"] && items[id].gold?.purchasable;
  const names = new Proxy({}, { get: (_, id) => (sold(id) && items[id].gold.total >= MIN_ITEM_GOLD ? items[id].name : undefined) });
  const cost = new Proxy({}, { get: (_, id) => items[id]?.gold?.total });
  for (const b of BRACKETS) {
    const choose = (key, keep) => chooseRow(vsByTier, roleByTier, key, b, { keep, offset })?.id ?? null;
    const page = runePage(vs.runes, trees, b, { ...staticPage, shards: shardSet(vsByTier, b) || staticPage?.shards }, runeOpts);
    out.runes[b] = page && pageProblems(page, trees, { strict: true }).length === 0 ? page : null;
    const { path, decided } = itemPath(vsByTier, roleByTier, b, { names, offset, skip: (n, bought) => isBoots(n) || QUEST_ITEMS.has(n) || SNOWBALL.has(n) || (bought < 3 && LAST_BUY.has(n)) });
    out.path[b] = path;
    out.boots[b] = choose("boots", (id) => sold(id) && isBoots(items[id].name));
    out.start[b] = choose("startSet", (id) => startOk(id, roleName, cost));
    const spells = choose("spells", (id) => spellsOk(id, roleName));
    out.spells[b] = spells && spells.split("_").map((id) => SPELLS[id]).sort((x, y) => (y === "Flash") - (x === "Flash"));
    const skill = skillPlan(vsByTier, roleByTier, b, { noUlt, offset });
    out.skill[b] = skill && `${skill.order}|${skill.seq || ""}`;
    out.quest[b] = roleName === "Support" ? choose("item1", (id) => QUEST_ITEMS.has(items[id]?.name)) : null;
    out.scaling[b] = scalingFor(vs.time, role.time, b);
    out.decided[b] = decided + (out.runes[b] ? 1 : 0);
  }
  return out;
}

/**
 * Shrinks a pair: a bracket whose value equals the next bracket up's (usually a fallback) is
 * stored as that bracket's name ("mid" / "high"). src/data/matchupData.js resolves the
 * references. A rune page's `bracket` (where its keystone was decided) is generator-only
 * and is dropped, so fallback pages compare equal.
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
    out[field] = {
      low: JSON.stringify(byB.low) === JSON.stringify(byB.mid) ? "mid" : byB.low,
      mid: JSON.stringify(byB.mid) === JSON.stringify(byB.high) ? "high" : byB.mid,
      high: byB.high,
    };
  }
  return out;
}

/**
 * One champion's file. pairs: "<dd>|<role>|<foe>" -> pairData. Rune pages repeat across
 * opponents, so each is stored once and pairs point at it by index; items: id -> name.
 */
export function packChampion(pairs, items, meta = {}) {
  const pages = [], index = new Map(), names = {}, out = {};
  const pageId = (v) => {
    if (!v || typeof v === "string") return v;
    const k = JSON.stringify(v);
    if (!index.has(k)) { index.set(k, pages.length); pages.push(v); }
    return index.get(k);
  };
  for (const [key, { decided: _d, ...d }] of Object.entries(pairs)) { // eslint-disable-line no-unused-vars
    const c = compactBrackets(d);
    for (const b of BRACKETS) {
      c.runes[b] = pageId(c.runes[b]);
      for (const id of [...(d.path[b] || []), d.boots[b], d.quest[b], ...String(d.start[b] || "").split("_")]) if (items[id]) names[id] = items[id].name;
    }
    out[key] = c;
  }
  return { ...meta, items: names, pages, pairs: out };
}
