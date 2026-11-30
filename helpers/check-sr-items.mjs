// ─────────────────────────────────────────────────────────────────────────────
//  check-sr-items.mjs — is every item the app recommends actually sold on
//  Summoner's Rift?
//
//  Every other check (patch-diff, champion-validator, the export lookup) asks
//  whether an item NAME exists in Data Dragon. That is not the same question.
//  Duskblade of Draktharr exists — as an Arena item — so it passed all of them
//  while being impossible to buy on the Rift, and sat in a Volibear Top alternate
//  and 42 situational slots. Vigilant Wardstone, removed from the game outright
//  (it is on no map at all), was recommended 50 times the same way.
//
//  This reads Riot's FULL item.json for the bundled version (the project's own
//  public copy is slimmed and drops `maps`) and accepts a name only if some id
//  with that name is available on map 11. Quest upgrades that are earned rather
//  than bought (support items) are on map 11 but not purchasable; they pass.
//
//  It also checks that every name resolves in lcuData's ITEM_IDS, without which
//  the client export drops the item silently.
//
//  Run:  node helpers/check-sr-items.mjs        (exit 1 on any problem)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ver = fs.readFileSync(path.join(ROOT, "public", "ddragon", "version.txt"), "utf8").trim();
const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${ver}/data/en_US/item.json`);
if (!res.ok) { console.error(`check-sr-items: could not fetch item.json for ${ver} (${res.status})`); process.exit(2); }
const items = (await res.json()).data;

// name -> { onRift, anywhere }
// inShop: some Rift id is in the store, or is earned (a specialRecipe: support
// quest upgrades, Seraph's Embrace). Opportunity, Chemtech Putrifier and Demonic
// Embrace stayed on map 11 with inStore false after Riot took them out of the
// shop, and passed this check until 2026-11-01.
const byName = new Map();
for (const it of Object.values(items)) {
  const e = byName.get(it.name) || { onRift: false, inShop: false, modes: new Set() };
  if (it.maps?.["11"]) e.onRift = true;
  if (it.maps?.["11"] && (it.inStore !== false || it.specialRecipe)) e.inShop = true;
  for (const [m, on] of Object.entries(it.maps || {})) if (on) e.modes.add(m);
  byName.set(it.name, e);
}

const { CHAMPS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "champs", "index.js")).href);
const split = (p) => String(p || "").split("›").map((s) => s.trim()).filter(Boolean);

// item name -> Set of places it is recommended
const uses = new Map();
const note = (name, where) => {
  if (!name) return;
  if (!uses.has(name)) uses.set(name, new Set());
  uses.get(name).add(where);
};

for (const c of CHAMPS) {
  for (const [role, r] of Object.entries(c.roles || {})) {
    const at = `${c.dd} ${role}`;
    split(r.corePath).forEach((n) => note(n, `${at} core`));
    split(r.corePathAhead).forEach((n) => note(n, `${at} core (ahead)`));
    (r.sideItems || []).forEach((n) => note(n, `${at} side`));
    for (const [cls, v] of Object.entries(r.data || {})) {
      for (const k of ["ahead", "behind"]) (v[k] || []).forEach((e) => note(e?.name, `${at} ${cls}`));
    }
  }
  for (const [role, alts] of Object.entries(c.altBuilds || {})) {
    for (const a of alts) {
      const at = `${c.dd} ${role} alt "${a.label}"`;
      split(a.corePath).forEach((n) => note(n, `${at} core`));
      (a.sideItems || []).forEach((n) => note(n, `${at} side`));
    }
  }
}

// The data-driven lane starts (matchupStarts.js) are exported as well.
const { START_SETS, MATCHUP_STARTS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "matchupStarts.js")).href);
START_SETS.forEach((set, i) => {
  const at = Object.entries(MATCHUP_STARTS).find(([, r]) =>
    r.own.some(([s]) => s === i) || Object.values(r.vs).some(([s]) => s === i))?.[0] || "unused";
  for (const n of set) note(Array.isArray(n) ? n[0] : n, `start set ${i} (${at})`);
});

// The matchup data's items (gen:matchups) reach the "Vs lane & team" build's item set.
const matchupFile = path.join(ROOT, "public", "data", "matchup-data.json");
if (fs.existsSync(matchupFile)) {
  const { itemNames } = JSON.parse(fs.readFileSync(matchupFile, "utf8"));
  for (const [id, n] of Object.entries(itemNames || {})) note(n, `matchup data item ${id}`);
}

// The client export resolves names through lcuData's ITEM_IDS, which
// gen-lcu-data only fills with names the roster used WHEN IT LAST RAN. A newly
// recommended item (Yun Tal Wildarrows, on 26.20) passes every other check and
// is then silently dropped from the exported item set.
const { ITEM_IDS } = await import(pathToFileURL(path.join(ROOT, "src", "data", "lcuData.js")).href);

const notOnRift = [], unknown = [], noExportId = [];
for (const [name, where] of uses) {
  const e = byName.get(name);
  if (!e) unknown.push([name, where]);
  else if (!e.onRift) notOnRift.push([name, where, [...e.modes].join(",") || "none"]);
  else if (!e.inShop) notOnRift.push([name, where, "11, but no longer in the shop"]);
  else if (ITEM_IDS[name.toLowerCase()] == null) noExportId.push([name, where]);
}

// The ID sent must be the Rift version too, not just the name. Several items
// share a name across modes: "Stealth Ward" is both 2056 (another mode's ward,
// a green eye) and 3340 (the Rift trinket). The name check above passed while
// every exported set carried 2056 (found 2026-10-22, with Bloodletter's Curse
// 4010 vs 8010 and Gargoyle Stoneplate 3193 vs 663193). This covers every
// exported id, including starters and wards the roster data never names.
const wrongId = [];
for (const [name, id] of Object.entries(ITEM_IDS)) {
  if (items[id]?.maps?.["11"]) continue;
  const rift = Object.entries(items).filter(([, it]) => it.name.toLowerCase() === name && it.maps?.["11"]).map(([i]) => i);
  wrongId.push([name, new Set([`exports ${id}, Rift version ${rift.join("/") || "none"}`])]);
}

const show = (list, head, extra) => {
  if (!list.length) return;
  console.log(`\n${head}`);
  for (const [name, where, modes] of list.sort((a, b) => b[1].size - a[1].size)) {
    const w = [...where];
    console.log(`  ${name}${extra ? ` (maps: ${modes})` : ""} — ${w.length} use${w.length > 1 ? "s" : ""}: ` +
      w.slice(0, 6).join("; ") + (w.length > 6 ? `; +${w.length - 6} more` : ""));
  }
};

console.log(`check-sr-items: ${uses.size} distinct item names across the roster, Data Dragon ${ver}`);
show(notOnRift, "NOT sold on Summoner's Rift:", true);
show(unknown, "Not an item at all (typo or removed):", false);
show(noExportId, "No client export id (run: node helpers/gen-lcu-data.mjs):", false);
show(wrongId, "Exported id is not the Summoner's Rift item (fix gen-lcu-data's id choice):", false);
if (notOnRift.length || unknown.length || noExportId.length || wrongId.length) process.exit(1);
console.log("  every recommended item is available on the Rift, and every exported id is the Rift version");
