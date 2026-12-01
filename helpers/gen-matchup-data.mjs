// ─────────────────────────────────────────────────────────────────────────────
//  gen-matchup-data.mjs: per-matchup rune pages, items per slot and the scaling
//  verdict, for three rank brackets, from lolalytics' role and matchup pages.
//
//  Brackets are sums of lolalytics' per-tier pages (it has no combined filter):
//  low = iron + bronze + silver, mid = gold + platinum, high = emerald_plus.
//  Pairs: Top/Mid/Bot roles, the opponents making up 80% of the role's games
//  with 300+ games each (helpers/matchup-pairs.mjs, chosen from Emerald+, the
//  same pairs gen:starts covers). Decisions: helpers/matchup/pair-data.mjs.
//
//  Writes public/data/matchup-data.json, lazy-loaded by the app (never fetched
//  from lolalytics at runtime). Pages are cached gzipped under
//  .scratch/starts/cache/<window>/[<tier>/] with a small parsed extract beside
//  each, and reused for --max-age days (default 7).
//
//  Unofficial pages: report-only, never in CI. A full run is ~26k pages, about
//  4 hours at the built-in throttle.
//  Run:  node helpers/gen-matchup-data.mjs [window]    (default 30 = 30 days)
//        options: --offline (cache only), --plan (count pages, then stop),
//        --tiers=iron,bronze,... (default all six), --max-age <days>,
//        --out <file> (default public/data/matchup-data.json)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mainObject } from "./lolalytics-page.mjs";
import { LANE, slug, fetchPage, fetchStats, isFresh, extractUsable, throttled, rolePageUrl, vsPageUrl, cacheFile } from "./lolalytics-fetch.mjs";
import { selectPairs } from "./matchup-pairs.mjs";
import { pairData, compactBrackets, BRACKET_OF } from "./matchup/pair-data.mjs";
import { loadRuneTrees, runeNamesById } from "./matchup/rune-legality.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const opt = (name, dflt) => {
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const VALUED = new Set(["--max-age", "--out", "--tiers"]);
const positional = argv.filter((a, i) => !a.startsWith("--") && !VALUED.has(argv[i - 1]));
const WINDOW = positional[0] || "30";
const MAX_AGE_DAYS = Number(opt("--max-age", 7));
const OFFLINE = flag("--offline");
const TIERS = String(opt("--tiers", Object.keys(BRACKET_OF).join(","))).split(",").filter((t) => BRACKET_OF[t]);
const OUT = path.resolve(ROOT, opt("--out", path.join("public", "data", "matchup-data.json")));
const CACHE_ROOT = path.join(ROOT, ".scratch", "starts", "cache");
const LANERS = ["Top", "Mid", "Bot"];
const MIN_ROLE = 1000; // games on the champion-role (Emerald+) before its pairs are trusted

// The fields the decisions need, small enough to cache by the thousand.
function trim(m, lane) {
  if (!m?.header) return null;
  const out = {
    header: { cid: m.header.cid, vs: m.header.vs ?? null, lane: m.header.lane, n: m.header.n ?? 0 },
    runes: { stats: m.runes?.stats || {} },
    sidebar: { time: m.sidebar?.time || null },
    enemy: Array.isArray(m.enemy?.[lane]) ? m.enemy[lane].filter((r) => Array.isArray(r) && r.length >= 6).map((r) => [r[0], r[5]]) : null,
  };
  for (const k of ["item1", "item2", "item3", "item4", "item5"]) out[k] = (m[k] || []).slice(0, 12);
  return out;
}

async function getPage(tier, kind, key, url, lane) {
  const gz = cacheFile(CACHE_ROOT, WINDOW, tier, kind, key);
  const ex = gz.replace(/\.html\.gz$/, ".matchup.json");
  if (extractUsable(gz, ex, { maxAgeDays: MAX_AGE_DAYS, offline: OFFLINE })) {
    fetchStats.cached++;
    return JSON.parse(fs.readFileSync(ex, "utf8"));
  }
  const html = await fetchPage(url, gz, { maxAgeDays: MAX_AGE_DAYS, offline: OFFLINE, validate: (h) => !!mainObject(h)?.header });
  if (!html) return null;
  const t = trim(mainObject(html), lane);
  fs.writeFileSync(ex, JSON.stringify(t));
  return t;
}

// ── The roster and the pairs ────────────────────────────────────────────────
const { CHAMPS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champs", "index.js")).href);
const { CHAMP_KEYS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "lcuData.js")).href);
const { classOf } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champClasses.js")).href);
const DD_BY_KEY = Object.fromEntries(Object.entries(CHAMP_KEYS).map(([dd, k]) => [k, dd]));
const TREES = loadRuneTrees(ROOT);
const NAMES = await runeNamesById(ROOT);
const ver = fs.readFileSync(path.join(ROOT, "public", "ddragon", "version.txt"), "utf8").trim();

const roles = CHAMPS.flatMap((c) => LANERS.filter((r) => c.roles?.[r]).map((role) => ({ champ: c, dd: c.dd, role })));
const emerald = await throttled(roles, ({ dd, role }) =>
  getPage("emerald_plus", "role", `${slug(dd)}_${LANE[role]}`, rolePageUrl(dd, role, "emerald_plus", WINDOW), LANE[role]), "emerald role pages");
const pairs = [];
roles.forEach((r, i) => {
  const p = emerald[i];
  if (!p || p.header.lane !== LANE[r.role] || p.header.n < MIN_ROLE) return;
  for (const foe of selectPairs(p.enemy, DD_BY_KEY, r.dd)) pairs.push({ r, foe });
});
const vsKey = ({ r, foe }) => `${slug(r.dd)}_${LANE[r.role]}_vs_${slug(foe)}`;
const roleKey = (r) => `${slug(r.dd)}_${LANE[r.role]}`;
console.error(`${pairs.length} pairs, tiers ${TIERS.join(", ")}`);

if (flag("--plan")) {
  let need = 0, have = 0;
  for (const tier of TIERS) {
    const files = [...roles.map((r) => cacheFile(CACHE_ROOT, WINDOW, tier, "role", roleKey(r))),
      ...pairs.map((p) => cacheFile(CACHE_ROOT, WINDOW, tier, "vs", vsKey(p)))];
    const cached = files.filter((f) => isFresh(f, MAX_AGE_DAYS)).length;
    console.log(`${tier}: ${files.length} pages, ${cached} cached`);
    need += files.length; have += cached;
  }
  console.log(`total ${need} pages, ${need - have} to download`);
  process.exit(0);
}

// ── Download every tier ─────────────────────────────────────────────────────
const rolePages = {}, vsPages = {};
for (const tier of TIERS) {
  const rp = tier === "emerald_plus" ? emerald : await throttled(roles, (r) =>
    getPage(tier, "role", roleKey(r), rolePageUrl(r.dd, r.role, tier, WINDOW), LANE[r.role]), `${tier} role pages`);
  roles.forEach((r, i) => { (rolePages[roleKey(r)] ||= {})[tier] = rp[i]; });
  const vp = await throttled(pairs, (p) =>
    getPage(tier, "vs", vsKey(p), vsPageUrl(p.r.dd, p.r.role, p.foe, tier, WINDOW), LANE[p.r.role]), `${tier} matchup pages`);
  pairs.forEach((p, i) => { (vsPages[vsKey(p)] ||= {})[tier] = vp[i]; });
}

// ── Decide and write ────────────────────────────────────────────────────────
const out = {};
let withRunes = 0, switched = 0;
for (const p of pairs) {
  const roleData = p.r.champ.roles[p.r.role].data || {};
  const staticPage = (roleData[classOf(p.foe)] || roleData.JUGGERNAUT || {}).runes;
  if (!staticPage) continue;
  const d = pairData({ vsByTier: vsPages[vsKey(p)], roleByTier: rolePages[roleKey(p.r)], staticPage, trees: TREES, runeNames: NAMES });
  if (!["low", "mid", "high"].some((b) => d.runes[b] || d.items[b].some((s) => s.length) || d.scaling[b])) continue;
  out[`${p.r.dd}|${p.r.role}|${p.foe}`] = compactBrackets(d);
  if (d.runes.high) withRunes++;
  if (d.runes.high && d.runes.high.keystone !== staticPage.keystone) switched++;
}
// Display names for every item id the file uses (the app's item maps are keyed by name).
const itemJson = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "ddragon", "data", "item.json"), "utf8")).data || {};
const itemNames = {};
for (const d of Object.values(out)) for (const slots of Object.values(d.items)) {
  if (!Array.isArray(slots)) continue;
  for (const slot of slots) for (const [id] of slot) if (itemJson[id]?.name) itemNames[id] = itemJson[id].name;
}
const file = { patch: ver.split(".").slice(0, 2).join("."), window: WINDOW, generated: new Date().toISOString().slice(0, 10), tiers: TIERS, itemNames, pairs: out };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(file));
console.log(`pages: ${fetchStats.fetched} downloaded, ${fetchStats.cached} from cache, ${fetchStats.failed} failed`);
console.log(`wrote ${Object.keys(out).length} of ${pairs.length} pairs to ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB)`);
console.log(`  high bracket: ${withRunes} pairs with a matchup rune page, ${switched} with a different keystone from the static page`);
