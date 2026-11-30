// Matchup data (public/data/matchup-data.json, written per patch by
// helpers/gen-matchup-data.mjs): per lane pair and rank bracket, a rune page, up to 3
// items per slot and the scaling verdict. Lazy-loaded once; any problem with the file
// means null, and the app behaves exactly as it does without it.
import { DDRAGON_VERSION } from "./lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const BRACKETS = ["low", "mid", "high"];

export async function loadMatchupData(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl("data/matchup-data.json");
    if (!res?.ok) return null;
    const data = await res.json();
    if (!data || typeof data.pairs !== "object" || data.pairs === null || data.patch !== PATCH) return null;
    return data;
  } catch {
    return null;
  }
}

// The generator stores a bracket equal to the next one up as that bracket's name.
function resolve(byBracket, bracket) {
  let v = byBracket?.[bracket];
  for (let hops = 0; typeof v === "string" && BRACKETS.includes(v) && hops < 2; hops++) v = byBracket[v];
  return typeof v === "string" ? null : v ?? null;
}

/** {runes, items, scaling} for this pair in the player's bracket, or null without data. */
export function matchupFor(data, dd, role, foeDd, bracket) {
  if (!data?.pairs || !dd || !role || !foeDd) return null;
  const p = data.pairs[`${dd}|${role}|${foeDd}`];
  if (!p) return null;
  const b = BRACKETS.includes(bracket) ? bracket : "high";
  return { runes: resolve(p.runes, b), items: resolve(p.items, b) || [], scaling: resolve(p.scaling, b) };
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
 * page changes with the opponent and bracket, and so does the Vs lane & team build's
 * (its page reaches the app as an alternate, so the source alone says "static").
 */
export function runeResetKey({ laneTeam, source, foeDd, bracket, hasData }) {
  if (laneTeam) return `lt|${foeDd || ""}|${bracket}|${hasData ? 1 : 0}`;
  return source === "matchup" ? `${foeDd}|${bracket}` : "";
}
