// Rune page legality, shared by check-rune-rows.mjs and the matchup data generator.
// RUNE_TREES is read straight out of src/App.jsx, never a copy.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Riot's stat shard rows (offense, flex, defense), names as SHARD_IDS spells them.
export const SHARD_ROWS = [
  ["Adaptive Force", "Attack Speed", "Ability Haste"],
  ["Adaptive Force", "Move Speed", "Health (scaling)"],
  ["Health", "Tenacity", "Health (scaling)"],
];

export function loadRuneTrees(root) {
  const src = fs.readFileSync(path.join(root, "src", "App.jsx"), "utf8");
  const start = src.indexOf("const RUNE_TREES");
  if (start === -1) throw new Error("RUNE_TREES not found in src/App.jsx");
  const open = src.indexOf("{", start);
  let depth = 0, i = open;
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) break;
  }
  const json = src.slice(open, i + 1)
    .replace(/\/\/[^\n]*/g, "")                      // line comments
    .replace(/([{,\s])([A-Za-z_]\w*)\s*:/g, '$1"$2":') // bare keys -> "keys" (rune names sit inside quotes, so their colons are untouched)
    .replace(/,(\s*[}\]])/g, "$1");                  // trailing commas
  return JSON.parse(json);
}

/** Rune id -> name, from the export ids in src/data/lcuData.js (keystones and rows, no shards). */
export async function runeNamesById(root) {
  const { RUNE_IDS } = await import(pathToFileURL(path.join(root, "src", "data", "lcuData.js")).href);
  return Object.fromEntries(Object.entries(RUNE_IDS).map(([name, id]) => [id, name]));
}

/**
 * Every problem with a rune page: runes outside their tree, two runes from one row, shards
 * outside Riot's rows, primary equal to secondary, a keystone from another tree. `strict`
 * also requires a complete page (3 primary runes in row order, 2 secondary runes, 3 shards).
 */
export function pageProblems(r, trees, { strict = false } = {}) {
  const problems = [];
  if (!r) return problems;
  const rowOf = (tree, rune) => (trees[tree]?.rows || []).findIndex((row) => row.includes(rune));
  for (const [tree, runes, label] of [
    [r.primary, r.primaryRunes || [], "primary"],
    [r.secondary, r.secondaryRunes || [], "secondary"],
  ]) {
    if (!trees[tree]) { problems.push(`unknown ${label} tree "${tree}"`); continue; }
    const rows = runes.map((x) => rowOf(tree, x));
    runes.forEach((x, k) => { if (rows[k] === -1) problems.push(`"${x}" is not a ${tree} rune`); });
    const dup = rows.filter((v, k) => v >= 0 && rows.indexOf(v) !== k);
    if (dup.length) problems.push(`${label} ${tree} takes two runes from one row (${runes.join(" / ")} -> rows ${rows.join(",")})`);
    if (strict && label === "primary" && (runes.length !== 3 || rows.some((v, k) => v !== k))) problems.push(`primary needs one rune per row in order (${runes.join(" / ")})`);
    if (strict && label === "secondary" && runes.length !== 2) problems.push(`secondary needs 2 runes, has ${runes.length}`);
  }
  if (r.shards) {
    if (r.shards.length !== 3) problems.push(`${r.shards.length} stat shards, not 3`);
    r.shards.forEach((s, k) => {
      if (SHARD_ROWS[k] && !SHARD_ROWS[k].includes(s)) problems.push(`shard row ${k + 1} cannot take "${s}" (only ${SHARD_ROWS[k].join(", ")})`);
    });
  } else if (strict) problems.push("no stat shards");
  if (r.primary && r.primary === r.secondary) problems.push(`primary and secondary are both ${r.primary}`);
  if (r.keystone && trees[r.primary] && !trees[r.primary].keystones.includes(r.keystone)) problems.push(`keystone "${r.keystone}" is not in ${r.primary}`);
  return problems;
}
