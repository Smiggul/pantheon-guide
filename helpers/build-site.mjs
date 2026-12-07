// ─────────────────────────────────────────────────────────────────────────────
//  build-site.mjs: the website (site/) into dist-site/, ready for GitHub Pages.
//
//  Everything that can go stale is filled in here, from the app itself:
//   - the download button, version, patch and size, from the latest GitHub release
//     (--release <file>: the JSON of `gh api repos/<repo>/releases/latest`; without it
//     the button opens the releases page, for local previews)
//   - the matchup demo: the app's own export (buildExport), one set per opponent
//   - the champion count and Riot's notice
//
//  The site loads nothing from other servers and sets no cookies; the pages' CSP and
//  helpers/tests/site.test.mjs keep it that way. Links are relative, so it works in the
//  github.io subfolder and on its own domain (then change SITE_URL).
//
//  Run:  npm run build:site      The workflow: .github/workflows/site.yml
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHAMPS } from "../src/data/champs/index.js";
import { classOf } from "../src/data/champClasses.js";
import { buildExport, itemId } from "../src/data/lcuExport.js";
import { shownVersion } from "../src/data/appVersion.js";
import { RIOT_NOTICE } from "../src/data/riotNotice.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = "https://smiggul.github.io/pantheon-guide/";
const REPO_URL = "https://github.com/Smiggul/pantheon-guide";
const ME = { name: "Pantheon", role: "Top" };
// Their portraits are in site/img/champion: Riot's icons without the dark border, for the round frames.
const FOES = ["Darius", "Malphite", "Mordekaiser", "Gwen", "Teemo"];
const FONTS = ["ChakraPetch-Regular.woff2", "ChakraPetch-Medium.woff2", "ChakraPetch-SemiBold.woff2", "SpartanMB-ExtraBold.otf"];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const champ = (name) => {
  const c = CHAMPS.find((x) => x.display === name);
  if (!c) throw new Error(`No champion called ${name}`);
  return c;
};

/** What the download button says and opens. `release` is GitHub's release JSON, or null. */
export function releaseInfo(release) {
  if (!release) return { version: null, patch: null, size: null, url: `${REPO_URL}/releases/latest` };
  const shipped = String(release.tag_name || "").replace(/^v/, "");
  const name = `FRGE.GG-Setup-${shipped}.exe`;
  const url = `${REPO_URL}/releases/download/v${shipped}/${name}`;
  const asset = (release.assets || []).find((a) => a.name === name && a.browser_download_url === url);
  if (!/^\d+\.\d+\.\d+$/.test(shipped) || !asset) throw new Error(`Release ${release.tag_name} has no installer (${name})`);
  const [season, patch] = shipped.split(".").map(Number); // 0.23.x is patch 26.23, 1.x is season 27
  return { version: shownVersion(shipped), patch: `${26 + season}.${patch}`, size: `${Math.round(asset.size / 1024 / 1024)} MB`, url };
}

/** The demo: ME's item order into each opponent, exactly as the app exports it. */
export function matchups() {
  const me = champ(ME.name);
  return FOES.map((name) => {
    const foe = champ(name);
    const { notes } = buildExport(me, ME.role, classOf(foe.dd), null, null, null, foe, { mode: "behind" });
    return {
      foe: name, dd: foe.dd, traits: notes.traits,
      phases: notes.plan.phases.map((p) => ({ title: p.title,
        items: p.items.map((i) => ({ id: itemId(i.name), name: i.name, changed: i.tag === "lane" })) })),
    };
  });
}

function demoHtml(sets) {
  const me = champ(ME.name);
  const foes = sets.map((m, i) => `
            <label class="foe"><input type="radio" name="foe" value="${esc(m.dd)}"${i ? "" : " checked"}>
              <img src="img/champion/${esc(m.dd)}.webp" alt="" width="60" height="60"><span>${esc(m.foe)}</span></label>`).join("");
  const panels = sets.map((m) => `
          <div class="set" data-foe="${esc(m.dd)}">
            <p class="traits">${esc(m.foe)}: ${esc(m.traits.join(", ").toLowerCase().replace(/\bcc\b/, "CC"))}</p>
            <div class="phases phases-${m.phases.length}">${m.phases.map((p) => `
              <div class="phase phase-${esc(p.title.split(" ")[0].toLowerCase())}"><h3>${esc(p.title)}</h3>
                <ul class="items">${p.items.map((i) => `
                  <li${i.changed ? ' class="changed"' : ""}><img src="img/item/${i.id}.png" alt="" width="44" height="44"><span>${esc(i.name)}</span></li>`).join("")}
                </ul></div>`).join("")}
            </div>
          </div>`).join("");
  return `<fieldset class="foes">
            <legend><img src="img/champion/${esc(me.dd)}.webp" alt="" width="36" height="36">${esc(ME.name)} ${esc(ME.role)} against</legend>
            <div class="foe-row">${foes}
            </div>
          </fieldset>${panels}`;
}

// The stylesheet shows the set whose opponent is picked, so the demo works without a script.
const demoCss = (sets) => sets.map((m) => `.demo:has(input[value="${m.dd}"]:checked) .set[data-foe="${m.dd}"]`).join(",\n") + " { display: block; }\n";

export function buildSite({ out = path.join(ROOT, "dist-site"), release = null } = {}) {
  const sets = matchups(), rel = releaseInfo(release);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "site"), out, { recursive: true });
  const copy = (from, to) => {
    fs.mkdirSync(path.dirname(path.join(out, to)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, "public", from), path.join(out, to));
  };
  for (const f of FONTS) copy(`fonts/${f}`, `fonts/${f}`);
  for (const id of new Set(sets.flatMap((m) => m.phases.flatMap((p) => p.items.map((i) => i.id))))) copy(`ddragon/img/item/${id}.png`, `img/item/${id}.png`);

  const fill = {
    DOWNLOAD_URL: esc(rel.url),
    DOWNLOAD_NOTE: rel.version ? `Version ${rel.version} for patch ${rel.patch}, ${rel.size}` : "Windows 10 and 11, 64-bit",
    CHAMPIONS: String(CHAMPS.length),
    DEMO: demoHtml(sets),
    REPO_URL, SITE_URL,
    RIOT_NOTICE: RIOT_NOTICE, // plain text with an apostrophe: shown word for word
    YEAR: String(new Date().getFullYear()),
  };
  for (const f of fs.readdirSync(out).filter((n) => n.endsWith(".html"))) {
    const file = path.join(out, f);
    const html = fs.readFileSync(file, "utf8").replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
      if (!(key in fill)) throw new Error(`${f}: unknown placeholder ${key}`);
      return fill[key];
    });
    fs.writeFileSync(file, html);
  }
  fs.appendFileSync(path.join(out, "site.css"), `\n/* From helpers/build-site.mjs */\n${demoCss(sets)}`);
  return { out, ...rel };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--release");
  const done = buildSite({ release: at > 0 ? JSON.parse(fs.readFileSync(process.argv[at + 1], "utf8")) : null });
  console.log(`${path.relative(ROOT, done.out)}: ${done.version ? `download ${done.version} (${done.size})` : "no release given, the button opens the releases page"}`);
}
