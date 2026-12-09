import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOptions, MAIN_KEY, LANE_TEAM_KEY } from "../../src/data/buildOptions.js";

const ALTS = [
  { label: "Statikk Shiv first", tag: "alt" },
  { label: "Meme Build", tag: "meme", hint: "Full AP" },
  { label: "Heartsteel Tank", tag: "alt" },
  { label: "Spear Shot", tag: "off-meta" },
  { label: "Higher win rate", tag: "alt", generated: true },
];

test("build options without alts", () => {
  assert.deepEqual(buildOptions([], false, "Standard"), { tabs: [{ key: MAIN_KEY, label: "Standard" }], groups: [] });
  const withFoe = buildOptions([], true, "Standard");
  assert.deepEqual(withFoe.tabs.map((t) => t.label), ["Standard", "FRGE-Optimal"]);
  assert.equal(withFoe.tabs[1].key, LANE_TEAM_KEY);
  assert.deepEqual(withFoe.groups, []);
});
test("groups by tag, in Alt / Off-meta / Meme order, keeping each alternate's index as its key", () => {
  const { groups } = buildOptions(ALTS, true, "Standard");
  assert.deepEqual(groups.map((g) => g.label), ["Alt", "Off-meta", "Meme"]);
  assert.deepEqual(groups[0].items.map((i) => [i.key, i.label]), [["0", "Statikk Shiv first"], ["2", "Heartsteel Tank"], ["4", "Higher win rate"]]);
  assert.deepEqual(groups[1].items.map((i) => i.key), ["3"]);
  assert.deepEqual(groups[2].items.map((i) => [i.key, i.title]), [["1", "Full AP"]]);
});
test("the FRGE-Optimal tab carries a title only when one is given", () => {
  assert.equal(buildOptions([], true, "Standard", "Patch 26.23 data").tabs[1].title, "Patch 26.23 data");
  assert.equal("title" in buildOptions([], true, "Standard").tabs[1], false);
});
test("empty groups are left out", () => {
  assert.deepEqual(buildOptions([ALTS[1]], false, "Standard").groups.map((g) => g.label), ["Meme"]);
});
