import { test } from "node:test";
import assert from "node:assert/strict";
import { assignRoles, laneOpponent, roleShares } from "../../src/data/laneOpponent.js";
import { CHAMP_POSITIONS } from "../../src/data/champPositions.js";
import { CHAMPS } from "../../src/data/champs/index.js";

// Riot lists Jax as Top or Jungle and Garen as Top only.
const TEAM = ["Jax", "Garen", "Ahri", "Jinx", "Thresh"];
const lanesOf = (dd) => { const c = CHAMPS.find((x) => x.dd === dd); return c.lanes || Object.keys(c.roles); };

test("every champion in the app has a main position from Riot", () => {
  const missing = CHAMPS.filter((c) => !CHAMP_POSITIONS[c.dd]?.length).map((c) => c.dd);
  assert.deepEqual(missing, []);
});
test("a Top main who is clearly their jungler is not taken for the Top laner", () => {
  assert.equal(laneOpponent(TEAM, "Top", lanesOf), "Garen");
  assert.equal(laneOpponent(TEAM, "Jungle", lanesOf), "Jax");
});
test("the order the enemies are listed in changes nothing, even when two fit a lane equally", () => {
  for (const team of [TEAM, ["Malphite", "Jax", "Ahri", "Jinx", "Thresh"], ["Darius", "Garen", "Ahri", "Jinx", "Thresh"]]) {
    const top = laneOpponent(team, "Top", lanesOf);
    for (let i = 1; i < team.length; i++) {
      const turned = [...team.slice(i), ...team.slice(0, i)];
      assert.equal(laneOpponent(turned, "Top", lanesOf), top);
      assert.equal(laneOpponent([...turned].reverse(), "Top", lanesOf), top);
      assert.equal(laneOpponent(turned, "Bot", lanesOf), "Jinx");
    }
  }
});
test("nobody in my lane yet: null", () => {
  assert.equal(laneOpponent(["Jinx"], "Top"), null);
  assert.equal(laneOpponent([], "Top"), null);
});
test("a champion Riot's list does not have yet falls back to its lanes in the app", () => {
  assert.deepEqual(assignRoles(["NewChamp"], () => ["Mid"]), ["Mid"]);
  assert.ok(roleShares("NewChamp", ["Mid"]).Mid > 0.9);
});
