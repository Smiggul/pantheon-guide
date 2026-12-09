// Matchup data (data/matchups/<Data Dragon key>.json, served from <userData>/matchups by
// electron/main.cjs and never part of the app): the whole build into each same-lane opponent, per rank
// bracket. One file per champion, loaded when the champion is selected; any problem with
// the file means null, and the app behaves exactly as it does without it.
import { DDRAGON_VERSION } from "./lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const [MAJOR, MINOR] = PATCH.split(".").map(Number);
const BRACKETS = ["low", "mid", "high"];

export async function loadMatchupData(dd, fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(`data/matchups/${dd}.json`);
    if (!res?.ok) return null;
    const data = await res.json();
    if (!data || typeof data.pairs !== "object" || data.pairs === null || !usablePatch(data.patch)) return null;
    return data.patch === PATCH ? data : { ...data, stale: true };
  } catch {
    return null;
  }
}

// This patch's file, or an earlier patch of the same season until this patch's exists (owner,
// 2026-12-09: keep the 26.23 builds on 26.24 until the Riot API collector makes new ones). The
// result is marked stale; a later patch or another season never loads.
function usablePatch(p) {
  if (p === PATCH) return true;
  if (typeof p !== "string" || !/^\d+\.\d+$/.test(p)) return false;
  const [major, minor] = p.split(".").map(Number);
  return major === MAJOR && minor < MINOR;
}

// The generator stores a bracket equal to the next one up as that bracket's name.
function resolve(byBracket, bracket) {
  let v = byBracket?.[bracket];
  for (let hops = 0; BRACKETS.includes(v) && hops < 2; hops++) v = byBracket[v];
  return BRACKETS.includes(v) ? null : v ?? null;
}

// "3865_2003_2003" -> ["World Atlas", ["Health Potion", 2]], the shape of START_SETS.
function startNames(id, items) {
  if (!id) return null;
  const counts = new Map();
  for (const x of id.split("_")) counts.set(items?.[x], (counts.get(items?.[x]) || 0) + 1);
  return counts.has(undefined) ? null : [...counts].map(([n, c]) => (c > 1 ? [n, c] : n));
}

/**
 * The build for this pair in the player's bracket, or null without data:
 * {runes, path, boots, start, spells, skillOrder, skillSequence, quest, scaling}. Names, not
 * ids; a part the data does not cover is null (path: []).
 */
export function matchupFor(data, dd, role, foeDd, bracket) {
  if (!data?.pairs || !dd || !role || !foeDd) return null;
  const p = data.pairs[`${dd}|${role}|${foeDd}`];
  if (!p) return null;
  const b = BRACKETS.includes(bracket) ? bracket : "high";
  const name = (id) => data.items?.[id] || null;
  const runes = resolve(p.runes, b);
  const [order, seq] = (resolve(p.skill, b) || "|").split("|");
  return {
    runes: typeof runes === "number" ? data.pages?.[runes] ?? null : runes,
    path: (resolve(p.path, b) || []).map(name).filter(Boolean),
    boots: name(resolve(p.boots, b)),
    start: startNames(resolve(p.start, b), data.items),
    spells: resolve(p.spells, b),
    skillOrder: order ? [...order] : null,
    skillSequence: seq ? [...seq] : null,
    quest: name(resolve(p.quest, b)),
    scaling: resolve(p.scaling, b),
  };
}

/**
 * The main build's rune page: a curated champOverrides page wins (merged over the class
 * page), then the matchup page for the player's bracket, else the class page. Alternates
 * keep their own page (it is their identity). source: "override" | "matchup" | "static".
 */
export function dynamicRunesFor({ dd, role, foeDd, bracket, data, staticPage, override, isAlt }) {
  if (isAlt || !staticPage) return { page: staticPage, source: "static" };
  if (override) return { page: { ...staticPage, ...override }, source: "override" };
  const m = matchupFor(data, dd, role, foeDd, bracket)?.runes;
  if (!m) return { page: staticPage, source: "static" };
  const { keystone, primary, primaryRunes, secondary, secondaryRunes, shards } = m;
  const page = { ...staticPage, keystone, primary, primaryRunes, secondary, secondaryRunes, shards: shards || staticPage.shards };
  if (keystone !== staticPage.keystone) delete page.reason;
  return { page, source: "matchup" };
}

/**
 * When the recommended rune page must be re-applied to the editable page: the matchup
 * page changes with the opponent and bracket, and so does the FRGE-Optimal build's
 * (its page reaches the app as an alternate, so the source alone says "static").
 */
export function runeResetKey({ laneTeam, source, foeDd, bracket, hasData }) {
  if (laneTeam) return `lt|${foeDd || ""}|${bracket}|${hasData ? 1 : 0}`;
  return source === "matchup" ? `${foeDd}|${bracket}` : "";
}
