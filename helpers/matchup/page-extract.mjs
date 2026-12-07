// The parts of a parsed lolalytics page (mainObject) the matchup build needs, small enough
// to cache by the hundred thousand. Change the fields -> change EXTRACT_EXT, so old
// extracts are rebuilt from the cached pages instead of being read without the new field.
export const EXTRACT_EXT = { vs: ".build.json", role: ".role-build.json" };
const ROWS = ["spells", "startSet", "skillOrder", "skill15", "boots", "item1", "item2", "item3", "item4", "item5"];
const ROWS_KEPT = 12;

/** null when the page has no header (an empty or broken page). */
export function extractPage(m, lane) {
  if (!m?.header) return null;
  const { cid, vs = null, lane: own, vsLane = null, n = 0, wr = null } = m.header;
  const out = {
    header: { cid, vs, lane: own, vsLane, n, wr },
    runes: { stats: m.runes?.stats || {} },
    // Stat mods: runes.stats pools them across rows, so only whole sets can be read, from
    // the page's most picked and best rune setups. [[offense, flex, defense], wr%, games]
    mods: ["pick", "win"].map((k) => m.summary?.[k]?.runes).filter((r) => r?.set?.mod?.length === 3 && r.n > 0)
      .map((r) => [r.set.mod, r.wr, r.n]),
    sidebar: { time: m.sidebar?.time || null },
    enemy: Array.isArray(m.enemy?.[lane]) ? m.enemy[lane].filter((r) => Array.isArray(r) && r.length >= 6).map((r) => [r[0], r[5]]) : null,
  };
  // Role pages only: which items are finished together, {"id_id_id": [games, wins]}.
  if (m.itemSets) out.sets = { ...m.itemSets.itemBootSet2, ...m.itemSets.itemBootSet3 };
  for (const k of ROWS) out[k] = (m[k] || []).slice(0, ROWS_KEPT);
  return out;
}
