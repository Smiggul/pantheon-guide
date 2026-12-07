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
