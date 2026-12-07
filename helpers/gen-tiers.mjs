#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
//  gen-tiers.mjs — regenerates public/tiers.json, the tier list the app fetches
//  live from frge-gg (TierList.jsx). Run: `npm run gen:tiers`.
//
//  Sources (plain page fetches, no API keys):
//   • OP.GG per-lane champion tables, the base. Each page embeds the whole
//     table as data (positionWinRate, positionPickRate per champion).
//     Overall = all ranks, High Elo = Diamond+, Low Elo = Iron, Bronze and
//     Silver averaged (a champion needs 2 of the 3; OP.GG leaves out
//     champions with few games at a rank).
//   • lolalytics' per-lane tier list, a cross-check. Its raw page only holds
//     the top 20 rows, so it can promote, never demote: a champion it grades
//     S+/S/S- in the same lane and bracket moves up one tier (A→S, B→A, C→B).
//     Bronze stands in for Low Elo. If lolalytics fails, the list is built
//     from OP.GG alone and the run says so.
//
//  Score: win rate pulled toward 50% by pick rate,
//    adj = 50 + (wr − 50) · pr / (pr + 0.5)
//  so a rare pick on a hot streak does not jump to OP. Tiers are cut by
//  percentile within each role: OP 5%, S 13%, A 25%, B 32%, C the rest.
//  Roster picks with no data in a lane go in C with no win rate (no badge).
//
//  The patch label is the patch OP.GG is SERVING (read off its image urls),
//  not the bundled Data Dragon version: on patch day the sites may still show
//  the previous patch, and the label must say what the data is.
//
//  Never writes a partial file: if any OP.GG page fails or parses too few
//  rows, it exits 1 and the previous tiers.json stays. League of Graphs was
//  tried (2026-12-01) and is not used: without JavaScript its tier pages
//  ignore the lane filter and show all-role numbers.
//
//  Flags: --dry (print the summary, write nothing), --out <file>.
//  The owner asked for this to run with every patch update (2026-12-01): the
//  patch workflow runs it and reports a failure into the PR instead of failing.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : join(ROOT, "public", "tiers.json");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const ROLES = ["Top", "Jungle", "Mid", "Bot", "Support"];
const OPGG_POS = { Top: "top", Jungle: "jungle", Mid: "mid", Bot: "adc", Support: "support" };
const OPGG_ROLE = { Top: "TOP", Jungle: "JUNGLE", Mid: "MID", Bot: "ADC", Support: "SUPPORT" };
const LOLA_LANE = { Top: "top", Jungle: "jungle", Mid: "middle", Bot: "bottom", Support: "support" };
const BRACKETS = {
  all: { opgg: ["all"], lola: "all" },
  high: { opgg: ["diamond_plus"], lola: "diamond_plus" },
  low: { opgg: ["iron", "bronze", "silver"], lola: "bronze" },
};
const CUTS = [["OP", 0.05], ["S", 0.18], ["A", 0.43], ["B", 0.75], ["C", 1.0]];
const ORDER = CUTS.map(([t]) => t);
const MIN_OPGG_ROWS = 15;   // the smallest real table (Bot, Iron) has ~29
const MIN_LOLA_ROWS = 10;   // the page renders 20

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, "");

async function get(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "en" } });
      if (res.ok) return await res.text();
      if (res.status === 429 || res.status >= 500) { await sleep(10000 * (attempt + 1)); continue; }
      throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (attempt === 2) throw new Error(`${url}: ${e.message}`);
      await sleep(3000);
    }
  }
  throw new Error(`${url}: gave up`);
}

// OP.GG embeds the table in its page data with escaped quotes.
function parseOpgg(html, role) {
  // "Nunu & Willump" arrives as "Nunu & Willump".
  const text = html.replace(/\\"/g, '"').replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const re = new RegExp(`"name":"([^"]+)","image_url":"[^"]*","positionName":"${OPGG_ROLE[role]}","positionWinRate":([\\d.]+),"positionPickRate":([\\d.]+)`, "g");
  const rows = new Map();
  for (const m of text.matchAll(re)) {
    const wr = +m[2], pr = +m[3];
    if (!rows.has(m[1]) && Number.isFinite(wr) && Number.isFinite(pr) && wr <= 100 && pr <= 100) rows.set(m[1], { wr, pr });
  }
  const ver = {};
  for (const m of text.matchAll(/meta\/images\/lol\/(\d+)\.(\d+)\.\d+\//g)) {
    const k = `${+m[1] + 10}.${m[2]}`;
    ver[k] = (ver[k] || 0) + 1;
  }
  const patch = Object.entries(ver).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { rows, patch };
}

// lolalytics: each row is a build link followed by its grade.
function parseLola(html) {
  const out = [];
  for (const m of html.matchAll(/<a href="\/lol\/([a-z]+)\/build\/[^"]*"[^>]*>.*?>([SABCD][+-]?)</gs)) out.push([m[1], m[2]]);
  return out;
}

async function main() {
  const { CHAMPS } = await import(pathToFileURL(join(ROOT, "src", "data", "champs", "index.js")).href);
  const champKey = new Map();   // any normalised name → display name
  for (const c of CHAMPS) for (const k of [c.display, c.dd, c.id]) if (k) champKey.set(norm(k), c.display);
  const roster = Object.fromEntries(ROLES.map((r) => [r, CHAMPS.filter((c) => c.roles?.[r]).map((c) => c.display)]));

  // ── OP.GG (required) ──
  const opgg = {}; const patches = {};
  for (const role of ROLES) {
    for (const tier of new Set(Object.values(BRACKETS).flatMap((b) => b.opgg))) {
      const html = await get(`https://op.gg/lol/champions?position=${OPGG_POS[role]}&tier=${tier}`);
      const { rows, patch } = parseOpgg(html, role);
      if (rows.size < MIN_OPGG_ROWS) throw new Error(`OP.GG ${role} ${tier}: only ${rows.size} rows parsed (page changed or blocked)`);
      opgg[`${role}|${tier}`] = rows;
      if (patch) patches[patch] = (patches[patch] || 0) + 1;
      await sleep(1500);
    }
  }
  const patch = Object.entries(patches).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!patch) throw new Error("OP.GG: could not read which patch the data is from");

  // ── lolalytics (optional) ──
  const elite = {}; const lolaFailed = [];
  for (const role of ROLES) {
    for (const [b, cfg] of Object.entries(BRACKETS)) {
      try {
        const rows = parseLola(await get(`https://lolalytics.com/lol/tierlist/?lane=${LOLA_LANE[role]}&tier=${cfg.lola}`));
        if (rows.length < MIN_LOLA_ROWS) throw new Error(`only ${rows.length} rows`);
        elite[`${role}|${b}`] = new Set(rows.filter(([, g]) => g.startsWith("S")).map(([slug]) => champKey.get(norm(slug))).filter(Boolean));
      } catch (e) { lolaFailed.push(`${role} ${b}: ${e.message}`); }
      await sleep(1500);
    }
  }

  // ── Build ──
  const brackets = {}; const bumps = []; const noData = [];
  for (const [b, cfg] of Object.entries(BRACKETS)) {
    brackets[b] = {};
    for (const role of ROLES) {
      const names = roster[role];
      const agg = new Map();
      for (const tier of cfg.opgg) {
        for (const [name, r] of opgg[`${role}|${tier}`]) {
          const n = champKey.get(norm(name));
          if (!n || !names.includes(n)) continue;
          if (!agg.has(n)) agg.set(n, []);
          agg.get(n).push(r);
        }
      }
      const need = cfg.opgg.length === 3 ? 2 : 1;
      const stats = new Map();
      for (const [n, rs] of agg) {
        if (rs.length < need) continue;
        const wr = rs.reduce((s, r) => s + r.wr, 0) / rs.length;
        const pr = rs.reduce((s, r) => s + r.pr, 0) / rs.length;
        stats.set(n, { wr: Math.round(wr * 10) / 10, adj: 50 + (wr - 50) * pr / (pr + 0.5), pr });
      }
      const ranked = [...stats.keys()].sort((a, c) => stats.get(c).adj - stats.get(a).adj || stats.get(c).pr - stats.get(a).pr);
      const res = Object.fromEntries(ORDER.map((t) => [t, []]));
      ranked.forEach((n, i) => {
        const p = (i + 1) / ranked.length;
        res[CUTS.find(([, c]) => p <= c)[0]].push(n);
      });
      const top = elite[`${role}|${b}`];
      if (top) {
        for (const t of ["A", "B", "C"]) {
          for (const n of res[t].filter((x) => top.has(x))) {
            const up = ORDER[ORDER.indexOf(t) - 1];
            res[t].splice(res[t].indexOf(n), 1);
            res[up].push(n);
            bumps.push(`${b} ${role} ${n} ${t}→${up}`);
          }
        }
      }
      const missing = names.filter((n) => !stats.has(n)).sort();
      res.C.push(...missing);
      if (missing.length) noData.push(`${b} ${role}: ${missing.join(", ")}`);
      res.wr = Object.fromEntries(ranked.map((n) => [n, stats.get(n).wr]));
      brackets[b][role] = res;
    }
  }

  // Every bracket and role must list exactly the roster's champion-roles, once.
  for (const [b, roles] of Object.entries(brackets)) {
    for (const role of ROLES) {
      const listed = ORDER.flatMap((t) => roles[role][t]);
      if (listed.length !== roster[role].length || new Set(listed).size !== listed.length) throw new Error(`${b} ${role}: roster mismatch`);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const json = { patch, updated: today, region: "Global", brackets };
  const bundled = readFileSync(join(ROOT, "public", "ddragon", "version.txt"), "utf8").trim().split(".");
  const bundledPatch = `${+bundled[0] + 10}.${bundled[1]}`;

  console.log(`Tier list: patch ${patch} data (bundled game data ${bundledPatch}), ${today}.`);
  if (patch !== bundledPatch) console.log(`Note: OP.GG still serves ${patch}; re-run once the stats sites move to ${bundledPatch}.`);
  for (const role of ROLES) console.log(`  ${role} OP: ${brackets.all[role].OP.join(", ")} | S: ${brackets.all[role].S.join(", ")}`);
  console.log(lolaFailed.length ? `lolalytics cross-check skipped for ${lolaFailed.length} of 15 pages:\n  ${lolaFailed.join("\n  ")}` : `lolalytics cross-check: ${bumps.length} moves up one tier.`);
  if (noData.length) console.log(`No OP.GG data (listed in C, no badge):\n  ${noData.join("\n  ")}`);

  if (DRY) return;
  writeFileSync(OUT, JSON.stringify(json, null, 1) + "\n", "utf8");
  console.log(`Wrote ${OUT}`);
}

main().catch((e) => { console.error(`gen-tiers: ${e.message}. tiers.json left unchanged.`); process.exit(1); });
