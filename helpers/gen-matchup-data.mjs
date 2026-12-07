// ─────────────────────────────────────────────────────────────────────────────
//  gen-matchup-data.mjs: the whole build into every same-lane opponent (runes, stat
//  mods, items, boots, start, spells, skill order, scaling verdict), for three rank
//  brackets, from lolalytics' role and matchup pages.
//
//  Brackets are sums of lolalytics' per-tier pages (it has no combined filter):
//  low = iron + bronze + silver, mid = gold + platinum, high = emerald_plus.
//  Pairs: same lane only, met 1,500+ times over all tiers
//  (sameLanePairs in helpers/matchup-pairs.mjs). Decisions: helpers/matchup/.
//
//  PRIVATE: only the owner's champions, runes and items only, for his own PC. Writes
//  <FRGE_MATCHUPS>/<Data Dragon key>.json, never inside the app (matchup/read-files.mjs).
//  Pages are cached gzipped under .scratch/starts/cache/<window>/[<tier>/] with a small
//  parsed extract beside each, and reused for --max-age days (default 7). A stopped run
//  picks up where it left off.
//
//  Unofficial pages: by hand, never in CI. About 5,100 pages, 35 minutes.
//  Run:  node helpers/gen-matchup-data.mjs [window]    (default 30 = 30 days)
//        options: --plan (count pages, then stop), --download (download, then stop),
//        --offline (cache only), --tiers=iron,bronze,... (default all six),
//        --max-age <days>, --cache <folder>, --out <folder>, --champs Pantheon:Top,...
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mainObject } from "./lolalytics-page.mjs";
import { matchupDir, assertPrivate, runesAndItems } from "./matchup/read-files.mjs";
import { LANE, slug, fetchPage, fetchStats, isFresh, extractUsable, throttled, rolePageUrl, vsPageUrl, cacheFile } from "./lolalytics-fetch.mjs";
import { sameLanePairs } from "./matchup-pairs.mjs";
import { extractPage, EXTRACT_EXT } from "./matchup/page-extract.mjs";
import { pairData, packChampion, BRACKET_OF } from "./matchup/pair-data.mjs";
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
const VALUED = new Set(["--max-age", "--out", "--tiers", "--cache", "--champs"]);
const positional = argv.filter((a, i) => !a.startsWith("--") && !VALUED.has(argv[i - 1]));
const WINDOW = positional[0] || "30";
const MAX_AGE_DAYS = Number(opt("--max-age", 7));
const OFFLINE = flag("--offline");
const TIERS = String(opt("--tiers", Object.keys(BRACKET_OF).join(","))).split(",").filter((t) => BRACKET_OF[t]);
const OUT = path.resolve(ROOT, opt("--out", matchupDir(ROOT)));
assertPrivate(ROOT, OUT);
const CACHE_ROOT = path.resolve(ROOT, opt("--cache", path.join(".scratch", "starts", "cache")));
const ROLES = ["Top", "Jungle", "Mid", "Bot", "Support"];
const MIN_ROLE = 1000; // games on the champion-role (all tiers) before its pairs are trusted
const MIN_PAGE = 20; // games in one tier before its matchup page is worth downloading

async function getPage(tier, kind, key, url, lane) {
  const gz = cacheFile(CACHE_ROOT, WINDOW, tier, kind, key);
  const ex = gz.replace(/\.html\.gz$/, EXTRACT_EXT[kind]);
  if (extractUsable(gz, ex, { maxAgeDays: MAX_AGE_DAYS, offline: OFFLINE })) {
    fetchStats.cached++;
    return JSON.parse(fs.readFileSync(ex, "utf8"));
  }
  const html = await fetchPage(url, gz, { maxAgeDays: MAX_AGE_DAYS, offline: OFFLINE, validate: (h) => !!mainObject(h)?.header });
  if (!html) return null;
  const t = extractPage(mainObject(html), lane);
  fs.writeFileSync(ex, JSON.stringify(t));
  return t;
}

/** The cached page's extract whatever its age, or null: the deciding step never downloads. */
function cachedOnly(tier, kind, key, lane) {
  const gz = cacheFile(CACHE_ROOT, WINDOW, tier, kind, key);
  const ex = gz.replace(/\.html\.gz$/, EXTRACT_EXT[kind]);
  if (fs.existsSync(ex)) return JSON.parse(fs.readFileSync(ex, "utf8"));
  if (!fs.existsSync(gz)) return null;
  const t = extractPage(mainObject(zlib.gunzipSync(fs.readFileSync(gz)).toString("utf8")), lane);
  fs.writeFileSync(ex, JSON.stringify(t));
  return t;
}

// ── The roster and the pairs ────────────────────────────────────────────────
const { CHAMPS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champs", "index.js")).href);
const { CHAMP_KEYS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "lcuData.js")).href);
const { NO_ULT } = await import(pathToFileURL(path.join(ROOT, "src", "data", "skillOrders.js")).href);
const { classOf } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champClasses.js")).href);
const DD_BY_KEY = Object.fromEntries(Object.entries(CHAMP_KEYS).map(([dd, k]) => [k, dd]));
const TREES = loadRuneTrees(ROOT);
const NAMES = await runeNamesById(ROOT);
const ver = fs.readFileSync(path.join(ROOT, "public", "ddragon", "version.txt"), "utf8").trim();

const roleKey = (r) => `${slug(r.dd)}_${LANE[r.role]}`;
const vsKey = ({ r, foe }) => `${roleKey(r)}_vs_${slug(foe)}`;
// Only the owner's champions: his pool and the ones he added for builds only, or
// --champs Pantheon:Top,Volibear:Jungle
const ALSO = ["Shyvana:Jungle", "Briar:Jungle"];
const { POOL } = await import(pathToFileURL(path.join(ROOT, "src", "data", "poolMatchups.js")).href);
const wanted = new Set(opt("--champs", "") ? opt("--champs", "").split(",") : [...POOL.map((p) => `${p.dd}:${p.role}`), ...ALSO]);
const roles = CHAMPS.flatMap((c) => ROLES.filter((r) => c.roles?.[r] && wanted.has(`${c.dd}:${r}`)).map((role) => ({ champ: c, dd: c.dd, role })));
if (roles.length !== wanted.size) { console.error(`unknown champion or role in: ${[...wanted].join(", ")}`); process.exit(2); }
const rolePages = {};
for (const tier of TIERS) {
  const rp = await throttled(roles, (r) =>
    getPage(tier, "role", roleKey(r), rolePageUrl(r.dd, r.role, tier, WINDOW), LANE[r.role]), `${tier} role pages`);
  roles.forEach((r, i) => { (rolePages[roleKey(r)] ||= {})[tier] = rp[i]?.header.lane === LANE[r.role] ? rp[i] : null; });
}
// The owner's lanes first, so a partial run is already useful to him.
const ROLE_ORDER = ["Top", "Mid", "Jungle", "Bot", "Support"];
const pairs = [...roles].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)).flatMap((r) => {
  const pages = rolePages[roleKey(r)];
  if (Object.values(pages).reduce((s, p) => s + (p?.header.n || 0), 0) < MIN_ROLE) return [];
  return sameLanePairs(pages, DD_BY_KEY, r.dd).map((foe) => ({ r, foe }));
});
// One job per tier where the two met often enough for the page to add anything.
const tiersOf = ({ r, foe }) => TIERS.filter((t) =>
  (rolePages[roleKey(r)][t]?.enemy || []).some(([cid, n]) => DD_BY_KEY[cid] === foe && n >= MIN_PAGE));
const vsPage = (p, tier) => getPage(tier, "vs", vsKey(p), vsPageUrl(p.r.dd, p.r.role, p.foe, tier, WINDOW), LANE[p.r.role]);
const jobs = pairs.flatMap((p) => tiersOf(p).map((tier) => ({ p, tier })));
console.error(`${pairs.length} pairs, ${jobs.length} matchup pages, tiers ${TIERS.join(", ")}`);

if (flag("--plan")) {
  let need = 0;
  for (const role of ROLE_ORDER) {
    const mine = jobs.filter((j) => j.p.r.role === role);
    const todo = mine.filter((j) => !isFresh(cacheFile(CACHE_ROOT, WINDOW, j.tier, "vs", vsKey(j.p)), MAX_AGE_DAYS)).length;
    console.log(`${role}: ${pairs.filter((p) => p.r.role === role).length} pairs, ${mine.length} pages, ${todo} to download`);
    need += todo;
  }
  console.log(`total ${jobs.length} matchup pages, ${need} to download`);
  process.exit(0);
}

// ── Download ────────────────────────────────────────────────────────────────
// Nothing is kept in memory: a hundred thousand extracts would not fit comfortably.
if (!OFFLINE) await throttled(jobs, async ({ p, tier }) => { await vsPage(p, tier); }, "matchup pages");
if (flag("--download")) {
  console.log(`pages: ${fetchStats.fetched} downloaded, ${fetchStats.cached} from cache, ${fetchStats.failed} failed`);
  process.exit(0);
}

// ── Decide and write ────────────────────────────────────────────────────────
// Riot's full item list for the bundled patch (the app's own copy has no prices or maps),
// cached beside the pages; gen-matchup-starts.mjs uses the same file.
const itemFile = path.join(CACHE_ROOT, `item-${ver}.json`);
if (!fs.existsSync(itemFile)) {
  const r = await fetch(`https://ddragon.leagueoflegends.com/cdn/${ver}/data/en_US/item.json`);
  if (!r.ok) { console.error(`item.json ${ver}: HTTP ${r.status}`); process.exit(2); }
  fs.writeFileSync(itemFile, await r.text());
}
const ITEMS = JSON.parse(fs.readFileSync(itemFile, "utf8")).data;
const byChamp = {};
let written = 0, done = 0;
for (const p of pairs) {
  if (++done % 500 === 0) console.error(`deciding ${done}/${pairs.length}`);
  const roleData = p.r.champ.roles[p.r.role].data || {};
  const staticPage = (roleData[classOf(p.foe)] || Object.values(roleData)[0] || {}).runes;
  if (!staticPage) continue;
  const vsByTier = {};
  for (const tier of tiersOf(p)) {
    const page = cachedOnly(tier, "vs", vsKey(p), LANE[p.r.role]);
    // lolalytics answers an unknown lane with another one: never mix lanes.
    if (page && page.header.lane === LANE[p.r.role] && page.header.vsLane === LANE[p.r.role]) vsByTier[tier] = page;
  }
  const d = pairData({ vsByTier, roleByTier: rolePages[roleKey(p.r)], staticPage, trees: TREES, runeNames: NAMES,
    items: ITEMS, role: p.r.role, noUlt: NO_ULT.has(p.r.dd) });
  if (!["low", "mid", "high"].some((b) => d.decided[b])) continue;
  (byChamp[p.r.dd] ||= {})[`${p.r.dd}|${p.r.role}|${p.foe}`] = d;
  written++;
}
const meta = { patch: ver.split(".").slice(0, 2).join("."), window: WINDOW, generated: new Date().toISOString().slice(0, 10) };
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".json") && !byChamp[f.slice(0, -5)]) fs.unlinkSync(path.join(OUT, f));
let bytes = 0;
for (const [dd, list] of Object.entries(byChamp)) {
  const body = JSON.stringify(runesAndItems(packChampion(list, ITEMS, meta)));
  fs.writeFileSync(path.join(OUT, `${dd}.json`), body);
  bytes += body.length;
}
console.log(`pages: ${fetchStats.fetched} downloaded, ${fetchStats.cached} from cache, ${fetchStats.failed} failed`);
console.log(`wrote ${written} of ${pairs.length} pairs, ${Object.keys(byChamp).length} champions, to ${path.relative(ROOT, OUT)} (${(bytes / 1048576).toFixed(1)} MB)`);
