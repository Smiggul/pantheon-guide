import { test } from "node:test";
import assert from "node:assert/strict";
import { matchupImportKey } from "../../src/data/champSelectImport.js";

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
