// ─────────────────────────────────────────────────────────────────────────────
//  audit-alternates.mjs: keep or remove each alternate build (report-only).
//  The rule is helpers/matchup/audit-alt.mjs: meme, off-meta creator, or a
//  different keystone / first item that is viable in the Emerald+ role data
//  (5%+ of games, or within 1 point of the main build's win rate).
//  Role data: the cached lolalytics role pages (.scratch/starts/cache/<window>/role/,
//  written by gen:starts / gen:matchups). Nothing is downloaded.
//  Run:  node helpers/audit-alternates.mjs [window]   -> stdout + .scratch/alt-audit.md
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mainObject } from "./lolalytics-page.mjs";
import { LANE, slug, cacheFile } from "./lolalytics-fetch.mjs";
import { auditAlt } from "./matchup/audit-alt.mjs";
import { runeNamesById } from "./matchup/rune-legality.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WINDOW = process.argv[2] || "30";
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { CHAMPS } = await imp("src/data/champs/index.js");
const { isBoots } = await imp("src/data/gamePlan.js");
const RUNE_NAME = await runeNamesById(ROOT);
const ITEMS = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "ddragon", "data", "item.json"), "utf8")).data || {};
const CACHE_ROOT = path.join(ROOT, ".scratch", "starts", "cache");

function rolePage(dd, role) {
  const gz = cacheFile(CACHE_ROOT, WINDOW, "emerald_plus", "role", `${slug(dd)}_${LANE[role]}`);
  try {
    const ex = gz.replace(/\.html\.gz$/, ".matchup.json");
    const m = fs.existsSync(ex) ? JSON.parse(fs.readFileSync(ex, "utf8")) : mainObject(zlib.gunzipSync(fs.readFileSync(gz)).toString("utf8"));
    if (!m?.runes?.stats) return null;
    const keystones = {};
    for (const [id, uses] of Object.entries(m.runes.stats)) if (RUNE_NAME[id] && uses?.[0]) keystones[RUNE_NAME[id]] = uses[0];
    const table = (rows) => Object.fromEntries((rows || []).filter(([id]) => ITEMS[id]?.name).map(([id, wr, pick, n]) => [ITEMS[id].name, [wr, pick, n]]));
    return { keystones, item1: table(m.item1), item2: table(m.item2) };
  } catch {
    return null;
  }
}
// Supports open with their quest item, so their first real item is the next one, and
// lolalytics lists it in the item 2 table.
const QUEST = new Set(["Bloodsong", "Celestial Opposition", "Dream Maker", "Solstice Sleigh", "Zaz'Zak's Realmspike",
  "World Atlas", "Runic Compass", "Bounty of Worlds"]);
const firstItem = (corePath) => String(corePath || "").split("›").map((s) => s.trim()).find((n) => n && !isBoots(n) && !QUEST.has(n)) || null;
const opensWithQuest = (corePath) => QUEST.has(String(corePath || "").split("›")[0].trim());

const rows = [];
for (const c of CHAMPS) {
  for (const [role, alts] of Object.entries(c.altBuilds || {})) {
    const r = c.roles?.[role];
    if (!r) continue;
    const mainRunes = Object.values(r.data || {})[0]?.runes || {};
    const main = { keystone: mainRunes.keystone, firstItem: firstItem(r.corePath) };
    const raw = rolePage(c.dd, role);
    const page = raw && { keystones: raw.keystones, item1: opensWithQuest(r.corePath) ? raw.item2 : raw.item1 };
    for (const a of alts) {
      const v = auditAlt({ keystone: a.runes?.keystone, firstItem: firstItem(a.corePath), tag: a.tag, generated: a.generated }, main, page);
      rows.push({ champ: c.dd, role, label: a.label, ...v });
    }
  }
}
const line = (x) => `${x.keep ? "keep  " : "remove"}  ${x.champ} ${x.role} "${x.label}"  ${x.reason}`;
for (const x of rows) console.log(line(x));
const removed = rows.filter((x) => !x.keep);
console.log(`\n${rows.length} alternates: ${rows.length - removed.length} keep, ${removed.length} remove`);
const md = [`# Alternate audit (${new Date().toISOString().slice(0, 10)}, window ${WINDOW})`, "",
  `${rows.length} alternates: ${rows.length - removed.length} keep, ${removed.length} remove.`, "",
  "## Remove", "", ...removed.map((x) => `- ${x.champ} ${x.role} "${x.label}": ${x.reason}`), "",
  "## Keep", "", ...rows.filter((x) => x.keep).map((x) => `- ${x.champ} ${x.role} "${x.label}": ${x.reason}`), ""].join("\n");
fs.writeFileSync(path.join(ROOT, ".scratch", "alt-audit.md"), md);
