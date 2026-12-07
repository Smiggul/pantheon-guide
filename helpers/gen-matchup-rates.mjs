// ─────────────────────────────────────────────────────────────────────────────
//  gen-matchup-rates.mjs: every champion-role's win rate against each lane
//  opponent, for three rank brackets. Feeds the Counters tab, the win rate beside
//  the opponent, and the bans (src/data/matchupRates.js).
//
//  Writes public/data/matchup-rates.json, lazy-loaded by the app (never fetched from
//  lolalytics at runtime). Uses the role pages gen:matchups caches for Top, Mid and
//  Bot, and downloads Jungle and Support. Brackets are sums of per-tier pages.
//
//  Unofficial pages: report-only, never in CI. Run it after a patch, with gen:matchups.
//  Run:  node helpers/gen-matchup-rates.mjs [window]   (default 30 = 30 days)
//        options: --offline (cache only), --max-age=<days> (default 7)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mainObject } from "./lolalytics-page.mjs";
import { LANE, slug, fetchPage, fetchStats, throttled, rolePageUrl, cacheFile } from "./lolalytics-fetch.mjs";
import { BRACKET_OF } from "./matchup/pair-data.mjs";
import { combineRates } from "./matchup/rates.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const WINDOW = argv.find((a) => !a.startsWith("--")) || "30";
const offline = argv.includes("--offline");
const maxAgeDays = Number(argv.find((a) => a.startsWith("--max-age="))?.split("=")[1] || 7);
const CACHE_ROOT = path.join(ROOT, ".scratch", "starts", "cache");
const OUT = path.join(ROOT, "public", "data", "matchup-rates.json");

const load = (f) => import(pathToFileURL(path.join(ROOT, "src", "data", f)).href);
const { CHAMPS } = await load("champs/index.js");
const { CHAMP_KEYS } = await load("lcuData.js");
const DD_BY_KEY = Object.fromEntries(Object.entries(CHAMP_KEYS).map(([dd, k]) => [k, dd]));
const ver = fs.readFileSync(path.join(ROOT, "public", "ddragon", "version.txt"), "utf8").trim();

const roles = CHAMPS.flatMap((c) => Object.keys(c.roles || {}).filter((r) => LANE[r]).map((role) => ({ dd: c.dd, role })));
const tables = {};   // "dd|role" -> bracket -> [lane table per tier]
for (const [tier, bracket] of Object.entries(BRACKET_OF)) {
  const pages = await throttled(roles, async ({ dd, role }) => {
    const lane = LANE[role];
    const html = await fetchPage(rolePageUrl(dd, role, tier, WINDOW),
      cacheFile(CACHE_ROOT, WINDOW, tier, "role", `${slug(dd)}_${lane}`),
      { maxAgeDays, offline, validate: (h) => !!mainObject(h)?.header });
    const m = html && mainObject(html);
    return m?.header?.lane === lane ? m.enemy?.[lane] || null : null;   // another lane's page: not this role's numbers
  }, `${tier} role pages`);
  roles.forEach(({ dd, role }, i) => { ((tables[`${dd}|${role}`] ||= {})[bracket] ||= []).push(pages[i]); });
}

const rates = {};
const empty = [];
for (const { dd, role } of roles) {
  const key = `${dd}|${role}`, out = {};
  for (const [bracket, list] of Object.entries(tables[key])) {
    const rows = combineRates(list, DD_BY_KEY, dd);
    if (rows.length) out[bracket] = rows;
  }
  if (Object.keys(out).length) rates[key] = out; else empty.push(key);
}
// A run that mostly failed must not replace good data.
if (Object.keys(rates).length < roles.length * 0.9) {
  console.error(`only ${Object.keys(rates).length} of ${roles.length} champion-roles have data: nothing written`);
  process.exit(1);
}
fs.writeFileSync(OUT, JSON.stringify({ patch: ver.split(".").slice(0, 2).join("."), window: WINDOW,
  generated: new Date().toISOString().slice(0, 10), rates }));
console.log(`pages: ${fetchStats.fetched} downloaded, ${fetchStats.cached} from cache, ${fetchStats.failed} failed`);
console.log(`wrote ${Object.keys(rates).length} of ${roles.length} champion-roles (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
if (empty.length) console.log(`no data: ${empty.join(", ")}`);
