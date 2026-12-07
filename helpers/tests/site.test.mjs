// The website (site/, built by helpers/build-site.mjs): what Riot and players read has to be true,
// complete and self-contained.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, releaseInfo, matchups } from "../build-site.mjs";
import { RIOT_NOTICE } from "../../src/data/riotNotice.js";

const RELEASE = {
  tag_name: "v0.23.1001",
  assets: [
    { name: "FRGE.GG-Portable-0.23.1001.exe", size: 1, browser_download_url: "https://github.com/Smiggul/pantheon-guide/releases/download/v0.23.1001/FRGE.GG-Portable-0.23.1001.exe" },
    { name: "FRGE.GG-Setup-0.23.1001.exe", size: 150264941, browser_download_url: "https://github.com/Smiggul/pantheon-guide/releases/download/v0.23.1001/FRGE.GG-Setup-0.23.1001.exe" },
    { name: "FRGE.GG-Setup-0.23.1001.exe.blockmap", size: 2, browser_download_url: "https://github.com/x" },
  ],
};
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "dist-site-test");
buildSite({ out, release: RELEASE });
test.after(() => fs.rmSync(out, { recursive: true, force: true }));
const PAGES = ["index.html", "privacy.html"];
const read = (f) => fs.readFileSync(path.join(out, f), "utf8");

test("the download is the installer of the latest release, with its shown version, patch and size", () => {
  assert.deepEqual(releaseInfo(RELEASE), { version: "0.23.10.1", patch: "26.23", size: "143 MB",
    url: "https://github.com/Smiggul/pantheon-guide/releases/download/v0.23.1001/FRGE.GG-Setup-0.23.1001.exe" });
  assert.ok(read("index.html").includes(`href="${releaseInfo(RELEASE).url}"`));
});

test("a release without its installer, or with one from elsewhere, stops the build", () => {
  assert.throws(() => releaseInfo({ ...RELEASE, assets: RELEASE.assets.slice(0, 1) }), /installer/);
  const elsewhere = { ...RELEASE.assets[1], browser_download_url: "https://example.com/FRGE.GG-Setup-0.23.1001.exe" };
  assert.throws(() => releaseInfo({ ...RELEASE, assets: [elsewhere] }), /installer/);
});

test("with no release given, the button opens the releases page", () => {
  assert.equal(releaseInfo(null).url, "https://github.com/Smiggul/pantheon-guide/releases/latest");
});

test("every page carries Riot's notice word for word, and no placeholder is left", () => {
  for (const f of PAGES) {
    assert.ok(read(f).includes(RIOT_NOTICE), f);
    assert.doesNotMatch(read(f), /\{\{|\}\}|undefined|NaN/, f);
  }
});

test("every local link, picture, font and anchor exists", () => {
  for (const f of PAGES) {
    const html = read(f);
    for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^https:/.test(url)) continue;
      const [file, hash] = url.split("#");
      const target = file || f;
      assert.ok(!target.startsWith("/"), `${f}: ${url} must be relative (the site can live in a subfolder)`);
      assert.ok(fs.existsSync(path.join(out, target === "./" ? "index.html" : target)), `${f}: ${url}`);
      if (hash) assert.ok(read(target === "./" ? "index.html" : target).includes(`id="${hash}"`), `${f}: ${url}`);
    }
  }
  for (const [, url] of read("site.css").matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(out, url)), url);
});

test("nothing loads from another server, and nothing runs inline", () => {
  for (const f of PAGES) {
    const html = read(f);
    assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'none'/, f);
    assert.doesNotMatch(html, /(?:src|srcset)="https?:/, f);
    assert.doesNotMatch(html, /<link[^>]+href="https?:/, f);
    assert.doesNotMatch(html, /\sstyle="|<style|<script>|\son[a-z]+="/, f);
  }
  assert.doesNotMatch(read("site.css") + read("site.js"), /https?:|fetch\(|cookie|localStorage/);
});

test("the matchup demo is the app's own export, and it changes with the opponent", () => {
  const all = matchups();
  assert.ok(all.length >= 4);
  const sets = all.map((m) => JSON.stringify(m.phases));
  assert.ok(new Set(sets).size >= 3, "most opponents need their own build");
  for (const m of all) {
    assert.ok(m.phases.some((p) => p.items.some((i) => i.changed)), `${m.foe}: nothing marked as changed`);
    for (const p of m.phases) for (const i of p.items) assert.ok(fs.existsSync(path.join(out, "img", "item", `${i.id}.png`)), i.name);
  }
});

test("no stats site is named and no private path leaks", () => {
  for (const f of PAGES) assert.doesNotMatch(read(f), /lolalytics|op\.gg|u\.gg|matchup data|\b[A-Z]:[\\/]/i, f);
});
