import { test } from "node:test";
import assert from "node:assert/strict";
import { buildExport, itemId } from "../../src/data/lcuExport.js";
import { CHAMPS } from "../../src/data/champs/index.js";

const C = (dd) => CHAMPS.find((c) => c.dd === dd);
const VOLI = C("Volibear"), TEEMO = C("Teemo");
const block = (exp, title) => exp.itemSet.blocks.find((b) => b.type.startsWith(title))?.items.map((i) => i.id);
const ids = (...names) => names.map((n) => String(itemId(n)));
const AP_START = ids("Doran's Ring", "Health Potion", "Stealth Ward");
const AP_BACK = ids("Dark Seal", "Boots", "Aether Wisp", "Control Ward");
// The FRGE-Optimal build as laneTeamBuild.js hands it over.
const optimal = (corePath, start) => ({ label: "FRGE-Optimal", tag: "laneTeam", fromMatchup: true, corePath, start,
  runes: VOLI.altBuilds.Top[0].runes });
const voli = (alt, mode = "behind", role = "Top", foe = TEEMO) => buildExport(VOLI, role, "SPECIALIST", alt, null, null, foe, { mode });

test("Volibear opening with Statikk Shiv starts and backs as a caster, never with a Long Sword", () => {
  const e = voli(optimal("Statikk Shiv  ›  Mercury's Treads  ›  Hextech Gunblade  ›  Terminus", ["Doran's Blade", "Health Potion"]));
  assert.deepEqual(block(e, "Start"), AP_START);
  assert.deepEqual(block(e, "First back"), AP_BACK);
});
test("the High damage alternate and the Ahead build get the same start and first back", () => {
  const alt = VOLI.altBuilds.Top.find((a) => a.label === "High damage");
  for (const e of [voli(alt), voli(null, "ahead"), voli(alt, "behind", "Top", null)]) {
    assert.deepEqual(block(e, "Start"), AP_START);
    assert.deepEqual(block(e, "First back"), AP_BACK);
  }
});
test("a defensive start picked for the matchup stays", () => {
  const e = voli(optimal("Statikk Shiv  ›  Hextech Gunblade", ["Doran's Shield", "Health Potion"]));
  assert.deepEqual(block(e, "Start"), ids("Doran's Shield", "Health Potion", "Stealth Ward"));
});
test("other Volibear openings, his jungle start and other champions are unchanged", () => {
  const dusk = voli(optimal("Dusk and Dawn  ›  Navori Flickerblade", ["Doran's Blade", "Health Potion"]));
  assert.deepEqual(block(dusk, "Start"), ids("Doran's Blade", "Health Potion", "Stealth Ward"));
  assert.deepEqual(block(dusk, "First back"), ids("Sheen", "Long Sword", "Boots", "Control Ward"));
  const jungle = voli(optimal("Statikk Shiv  ›  Navori Flickerblade", null), "behind", "Jungle");
  assert.ok(block(jungle, "Jungle pet"));
  assert.equal(block(jungle, "Start"), undefined);
  const jinx = C("Jinx");
  const e = buildExport(jinx, "Bot", "MARKSMAN", { label: "x", corePath: "Statikk Shiv  ›  Infinity Edge", runes: jinx.altBuilds?.Bot?.[0]?.runes || {} }, null, null, TEEMO, {});
  assert.deepEqual(block(e, "First back"), ids("Aether Wisp", "Long Sword", "Boots", "Control Ward"));
});
