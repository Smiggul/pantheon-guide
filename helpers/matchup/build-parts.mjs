// The parts of a matchup build besides the rune page: items, boots, start, spells, skill
// order and stat mods, decided from page extracts (page-extract.mjs) per tier. Pure.
// Spec: docs/superpowers/specs/2026-12-07-full-optimal-build-design.md.
import { acrossBrackets, decide, expectedDecide } from "./decide.mjs";
import { SHARD_ROWS } from "./rune-legality.mjs";
import { SHARD_IDS } from "../../src/data/lcuData.js";
import { itemsClash } from "../../src/data/itemGroups.js";

export const BRACKET_OF = { iron: "low", bronze: "low", silver: "low", gold: "mid", platinum: "mid", emerald_plus: "high" };
const BRACKETS = ["low", "mid", "high"];
const MIN_GAMES = 150;
const from = (start) => BRACKETS.slice(Math.max(0, BRACKETS.indexOf(start)));

/** Rows [id, wr%, pick%, games] summed over the tiers of each bracket. */
function rowsByBracket(pagesByTier, key, keep = () => true) {
  const acc = {};
  for (const [tier, page] of Object.entries(pagesByTier || {})) {
    const b = BRACKET_OF[tier];
    if (!b || !page) continue;
    const m = (acc[b] ||= new Map());
    for (const [id, wr, , n] of page[key] || []) {
      if (!n || !keep(id)) continue;
      const o = m.get(id) || { id, wins: 0, n: 0 };
      o.wins += (wr / 100) * n;
      o.n += n;
      m.set(id, o);
    }
  }
  return Object.fromEntries(Object.entries(acc).map(([b, m]) => [b, [...m.values()].map((o) => ({ id: o.id, wr: o.wins / o.n, n: o.n }))]));
}

/**
 * One choice by the owner's rule (expectedDecide), or the champion's own most common one
 * (own: true) when the matchup has too few games in every bracket. null without either.
 */
export function chooseRow(vsByTier, roleByTier, key, start, { keep, offset = {} } = {}) {
  const vs = rowsByBracket(vsByTier, key, keep), role = rowsByBracket(roleByTier, key, keep);
  const byB = Object.fromEntries(BRACKETS.map((b) => {
    const own = new Map((role[b] || []).map((o) => [o.id, o]));
    return [b, (vs[b] || []).map((o) => ({ ...o, roleWr: own.get(o.id)?.wr || 0, roleN: own.get(o.id)?.n || 0 }))];
  }));
  const r = acrossBrackets(byB, start, { minGames: MIN_GAMES, offset }, expectedDecide);
  if (r) return { id: r.choice.id, wr: r.choice.wr, n: r.choice.n, own: false };
  const q = acrossBrackets(role, start, { minGames: MIN_GAMES }, decide);
  return q ? { id: q.common.id, wr: q.common.wr, n: q.common.n, own: true } : null;
}

// ── Items ───────────────────────────────────────────────────────────────────
// Which items this champion's players combine, from the role pages' item sets
// ({"id_id_id": [games, wins]}): two builds on one champion (AP and AD Udyr) each have
// good items for a slot, and mixing them makes neither.
const MIN_SEEN = 200;      // games with the rarer item before "never together" means anything
const MIN_TOGETHER = 0.01; // of the rarer item's games
function combos(roleByTier) {
  const one = new Map(), two = new Map();
  const add = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
  for (const page of Object.values(roleByTier || {})) {
    for (const [key, v] of Object.entries(page?.sets || {})) {
      const ids = [...new Set(key.split("_"))].sort();
      ids.forEach((a, i) => { add(one, a, v[0]); ids.slice(i + 1).forEach((b) => add(two, `${a}_${b}`, v[0])); });
    }
  }
  return (a, b) => {
    const seen = Math.min(one.get(String(a)) || 0, one.get(String(b)) || 0);
    if (seen < MIN_SEEN) return true;
    return (two.get([String(a), String(b)].sort().join("_")) || 0) >= MIN_TOGETHER * seen;
  };
}

/**
 * Up to five items in buying order, chosen slot by slot from what can still join the path.
 * decided: how many the matchup itself decided (the rest are the champion's own).
 * names: item id -> name; skip(name, bought): boots, support quest items, late buys too early.
 */
export function itemPath(vsByTier, roleByTier, start, { names, skip, offset } = {}) {
  const together = combos(roleByTier);
  const path = [];
  let decided = 0;
  for (const slot of ["item1", "item2", "item3", "item4", "item5"]) {
    const keep = (id) => names[id] && !skip(names[id], path.length) && !path.includes(id)
      && path.every((p) => !itemsClash(names[p], names[id]) && together(p, id));
    const r = chooseRow(vsByTier, roleByTier, slot, start, { keep, offset });
    if (!r) continue;
    path.push(r.id);
    if (!r.own) decided++;
  }
  return { path, decided };
}

// ── Skills ──────────────────────────────────────────────────────────────────
const LETTER = { 1: "Q", 2: "W", 3: "E", 4: "R" };
const count = (seq, k) => [...seq].filter((x) => x === k).length;
// The max order a 15-level sequence follows: most points first, then whoever got there first.
function orderOf(seq, noUlt) {
  return [..."QWE", ...(noUlt ? "R" : "")].map((k) => ({ k, n: count(seq, k), at: seq.lastIndexOf(k) }))
    .sort((a, b) => b.n - a.n || a.at - b.at).map((o) => o.k).join("");
}
// Levels 16 to 18: the ultimate if it ranks up, then the order's abilities that have room
// (five ranks, or six where the sequence shows six: Jayce, Udyr, Aphelios).
function to18(seq, order, noUlt) {
  let out = seq;
  const cap = Math.max(5, ...[..."QWE", ...(noUlt ? "R" : "")].map((k) => count(seq, k)));
  if (!noUlt && seq.includes("R")) out += "R";
  while (out.length < 18) {
    const k = [...order].find((x) => count(out, x) < cap);
    if (!k) return null;
    out += k;
  }
  return out;
}

/** {order: "QWE", seq: 18 letters | null}, or null without skill data. noUlt: Udyr. */
export function skillPlan(vsByTier, roleByTier, start, { noUlt = false, offset } = {}) {
  const r = chooseRow(vsByTier, roleByTier, "skillOrder", start, { offset, keep: (id) => /^[QWER]{3}$/.test(id) });
  if (!r) return null;
  const order = noUlt ? r.id + [..."QWER"].find((k) => !r.id.includes(k)) : r.id;
  for (const [pages, min] of [[vsByTier, 30], [roleByTier, 1]]) {
    const rows = rowsByBracket(pages, "skill15");
    for (const b of from(start)) {
      const best = (rows[b] || []).map((o) => ({ ...o, seq: String(o.id).replace(/\d/g, (d) => LETTER[d] || "?") }))
        .filter((o) => /^[QWER]{15}$/.test(o.seq) && o.n >= min && orderOf(o.seq, noUlt).startsWith(r.id))
        .sort((x, y) => y.n - x.n)[0];
      const seq = best && to18(best.seq, order, noUlt);
      if (seq) return { order, seq };
    }
  }
  return { order, seq: null };
}

// ── Stat mods ───────────────────────────────────────────────────────────────
const SHARD_NAME = Object.fromEntries(Object.entries(SHARD_IDS).map(([name, id]) => [id, name]));
/** The most used legal set of three, as names, or null with too few games. */
export function shardSet(pagesByTier, start) {
  const clean = Object.fromEntries(Object.entries(pagesByTier || {}).map(([tier, p]) => {
    const seen = new Set(); // the most picked setup is often the best one too
    return [tier, p && { mods: (p.mods || []).filter(([set]) => !seen.has(set.join()) && seen.add(set.join())).map(([set, wr, n]) => [set.join(), wr, 0, n]) }];
  }));
  const legal = (id) => id.split(",").every((s, i) => SHARD_ROWS[i]?.includes(SHARD_NAME[s]));
  const r = acrossBrackets(rowsByBracket(clean, "mods", legal), start, { minGames: MIN_GAMES }, decide);
  return r ? r.common.id.split(",").map((s) => SHARD_NAME[s]) : null;
}

// ── Starts and spells ───────────────────────────────────────────────────────
const CONSUMABLES = new Set(["2003", "2031", "2055"]); // Health Potion, Refillable Potion, Control Ward
export const PETS = new Set(["1101", "1102", "1103"]);
const WORLD_ATLAS = "3865";
/** id: "1055_2003", as bought at level 1. cost: item id -> gold. */
export function startOk(id, role, cost) {
  const ids = String(id).split("_");
  if (ids.reduce((s, x) => s + (cost[x] ?? Infinity), 0) > 500) return false;
  if (!ids.some((x) => CONSUMABLES.has(x))) return false;
  if (role === "Support") return ids.includes(WORLD_ATLAS);
  return ids.some((x) => PETS.has(x)) === (role === "Jungle") && !ids.includes(WORLD_ATLAS);
}

export const SPELLS = { 1: "Cleanse", 3: "Exhaust", 4: "Flash", 6: "Ghost", 7: "Heal", 11: "Smite", 12: "Teleport", 14: "Ignite", 21: "Barrier" };
export function spellsOk(id, role) {
  const ids = String(id).split("_");
  return ids.length === 2 && ids.every((x) => SPELLS[x]) && ids.includes("11") === (role === "Jungle");
}
