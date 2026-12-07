// ─────────────────────────────────────────────────────────────────────────────
//  check-rune-rows.mjs — is every rune page actually legal?
//
//  A League perk page takes ONE rune from each tree row. Two runes from the same
//  row is an impossible page: it cannot be applied to the client, and the app's
//  export would hand the LCU something it rejects.
//
//  Nothing else catches this. `vite build` passes it, and champion-validator
//  documents it as a known scope limit. Four such pages shipped unnoticed until
//  the 26.19 sweep (Sion Mid, Yasuo Top, Pyke Mid, Shyvana Top).
//
//  RUNE_TREES is read straight out of src/App.jsx, so this always checks against
//  the rows the app actually renders rather than a copy that drifts when Riot
//  renames a rune. Both role pages and altBuilds pages are checked.
//
//  Run:  node helpers/check-rune-rows.mjs        (exit 1 on any problem)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// RUNE_TREES comes straight out of App.jsx and the row rules live in
// helpers/matchup/rune-legality.mjs, shared with the matchup data generator.
import { loadRuneTrees, pageProblems } from "./matchup/rune-legality.mjs";

const TREES = loadRuneTrees(ROOT);
const { CHAMPS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champs", "index.js")).href);
const problems = [];
const check = (where, r, opts) => { for (const p of pageProblems(r, TREES, opts)) problems.push(`${where}: ${p}`); };

let pages = 0;
for (const c of CHAMPS) {
  for (const [role, rv] of Object.entries(c.roles || {})) {
    // One shared constant usually backs all 13 classes; dedupe so a single bad
    // page is reported once rather than thirteen times.
    const seen = new Set();
    for (const [clsName, cls] of Object.entries(rv.data || {})) {
      if (!cls.runes) continue;
      const { champOverrides, ...base } = cls.runes;
      const key = JSON.stringify(base);
      if (!seen.has(key)) {
        seen.add(key); pages++;
        check(`${c.dd} ${role}`, base);
      }
      // Per-enemy overrides are PARTIAL: each replaces only the fields it names,
      // so what matters is the merged page, not the fragment.
      for (const [foe, o] of Object.entries(champOverrides || {})) {
        pages++;
        check(`${c.dd} ${role} ${clsName} vs ${foe}`, { ...base, ...o });
      }
    }
  }
  for (const [role, alts] of Object.entries(c.altBuilds || {})) {
    for (const a of alts) { pages++; check(`${c.dd} ${role} alt "${a.label}"`, a.runes); }
  }
}

// Matchup data pages (public/data/matchup-data.json, gen:matchups): every pair's page in
// every bracket must be complete and legal. A bracket stored as a name is a reference.
const dataFile = path.join(ROOT, "public", "data", "matchup-data.json");
if (fs.existsSync(dataFile)) {
  const { pairs } = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  for (const [key, d] of Object.entries(pairs || {})) {
    for (const [b, page] of Object.entries(d.runes || {})) {
      if (!page || typeof page === "string") continue;
      pages++;
      check(`matchup ${key} ${b}`, page, { strict: true });
    }
  }
}

if (problems.length) {
  console.log(`check-rune-rows: ${problems.length} problem(s) across ${pages} rune pages\n`);
  for (const p of problems) console.log("  " + p);
  process.exit(1);
}
console.log(`check-rune-rows: ${pages} rune pages, all legal`);
