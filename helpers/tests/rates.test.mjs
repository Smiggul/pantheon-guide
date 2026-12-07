import { test } from "node:test";
import assert from "node:assert/strict";
import { combineRates } from "../matchup/rates.mjs";

const DD = { 1: "Annie", 2: "Olaf", 3: "Galio", 80: "Pantheon" };
// lolalytics row: [champion key, win rate, delta1, delta2, pick %, games]
const row = (k, wr, n) => [k, wr, 0, 0, 1, n];

test("tiers merge by games, hardest opponent first", () => {
  const out = combineRates([[row(1, 40, 100), row(2, 55, 1000)], [row(1, 50, 300)]], DD, "Pantheon");
  assert.deepEqual(out, [["Annie", 47.5, 400], ["Olaf", 55, 1000]]);
});
test("needs 200 games and 0.3% of the role's games", () => {
  assert.deepEqual(combineRates([[row(1, 40, 199), row(2, 50, 200)]], DD, "Pantheon"), [["Olaf", 50, 200]]);
  assert.deepEqual(combineRates([[row(1, 40, 250), row(2, 50, 99750)]], DD, "Pantheon"), [["Olaf", 50, 99750]]);
});
test("skips the mirror, unknown champions and broken rows", () => {
  const out = combineRates([[row(80, 50, 900), row(999, 50, 900), null, [3], [3, "x", 0, 0, 0, 900], row(3, 51, 900)], null], DD, "Pantheon");
  assert.deepEqual(out, [["Galio", 51, 900]]);
});
