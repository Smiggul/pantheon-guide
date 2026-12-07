// The matchup files (Data Dragon key -> file), for the generator and the checks. The owner's
// own copy of lolalytics data, not ours to redistribute, so it stays out of the repo and the
// installer (docs/CLAUDE-history.md, "The full FRGE-Optimal build").
import fs from "node:fs";
import path from "node:path";

/** FRGE_MATCHUPS, or the git-ignored .scratch/matchups. */
export const matchupDir = (root, env = process.env) => path.resolve(root, env.FRGE_MATCHUPS || path.join(".scratch", "matchups"));

/** Throws for a folder inside the repo that git or the installer would pick up. */
export function assertPrivate(root, dir) {
  const rel = path.relative(path.resolve(root), path.resolve(dir));
  const inside = !rel.startsWith("..") && !path.isAbsolute(rel);
  if (inside && rel.split(path.sep)[0] !== ".scratch") throw new Error(`matchup data must stay out of the app: ${dir}`);
}

const KEEP = ["runes", "path", "boots", "start", "quest"];
/** Only the rune page and the items of each pair (the owner, 2026-12-07). */
export const runesAndItems = (file) => ({ ...file, pairs: Object.fromEntries(Object.entries(file.pairs)
  .map(([k, d]) => [k, Object.fromEntries(KEEP.filter((p) => p in d).map((p) => [p, d[p]]))])) });

export function readMatchupFiles(root, dir = matchupDir(root)) {
  if (!fs.existsSync(dir)) return {};
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".json"))
    .map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))]));
}
