// The app runs on Riot's data and our own builds: no other site's numbers (owner, 2026-12-07).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHAMPS } from "../../src/data/champs/index.js";
import { OTP_GUIDES } from "../../src/data/otpGuides.js";
import { buildItemSet } from "../../src/data/lcuExport.js";
import { gamePlan, bootsTimingOf, isBoots } from "../../src/data/gamePlan.js";
import { loadTiers } from "../../src/data/tiers.js";
import { RIOT_NOTICE } from "../../src/data/riotNotice.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const champ = (dd) => CHAMPS.find((c) => c.dd === dd);
const starts = (set) => set.blocks.filter((b) => /^Start/.test(b.type)).map((b) => b.type);
const itemSet = (dd, role, foe = null) => buildItemSet(dd, role, null, champ(dd).roles[role], null, foe && champ(foe));
const planOf = (dd, role) => gamePlan({ champ: champ(dd), roleName: role, roleData: champ(dd).roles[role] });

test("no text a player reads quotes a stats site or its numbers", () => {
  const bad = [];
  const walk = (v, at) => {
    if (typeof v === "string") { if (/lolalytics|op\.gg|u\.gg|mobalytics|emerald\+|win[ -]?rate|\bWR\b|% of games|\d+k games|most[ -](common|picked|popular|played)|meta page|on 26\.\d|games in (four|five|ten)/i.test(v)) bad.push(`${at}: ${v.slice(0, 90)}`); }
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  for (const c of CHAMPS) walk(c, c.dd);
  walk(OTP_GUIDES, "otp");
  assert.deepEqual(bad, []);
});
test("the collected files are gone", () => {
  for (const f of ["public/tiers.json", "public/data/matchup-rates.json", "src/data/matchupStarts.js", "src/data/bootsTiming.js",
    "src/data/laneCounters.js", "src/data/poolMatchups.js", "src/data/winrateAlts.js"]) assert.equal(fs.existsSync(path.join(ROOT, f)), false, f);
});
test("one start against a known opponent, the swaps without one", () => {
  assert.deepEqual(starts(itemSet("Pantheon", "Top", "Mordekaiser")), ["Start"]);
  assert.ok(starts(itemSet("Pantheon", "Top")).length > 1);
  assert.deepEqual(starts(itemSet("Thresh", "Support")), ["Start"]);
});
test("boots come first only where our own build puts them first", () => {
  assert.equal(bootsTimingOf("Garen", "Top", champ("Garen").roles.Top.corePath).first, true);
  assert.equal(bootsTimingOf("Pantheon", "Top", champ("Pantheon").roles.Top.corePath).first, false);
  assert.ok(isBoots(planOf("Garen", "Top").phases[0].items[0].name));
});
test("a build without boots takes the first pair we list for it", () => {
  assert.equal(planOf("Draven", "Bot").boots.name, "Gluttonous Greaves");
  assert.equal(planOf("Ezreal", "Bot").boots.name, "Ionian Boots of Lucidity");
});
test("Yuumi buys no boots", () => {
  assert.equal(planOf("Yuumi", "Support").boots, null);
});
test("Riot's notice, word for word", () => {
  assert.equal(RIOT_NOTICE, "FRGE.GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.");
  assert.ok(fs.readFileSync(path.join(ROOT, "README.md"), "utf8").includes(RIOT_NOTICE));
});
test("only a tier list made from Riot's API is shown", async () => {
  const from = (body, ok = true) => loadTiers(async () => ({ ok, json: async () => body }));
  assert.equal(await from({ brackets: {}, source: "OP.GG" }), null);
  assert.equal(await from({}, false), null);
  assert.equal(await loadTiers(async () => { throw new Error("offline"); }), null);
  assert.ok(await from({ brackets: { all: {} }, source: "Riot API" }));
});
