import { test } from "node:test";
import assert from "node:assert/strict";
import { laneTeamBuild, PLAN_LINE } from "../../src/data/laneTeamBuild.js";
import { gamePlan, isBoots } from "../../src/data/gamePlan.js";
import { buildExport } from "../../src/data/lcuExport.js";
import { CHAMPS } from "../../src/data/champs/index.js";
import { DDRAGON_VERSION } from "../../src/data/lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");
const C = (dd) => CHAMPS.find((c) => c.dd === dd);
const VOLI = C("Volibear"), FIORA = C("Fiora"), IRELIA = C("Irelia"), KAYLE = C("Kayle");
// Emerald+ matchup data (30 days to 2026-10-22), slots 1-3: [id, wr, games, minute].
const pair = (slots, verdict, turnMinute) => ({ runes: { low: "mid", mid: "high", high: null },
  items: { low: "mid", mid: "high", high: slots.map((ids) => ids.map((id) => [id, 0.5, 500, 12])) },
  scaling: { low: "mid", mid: "high", high: verdict ? { verdict, turnMinute } : null } });
const DATA = { patch: PATCH, itemNames: { 2510: "Dusk and Dawn", 3087: "Statikk Shiv", 6675: "Navori Flickerblade", 3065: "Spirit Visage",
  3153: "Blade of The Ruined King", 3181: "Hullbreaker", 6672: "Kraken Slayer", 3115: "Nashor's Tooth", 3089: "Rabadon's Deathcap" },
pairs: {
  "Volibear|Top|Fiora": pair([[2510, 3087], [6675, 2510], [3065]], "fade", 35),
  "Irelia|Top|Kayle": pair([[3153], [3181], [6672]], "fade", 30),
  "Kayle|Top|Irelia": pair([[3115], [2510], [3089]], "outscale", 35),
  "Volibear|Top|Garen": pair([[2510], [6675], [3065]], "even", null),
} };
const args = (champ, foe, extra = {}) => ({ champ, role: "Top", foe, enemies: [], mode: "behind", bracket: "high", data: DATA, enemyClass: "SKIRMISHER", ...extra });
const split = (p) => p.split("›").map((s) => s.trim());

test("fade puts damage first", () => {
  const b = laneTeamBuild(args(VOLI, FIORA));
  assert.equal(b.label, "FRGE-Optimal");
  assert.equal(b.verdict, "fade");
  assert.equal(b.turnMinute, 35);
  assert.equal(b.mode, "ahead"); // gamePlan's damage-first order, defensive answers last
  assert.equal(b.planLine, PLAN_LINE.fade);
  assert.deepEqual(split(b.corePath).slice(0, 3), ["Dusk and Dawn", "Navori Flickerblade", "Spirit Visage"]);
});
test("an item that leads two slots is bought once, and the second slot gives its next pick", () => {
  const data = { ...DATA, pairs: { "Volibear|Top|Fiora": pair([[3087, 2510], [3087, 6675], [6675, 3065]], "fade", 35) } };
  const b = laneTeamBuild(args(VOLI, FIORA, { data }));
  assert.deepEqual(split(b.corePath).filter((n) => !isBoots(n)).slice(0, 3), ["Statikk Shiv", "Navori Flickerblade", "Spirit Visage"]);
});
test("outscale puts lane answers first", () => {
  const b = laneTeamBuild(args(KAYLE, IRELIA, { mode: "ahead" }));
  assert.equal(b.verdict, "outscale");
  assert.equal(b.mode, "behind"); // gamePlan's survive-first order
  assert.equal(b.planLine, PLAN_LINE.outscale);
  assert.equal(split(b.corePath)[0], "Nashor's Tooth");
});
test("even matches the game plan", () => {
  const b = laneTeamBuild(args(VOLI, C("Garen"), { mode: "ahead" }));
  assert.equal(b.verdict, "even");
  assert.equal(b.mode, "ahead");
  assert.equal(b.planLine, null);
});
test("a team damage lean of 4+ pulls its answer into mid game", () => {
  const enemies = ["Fiora", "Zed", "Jinx", "LeeSin", "Draven"]; // 5 AD
  const b = laneTeamBuild(args(VOLI, FIORA, { enemies }));
  const plan = gamePlan({ champ: VOLI, roleName: "Top", roleData: { ...VOLI.roles.Top, corePath: b.corePath, corePathAhead: undefined }, enemyClass: "SKIRMISHER",
    mode: b.mode, foe: FIORA, enemies, page: b.runes });
  const early = plan.phases.filter((p) => p.key !== "late").flatMap((p) => p.items.map((i) => i.name));
  assert.ok(b.leanAnswer, "an armor answer was chosen");
  assert.ok(early.includes(b.leanAnswer), `${b.leanAnswer} in lane or mid game (${early.join(", ")})`);
});
test("no build without matchup data for the pair (the app stays as today)", () => {
  assert.equal(laneTeamBuild(args(VOLI, FIORA, { data: null })), null, "no data file");
  assert.equal(laneTeamBuild(args(VOLI, C("Teemo"))), null, "pair not in the data");
  assert.equal(laneTeamBuild(args(VOLI, null)), null, "no opponent");
});
test("live enemies only while in champ select or in game", async () => {
  const { liveEnemies } = await import("../../src/data/laneTeamBuild.js");
  const dds = ["Zed", "Jinx"];
  assert.deepEqual(liveEnemies({ csState: { active: true }, csFrozen: null, enemies: dds }), dds);
  assert.deepEqual(liveEnemies({ csState: { active: false, reason: "not-in-select" }, csFrozen: { active: true }, enemies: dds }), dds, "in game");
  assert.deepEqual(liveEnemies({ csState: { active: false, reason: "not-in-select" }, csFrozen: null, enemies: dds }), [], "after the game");
  assert.deepEqual(liveEnemies({ csState: { active: false, reason: "no-client" }, csFrozen: { active: true }, enemies: dds }), [], "client closed");
  assert.deepEqual(liveEnemies({ csState: null, csFrozen: null, enemies: dds }), []);
});
test("titles within 24 chars", () => {
  for (const [champ, foe] of [[VOLI, FIORA], [IRELIA, KAYLE], [KAYLE, IRELIA]]) {
    for (const mode of ["behind", "ahead"]) {
      const b = laneTeamBuild(args(champ, foe, { mode, enemies: ["Zed", "Jinx", "LeeSin", "Draven"] }));
      const exp = buildExport(champ, "Top", "SKIRMISHER", b, b.runes, null, foe, { mode: b.mode, enemies: ["Zed", "Jinx", "LeeSin", "Draven"] });
      assert.ok(exp.runeValid, `${champ.dd} runes valid`);
      for (const blk of exp.itemSet.blocks) assert.ok(blk.type.length <= 24, `"${blk.type}"`);
    }
  }
});
test("the rune page reaches the client as \"FRGE-Optimal <champion>\"", () => {
  const b = laneTeamBuild(args(VOLI, FIORA));
  const exp = buildExport(VOLI, "Top", "SKIRMISHER", b, b.runes, null, FIORA, { mode: b.mode });
  assert.equal(exp.runePage.name, "FRGE-Optimal Volibear");
  assert.ok(exp.itemSet.title.startsWith("FRGE.GG"), "item sets keep the prefix main.cjs replaces by");
});
