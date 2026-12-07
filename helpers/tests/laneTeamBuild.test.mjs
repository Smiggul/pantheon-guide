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
// Matchup data as the generator writes it: five items in buying order, then the rest.
const ITEMS = { 2510: "Dusk and Dawn", 3087: "Statikk Shiv", 6675: "Navori Flickerblade", 3065: "Spirit Visage", 3053: "Sterak's Gage",
  3153: "Blade of The Ruined King", 3181: "Hullbreaker", 6672: "Kraken Slayer", 3115: "Nashor's Tooth", 3089: "Rabadon's Deathcap",
  3036: "Lord Dominik's Regards", 3071: "Black Cleaver", 6333: "Death's Dance", 3742: "Dead Man's Plate", 3139: "Mercurial Scimitar",
  3158: "Ionian Boots of Lucidity", 3047: "Plated Steelcaps", 1036: "Long Sword", 2031: "Refillable Potion", 2003: "Health Potion",
  1102: "Gustwalker Hatchling", 3865: "World Atlas", 3869: "Celestial Opposition", 3190: "Locket of the Iron Solari", 3109: "Knight's Vow", 3050: "Zeke's Convergence" };
const all = (v) => ({ low: "mid", mid: "high", high: v });
const pair = (path, verdict, turnMinute, o = {}) => ({ runes: all(null), path: all(path), boots: all(o.boots ?? null), start: all(o.start ?? null),
  spells: all(o.spells ?? null), skill: all(o.skill ?? null), quest: all(o.quest ?? null), scaling: all(verdict ? { verdict, turnMinute } : null) });
const DATA = { patch: PATCH, items: ITEMS, pages: [], pairs: {
  "Volibear|Top|Fiora": pair([2510, 6675, 3065, 3742, 3053], "fade", 35,
    { boots: 3158, start: "1036_2031", spells: ["Flash", "Ghost"], skill: "WQE|WQEWWRWQWQRQQEEREE" }),
  "Irelia|Top|Kayle": pair([3153, 3181, 6672], "fade", 30),
  "Kayle|Top|Irelia": pair([3115, 2510, 3089], "outscale", 35),
  "Volibear|Top|Garen": pair([2510, 6675, 3065], "even", null),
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
  assert.deepEqual(split(b.corePath).filter((n) => !isBoots(n)), ["Dusk and Dawn", "Navori Flickerblade", "Spirit Visage"]);
});
test("the whole build follows the matchup: boots, start, spells, skills and items 4 and 5", () => {
  const b = laneTeamBuild(args(VOLI, FIORA));
  assert.deepEqual(split(b.corePath), ["Dusk and Dawn", "Ionian Boots of Lucidity", "Navori Flickerblade", "Spirit Visage"]);
  assert.deepEqual(b.flexItems, ["Dead Man's Plate", "Sterak's Gage"]);
  assert.deepEqual(b.spells, ["Flash", "Ghost"]);
  assert.deepEqual(b.skillOrder, ["W", "Q", "E"]);
  assert.equal(b.skillSequence.join(""), "WQEWWRWQWQRQQEEREE");
  assert.deepEqual(b.start, ["Long Sword", "Refillable Potion"]);
  const exp = buildExport(VOLI, "Top", "SKIRMISHER", b, b.runes, null, FIORA, { mode: b.mode });
  const start = exp.itemSet.blocks.find((x) => x.type === "Start vs Fiora");
  assert.deepEqual(start.items.map((i) => i.id).slice(0, 2), ["1036", "2031"]);
  const bought = exp.notes.plan.phases.flatMap((x) => x.items.map((i) => i.name));
  assert.deepEqual(bought, ["Dusk and Dawn", "Ionian Boots of Lucidity", "Navori Flickerblade", "Spirit Visage", "Dead Man's Plate", "Sterak's Gage"],
    "the matchup's own order, with no generic lane swaps");
});
test("a part the data does not cover keeps the champion's own", () => {
  const b = laneTeamBuild(args(VOLI, C("Garen")));
  assert.equal(b.spells, undefined);
  assert.equal(b.skillOrder, undefined);
  assert.equal(b.skillSequence, undefined);
  assert.equal(b.start, null);
  assert.equal(new Set([...split(b.corePath), ...b.flexItems].filter((n) => !isBoots(n))).size, 5, "filled up to five items");
  assert.ok(planOf(VOLI, b, C("Garen"), []).some((i) => isBoots(i.name)), "the champion's usual boots");
});
test("an order without a sequence derives one, never the role's pinned one", () => {
  const data = { ...DATA, pairs: { "Pantheon|Top|Fiora": pair([6333, 3071, 3053], null, null, { skill: "WQE|" }) } };
  const b = laneTeamBuild(args(C("Pantheon"), FIORA, { data }));
  assert.equal(b.skillSequence.length, 18);
  assert.equal(b.skillSequence.filter((k) => k === "W").length, 5);
  assert.ok(b.skillSequence.indexOf("W") === 0, "W first");
});
const planOf = (champ, b, foe, enemies, role = "Top") => buildExport(champ, role, "SKIRMISHER", b, b.runes, null, foe, { mode: b.mode, enemies })
  .notes.plan.phases.flatMap((x) => x.items);
test("the team's answers take items 4 and 5, never items 1 to 3", () => {
  const b = laneTeamBuild(args(VOLI, FIORA, { enemies: ["Fiora", "Soraka", "Zed"] }));
  const items = planOf(VOLI, b, FIORA, ["Fiora", "Soraka", "Zed"]);
  const names = items.map((i) => i.name);
  for (const n of ["Dusk and Dawn", "Navori Flickerblade", "Spirit Visage"]) assert.ok(names.includes(n), n);
  assert.ok(items.some((i) => i.tag === "team"), names.join(", "));
  assert.ok(names.filter((n) => !/Calling|Orb|Vest/.test(n)).length <= 7);
});
test("nothing in the build clashes, whatever the team", async () => {
  const { itemsClash } = await import("../../src/data/itemGroups.js");
  const data = { ...DATA, pairs: { "Jinx|Bot|Caitlyn": pair([6672, 3087, 3036, 3139, 3153], "even", null) } };
  const jinx = C("Jinx"), cait = C("Caitlyn"), enemies = ["Caitlyn", "Soraka", "DrMundo", "Ornn", "Zed"];
  const b = laneTeamBuild({ ...args(jinx, cait, { data, enemies }), role: "Bot" });
  const names = planOf(jinx, b, cait, enemies, "Bot").map((i) => i.name);
  for (const x of names) for (const y of names) assert.ok(!itemsClash(x, y), `${x} + ${y}`);
  assert.ok(names.includes("Lord Dominik's Regards"));
});
test("behind, only armor or magic resist comes before item 3 (no third-item Guardian Angel)", () => {
  const data = { ...DATA, pairs: { "Jinx|Bot|Caitlyn": pair([6672, 3087, 3153, 3036, 3139], "outscale", 30) } };
  const jinx = C("Jinx"), cait = C("Caitlyn"), enemies = ["Caitlyn", "Zed", "Khazix"];
  const b = laneTeamBuild({ ...args(jinx, cait, { data, enemies }), role: "Bot" });
  assert.equal(b.mode, "behind");
  const names = planOf(jinx, b, cait, enemies, "Bot").map((i) => i.name);
  const ga = names.indexOf("Guardian Angel"), third = names.indexOf("Blade of The Ruined King");
  assert.ok(ga > third, names.join(", "));
});
test("Situational offers nothing the build rules out", async () => {
  const { itemsClash } = await import("../../src/data/itemGroups.js");
  const data = { ...DATA, pairs: { "Pantheon|Top|Teemo": pair([3071, 6333, 3053, 3742, 3153], null, null) } };
  const b = laneTeamBuild(args({ ...C("Pantheon") }, C("Teemo"), { data }));
  b.sideItems = ["Serylda's Grudge", "Edge of Night"];
  const exp = buildExport(C("Pantheon"), "Top", "SPECIALIST", b, b.runes, null, C("Teemo"), { mode: b.mode });
  const { ITEM_IDS } = await import("../../src/data/lcuData.js");
  const nameOf = Object.fromEntries(Object.entries(ITEM_IDS).map(([n, id]) => [id, n]));
  const side = exp.itemSet.blocks.find((x) => x.type === "Situational").items.map((i) => nameOf[i.id]);
  assert.ok(side.includes("edge of night"));
  assert.ok(!side.includes("serylda's grudge"), side.join(", "));
  assert.equal(itemsClash("Serylda's Grudge", "Black Cleaver"), true);
});
test("junglers take the data's pet, supports its quest item and start", () => {
  const data = { ...DATA, pairs: { "Volibear|Jungle|LeeSin": pair([2510, 6675, 3065], null, null, { start: "1102_2003" }),
    "Leona|Support|Nautilus": pair([3190, 3109, 3050], null, null, { start: "3865_2003_2003", quest: 3869 }) } };
  const j = laneTeamBuild({ ...args(VOLI, C("LeeSin"), { data }), role: "Jungle" });
  assert.equal(j.pet, "Gustwalker Hatchling");
  const leona = C("Leona"), naut = C("Nautilus");
  const s = laneTeamBuild({ ...args(leona, naut, { data }), role: "Support" });
  const exp = buildExport(leona, "Support", "VANGUARD", s, s.runes, null, naut, { mode: s.mode });
  assert.equal(exp.itemSet.blocks.find((x) => x.type === "Support item").items[0].id, "3869");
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

test("boots open the build where the champion's own build opens with them", () => {
  const data = { ...DATA, pairs: { "Garen|Top|Fiora": pair([3071, 6333, 3742], null, null, { boots: 3047 }) } };
  const b = laneTeamBuild(args(C("Garen"), FIORA, { data }));
  assert.deepEqual(split(b.corePath).slice(0, 2), ["Plated Steelcaps", "Black Cleaver"]);
});
