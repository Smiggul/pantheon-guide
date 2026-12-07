import { test } from "node:test";
import assert from "node:assert/strict";
import { matchupImportKey, followsOpponentInGame } from "../../src/data/champSelectImport.js";

const base = { live: true, follow: true, busy: false, forged: false, optimal: true, champDd: "Pantheon", myDd: "Pantheon",
  role: "Top", foeDd: "Teemo", bracket: "low", enemies: ["Teemo"] };
const key = (o = {}) => matchupImportKey({ ...base, ...o });

test("imports once the opponent is known and the FRGE-Optimal build is the one selected", () => {
  assert.ok(key());
  assert.equal(key(), key({ enemies: ["Teemo"] }), "a poll without news is not a new import");
});
test("a new opponent, teammate, role, champion or rank is a new import", () => {
  const all = [key(), key({ foeDd: "Garen" }), key({ enemies: ["Teemo", "Zed"] }), key({ role: "Mid" }),
    key({ champDd: "Sett", myDd: "Sett" }), key({ bracket: "high" })];
  assert.equal(new Set(all).size, all.length);
  assert.equal(key({ enemies: ["Zed", "Teemo"] }), key({ enemies: ["Teemo", "Zed"] }), "the order they lock in does not matter");
});
test("never when it is not the player's live build", () => {
  for (const o of [{ live: false }, { follow: false }, { busy: true }, { forged: true }, { optimal: false }, { foeDd: null }, { myDd: "Sett" }, { myDd: null }])
    assert.equal(key(o), null, JSON.stringify(o));
});

const GAME = { imp: { champDd: "Pantheon", role: "Top", foe: "Teemo", alt: { tag: "laneTeam" } },
  champDd: "Pantheon", role: "Top", opponent: "Darius", buildFoe: "Darius", optimal: true };

test("in game, a changed opponent brings that matchup's build", () => {
  assert.equal(followsOpponentInGame(GAME), true);
  assert.equal(followsOpponentInGame({ ...GAME, imp: { ...GAME.imp, alt: null, foe: null } }), true); // imported before the opponent was known
});

test("in game, the imported build stays while the opponent is the one it was made for", () => {
  assert.equal(followsOpponentInGame({ ...GAME, opponent: "Teemo", buildFoe: "Teemo" }), false);
});

test("in game, the imported build stays without data, for another champion or role, or when picked by hand", () => {
  assert.equal(followsOpponentInGame({ ...GAME, optimal: false }), false);
  assert.equal(followsOpponentInGame({ ...GAME, champDd: "Jax" }), false);
  assert.equal(followsOpponentInGame({ ...GAME, role: "Mid" }), false);
  assert.equal(followsOpponentInGame({ ...GAME, buildFoe: "Teemo" }), false); // the build has not caught up yet
  assert.equal(followsOpponentInGame({ ...GAME, imp: { ...GAME.imp, alt: { tag: "meme" } } }), false);
  assert.equal(followsOpponentInGame({ ...GAME, imp: null }), false);
  assert.equal(followsOpponentInGame({ ...GAME, opponent: null }), false);
});
