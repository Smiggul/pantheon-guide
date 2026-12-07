// The shipped matchup files (public/data/matchups/), for the checks: Data Dragon key -> file.
import fs from "node:fs";
import path from "node:path";

export function readMatchupFiles(root) {
  const dir = path.join(root, "public", "data", "matchups");
  if (!fs.existsSync(dir)) return {};
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".json"))
    .map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))]));
}
