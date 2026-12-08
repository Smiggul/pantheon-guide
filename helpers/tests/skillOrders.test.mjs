// The skill order belongs to the role: How to play once showed the champion's default on every role.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHAMPS } from "../../src/data/champs/index.js";
import { skillOrderOf } from "../../src/data/skillOrders.js";

test("a role's own skill order wins over the champion's default", () => {
  const pantheon = CHAMPS.find((c) => c.dd === "Pantheon");
  assert.deepEqual(skillOrderOf("Pantheon", pantheon.roles.Top), ["Q", "E", "W"]);
  assert.deepEqual(skillOrderOf("Pantheon", pantheon.roles.Support), ["Q", "W", "E"]);
});

test("no page reads the champion's default directly", () => {
  for (const f of fs.readdirSync(new URL("../../src/", import.meta.url)).filter((n) => n.endsWith(".jsx")))
    assert.doesNotMatch(fs.readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8"), /SKILL_MAX/, f);
});
