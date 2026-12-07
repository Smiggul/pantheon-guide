import { test } from "node:test";
import assert from "node:assert/strict";
import { commandEntries, searchCommands } from "../../src/data/commandSearch.js";

const c = (id, display, ...lanes) => ({ id, display, dd: display, lanes });
const E = commandEntries([c("pantheon", "Pantheon", "Top", "Mid"), c("tryndamere", "Tryndamere", "Top", "Jungle")],
  [{ id: "tiers", label: "Tier list", words: "meta" }]);

test("a name, a lane word or a page", () => {
  assert.equal(searchCommands(E, "trynda")[0].champ.id, "tryndamere");
  assert.equal(searchCommands(E, "trynda jg")[0].lane, "Jungle");
  assert.equal(searchCommands(E, "tier")[0].kind, "page");
});
test("the search never offers a matchup: opponents are picked beside the champion", () => {
  assert.ok(searchCommands(E, "pantheon vs trynda").every((e) => e.kind !== "versus"));
});
