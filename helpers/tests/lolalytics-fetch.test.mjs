import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fetchPage, rolePageUrl, vsPageUrl, cacheFile } from "../lolalytics-fetch.mjs";
import { selectPairs } from "../matchup-pairs.mjs";

test("role and matchup urls carry lane, tier and window", () => {
  assert.equal(rolePageUrl("MonkeyKing", "Top", "gold", "30"),
    "https://lolalytics.com/lol/wukong/build/?lane=top&tier=gold&patch=30");
  assert.equal(vsPageUrl("Volibear", "Top", "Fiora", "emerald_plus", "30"),
    "https://lolalytics.com/lol/volibear/vs/fiora/build/?lane=top&vslane=top&tier=emerald_plus&patch=30");
});

test("Emerald+ keeps the existing cache layout; other tiers get their own folder", () => {
  const root = path.join("x", "cache");
  assert.equal(cacheFile(root, "30", "emerald_plus", "vs", "volibear_top_vs_fiora"),
    path.join(root, "30", "vs", "volibear_top_vs_fiora.html.gz"));
  assert.equal(cacheFile(root, "30", "iron", "role", "volibear_top"),
    path.join(root, "30", "iron", "role", "volibear_top.html.gz"));
});

test("offline: returns the cached page, or null when there is none", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "frge-fetch-"));
  const file = path.join(dir, "p.html.gz");
  assert.equal(await fetchPage("https://invalid.example/", file, { offline: true }), null);
  fs.writeFileSync(file, zlib.gzipSync("<html>hi</html>"));
  assert.equal(await fetchPage("https://invalid.example/", file, { offline: true }), "<html>hi</html>");
});

test("pairs: most played opponents up to 80% of games, each with 300+ games, never itself", () => {
  const ddByKey = { 1: "Annie", 2: "Fiora", 3: "Garen", 4: "Teemo", 5: "Volibear" };
  // [champion key, games against]
  const enemy = [[2, 5000], [3, 3000], [5, 900], [4, 1500], [1, 500]];
  // total without self = 10000; 80% reached after Fiora 5000 + Garen 3000 = 8000.
  assert.deepEqual(selectPairs(enemy, ddByKey, "Volibear"), ["Fiora", "Garen"]);
  assert.deepEqual(selectPairs([[2, 250], [3, 100]], ddByKey, "Volibear"), []);
  assert.deepEqual(selectPairs(null, ddByKey, "Volibear"), []);
});
test("an extract is only as fresh as the page it came from", async () => {
  const { extractUsable } = await import("../lolalytics-fetch.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "frge-ex-"));
  const gz = path.join(dir, "p.html.gz"), ex = path.join(dir, "p.matchup.json");
  fs.writeFileSync(gz, zlib.gzipSync("x")); fs.writeFileSync(ex, "{}");
  const old = new Date(Date.now() - 40 * 864e5);
  fs.utimesSync(gz, old, old); // page downloaded 40 days ago, extract rewritten today
  assert.equal(extractUsable(gz, ex, { maxAgeDays: 7, offline: false }), false, "stale page: download again");
  assert.equal(extractUsable(gz, ex, { maxAgeDays: 7, offline: true }), true, "offline uses what is there");
  fs.utimesSync(gz, new Date(), new Date());
  assert.equal(extractUsable(gz, ex, { maxAgeDays: 7, offline: false }), true, "fresh page, extract present");
  fs.rmSync(ex);
  assert.equal(extractUsable(gz, ex, { maxAgeDays: 7, offline: true }), false, "no extract");
});

test("same-lane pairs: games summed over every tier, 1,500+ in all, or the Emerald+ rule", async () => {
  const { sameLanePairs } = await import("../matchup-pairs.mjs");
  const ddByKey = { 1: "Annie", 2: "Fiora", 3: "Garen", 4: "Teemo", 5: "Volibear" };
  const pagesByTier = {
    iron: { enemy: [[2, 900], [4, 1200], [5, 9000], [1, 1400]] },
    gold: { enemy: [[2, 700], [4, 100]] },
    emerald_plus: { enemy: [[3, 400], [4, 100]] },
    silver: null, // a page that failed to download
  };
  // Fiora 1,600; Garen only 400 but picked by the Emerald+ rule; Teemo and Annie 1,400; Volibear is itself.
  assert.deepEqual(sameLanePairs(pagesByTier, ddByKey, "Volibear"), ["Fiora", "Garen"]);
  assert.deepEqual(sameLanePairs(pagesByTier, ddByKey, "Volibear", { minGames: 1400 }), ["Fiora", "Teemo", "Annie", "Garen"]);
  assert.deepEqual(sameLanePairs({}, ddByKey, "Volibear"), []);
});

test("an extract keeps every part of the build, and only this lane's opponents", async () => {
  const { extractPage } = await import("../matchup/page-extract.mjs");
  const rows = (n) => Array.from({ length: n }, (_, i) => [i + 1, 50, 5, 100 - i, 12]);
  const m = {
    header: { cid: 80, vs: 23, lane: "top", vsLane: "top", n: 1200, wr: 47.2, junk: 1 },
    runes: { stats: { 8010: [[50, 48, 600], [0, 0, 0]] } },
    summary: { pick: { runes: { n: 400, wr: 48, set: { pri: [8010], sec: [8473], mod: [5008, 5008, 5001] } } },
      win: { runes: { n: 60, wr: 55, set: { mod: [5005, 5008, 5001] } } } },
    sidebar: { time: { time: { 1: 5 }, timeWin: { 1: 2 } } },
    spells: [["4_14", 48, 80, 900]], startSet: [["1055_2003", 48, 80, 900]], skillOrder: [["QWE", 48, 80, 900]],
    skill15: [[123114121242233, 52, 60, 500]], boots: [[3047, 48, 50, 500, 14]],
    item1: rows(40), item2: rows(3), item3: [], item4: undefined, item5: [],
    enemy: { top: [["23", 47, 0, 0, 5, 800]], jungle: [["64", 47, 0, 0, 5, 800]] },
  };
  const e = extractPage(m, "top");
  assert.deepEqual(e.header, { cid: 80, vs: 23, lane: "top", vsLane: "top", n: 1200, wr: 47.2 });
  assert.deepEqual(e.spells, m.spells);
  assert.deepEqual(e.startSet, m.startSet);
  assert.deepEqual(e.skillOrder, m.skillOrder);
  assert.deepEqual(e.skill15, m.skill15);
  assert.deepEqual(e.boots, m.boots);
  assert.equal(e.item1.length, 12);
  assert.deepEqual(e.item4, []);
  assert.deepEqual(e.mods, [[[5008, 5008, 5001], 48, 400], [[5005, 5008, 5001], 55, 60]]);
  assert.deepEqual(e.enemy, [["23", 800]]);
  assert.equal(extractPage({}, "top"), null);
});
