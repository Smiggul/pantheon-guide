// ─────────────────────────────────────────────────────────────────────────────
//  postgame.js — the analyzer. Pure: one game record in, findings out.
//
//  A record is what electron/postgameRecord.cjs writes (one per game). This
//  file never touches the network, the disk or React, so it is tested in plain
//  node (helpers/tests/postgame.test.mjs).
//
//  Rules it follows (the owner's, 2026-10-24, and Riot's):
//  * Same-game facts only: the player against the lane opponent of THAT game,
//    damage taken in THAT game, the build against what FRGE imported. No rank,
//    no averages, no other site's numbers.
//  * Only flag what the game's own numbers support. A different item choice is
//    never a mistake by itself: a planned answer counts as missed only when the
//    game shows the need it answers (Riot: products should not penalise build
//    variety).
//  * No score, no grade, no rank. Findings are a time, a number and a fix.
//  * At most 5 findings, strongest first; none when nothing stands out.
//
//  Every `fix` string is player-facing text: one short line, authored once per
//  finding type (never generated per game).
// ─────────────────────────────────────────────────────────────────────────────
import { CHAMP_KEYS, ITEM_IDS } from "./lcuData.js";
import { ITEM_FACTS } from "./itemFacts.js";

// Riot champion id -> Data Dragon id ("80" -> "Pantheon").
export const KEY_TO_DD = Object.fromEntries(Object.entries(CHAMP_KEYS).map(([dd, key]) => [key, dd]));

export const MAX_FINDINGS = 5;
export const MIN_LENGTH = 900;     // seconds: shorter games (remakes, early surrenders) are not judged

// ── formatting ──────────────────────────────────────────────────────────────
export const mmss = (s) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const n0 = (v) => Math.round(v).toLocaleString("en-US");
const listOf = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] || "");
const pct = (v) => `${Math.round(v * 100)}%`;

// ── item facts (itemFacts.js, generated from Data Dragon's full item.json) ─
// info[id] = { name, boots, completed, armor, mr, grievous }. completed means a
// finished item (nothing builds from it, 2200g or more) or finished boots.
export function buildItemInfo(facts = ITEM_FACTS) {
  const info = {};
  for (const [id, f] of Object.entries(facts)) {
    info[id] = { name: f.n, boots: !!f.b, completed: !!f.c, armor: !!f.a, mr: !!f.m, grievous: !!f.g };
  }
  return info;
}

const nameOf = (info, id) => info?.[id]?.name || `Item ${id}`;
const idOfName = (name) => ITEM_IDS[String(name || "").toLowerCase()] ?? null;

// ── record helpers ──────────────────────────────────────────────────────────
const pl = (rec, i) => (i == null ? null : rec.players.find((p) => p.i === i) || null);
const champ = (p, ctx) => (p ? (ctx?.champName ? ctx.champName(p) : p.champ) || `#${p.champId}` : "");

// completed items in the order they first appeared in the inventory
function completedBuys(rec, idx, info) {
  const seen = new Set(), out = [];
  for (const ev of (rec.buys?.[idx] || [])) {
    for (const id of ev.add) {
      if (info?.[id]?.completed && !seen.has(id)) { seen.add(id); out.push({ id, t: ev.t, boots: info[id].boots, name: info[id].name }); }
    }
  }
  return out;
}
const firstAdd = (rec, idx, id) => (rec.buys?.[idx] || []).find((e) => e.add.includes(id))?.t ?? null;

// When the player was not in the game (a disconnect): CS and XP both stand still for 3 minutes
// or more. In 20 of the owner's own games nobody was ever flat for more than 2, long deaths
// included; in the one with a power cut it was 8 (match 8095115331, 2 Jan 2027).
// XP can still arrive just after the cut, so a hole in the live log next to it widens the
// time. The hole alone proves nothing: FRGE may have been closed while the player played on.
export const AWAY_MIN = 3;
export function awayTimes(rec) {
  const s = rec?.series?.[rec?.me];
  if (!s?.xp?.length || !s?.cs?.length) return [];
  const flat = (m) => Number.isFinite(s.xp[m]) && s.xp[m] === s.xp[m - 1] && s.cs[m] === s.cs[m - 1];
  const hole = (m) => !!rec.timing && m >= 2 && s.k?.[m] == null;
  const out = [];
  for (let m = 3; m < s.xp.length; m++) {                // minions reach the lanes in minute 1
    if (!flat(m)) continue;
    let from = m - 1, to = m;
    while (to + 1 < s.xp.length && flat(to + 1)) to++;
    m = to;
    if (to - from < AWAY_MIN) continue;
    while (hole(from - 1)) from--;
    while (to < s.xp.length - 1 && hole(to)) to++;
    out.push({ from: from * 60, to: to * 60 });
  }
  return out;
}

// ── same-game reports (also used by the view) ───────────────────────────────
export function damageTaken(rec) {
  const f = pl(rec, rec.me)?.final;
  if (!f) return null;
  const total = f.magicTaken + f.physTaken + f.trueTaken;
  if (!total) return null;
  return { magic: f.magicTaken, phys: f.physTaken, true: f.trueTaken, total,
    magicPct: f.magicTaken / total, physPct: f.physTaken / total, truePct: f.trueTaken / total };
}

export function laneReport(rec, ctx) {
  const me = pl(rec, rec.me), opp = pl(rec, rec.opp);
  if (!me || !opp) return null;
  const at = (m) => {
    const sm = rec.series?.[me.i] || {}, so = rec.series?.[opp.i] || {};
    const deathsBy = (s, p) => {
      if (p.me && rec.deaths?.length) return rec.deaths.filter((d) => d.t <= m * 60 + 4).length;
      return s.d?.[m] ?? null;
    };
    const row = { m, me: { cs: sm.cs?.[m] ?? null, gold: sm.gold?.[m] ?? null, level: sm.lvl?.[m] ?? null, deaths: deathsBy(sm, me) },
      opp: { cs: so.cs?.[m] ?? null, gold: so.gold?.[m] ?? null, level: so.lvl?.[m] ?? null, deaths: deathsBy(so, opp) } };
    return row;
  };
  return { me: champ(me, ctx), opp: champ(opp, ctx), pos: me.pos, rows: [at(10), at(15)],
    final: { me: me.final, opp: opp.final } };
}

// What main keeps when a build reaches the client, so the game can be held against it.
export function importContext({ champ: c, role, altLabel = null, foe = null, mode = null, exp }) {
  const phases = (exp?.notes?.plan?.phases || []).map((p) => ({ title: p.title,
    items: p.items.map((e) => ({ name: e.name, tag: e.tag || null, from: e.from || null })) }));
  return { champ: c.display, champDd: c.dd, championId: Number(CHAMP_KEYS[c.dd]) || 0, role, altLabel, foe, mode, plan: { phases } };
}

// The imported plan against what was bought.
export function buildReport(rec, ctx) {
  const info = ctx?.info || {};
  const imp = rec.import;
  const me = pl(rec, rec.me);
  const owned = new Set([...(me?.final?.items || [])]);
  for (const e of rec.buys?.[rec.me] || []) for (const id of e.add) owned.add(id);
  const planned = [];
  for (const ph of imp?.plan?.phases || []) {
    for (const it of ph.items) {
      const id = idOfName(it.name);
      planned.push({ phase: ph.title, name: it.name, tag: it.tag, from: it.from || null, id,
        bought: id != null && owned.has(id), t: id != null ? firstAdd(rec, rec.me, id) : null });
    }
  }
  const done = completedBuys(rec, rec.me, info);
  const plannedIds = new Set(planned.map((p) => p.id).filter((x) => x != null));
  const finalIds = me?.final?.items || [];
  return { imported: !!imp, mode: imp?.mode || null, foe: imp?.foe || null, planned,
    bought: done.map((d) => ({ ...d, planned: plannedIds.has(d.id) })),
    finalItems: finalIds.map((id) => ({ id, name: nameOf(info, id), planned: plannedIds.has(id), t: firstAdd(rec, rec.me, id) })),
    timing: !!rec.timing };
}

// ── findings ────────────────────────────────────────────────────────────────
export function analyze(rec, ctx = {}) {
  const info = ctx.info || {};
  if (!rec || rec.length < MIN_LENGTH || rec.result === "remake") return { findings: [], skipped: "short" };
  const me = pl(rec, rec.me), opp = pl(rec, rec.opp);
  if (!me?.final) return { findings: [], skipped: "no-data" };
  const away = awayTimes(rec);
  const played = rec.length - away.reduce((n, w) => n + w.to - w.from, 0);
  if (played < MIN_LENGTH) return { findings: [], skipped: "away" };
  const awayBefore = (t) => away.some((w) => w.from < t);                   // the numbers at t carry time away
  const cands = [];
  const deaths = (rec.deaths || []).filter((d) => d.t < rec.length - 45     // not the ones that ended the game
    && !away.some((w) => d.t >= w.from && d.t < w.to));
  const role = me.pos;

  // 1. A resist the game shows you needed, and did not buy.
  const dt = damageTaken(rec);
  if (dt && dt.total >= 6000) {
    const owned = new Set(me.final.items);
    const has = (k) => [...owned].some((id) => info[id]?.[k]);
    const plan = (rec.import?.plan?.phases || []).flatMap((p) => p.items.map((e) => ({ ...e, phase: p.title })));
    const planFor = (k) => plan.filter((e) => (e.tag === "lane" || e.tag === "team") && info[idOfName(e.name)]?.[k]);
    const kinds = [
      { k: "mr", share: dt.magicPct, floor: 0.55, label: "magic", short: "magic resist" },
      { k: "armor", share: dt.physPct, floor: 0.72, label: "physical", short: "armor" },
    ];
    for (const c of kinds) {
      if (c.share < c.floor || has(c.k)) continue;
      const planned = planFor(c.k);                       // the plan's own answers, if any
      cands.push({ id: `no-${c.k}`, t: null, title: c.k === "mr" ? "No magic resist" : "No armor",
        number: `${pct(c.share)} of the damage you took was ${c.label}, and you finished with no ${c.short} item.`,
        fix: planned.length ? `Buy ${planned.map((e) => e.name).join(" or ")}.` : `Add a ${c.short} item by mid game.`,
        shot: null, score: 45 + (c.share - c.floor) * 200 + (planned.length ? 15 : 0) });
    }
  }

  // 2. A planned anti-heal answer skipped against real healing.
  if (rec.import && opp?.final) {
    const plan = (rec.import.plan?.phases || []).flatMap((p) => p.items.map((e) => ({ ...e, phase: p.title })));
    const ag = plan.find((e) => (e.tag === "lane" || e.tag === "team") && info[idOfName(e.name)]?.grievous);
    const owned = new Set(me.final.items);
    for (const e of rec.buys?.[rec.me] || []) for (const id of e.add) owned.add(id);
    const hasAnti = [...owned].some((id) => info[id]?.grievous);
    if (ag && !hasAnti && opp.final.heal >= 10000) {
      cands.push({ id: "no-antiheal", t: null, title: "Anti-heal not bought",
        number: `${champ(opp, ctx)} healed ${n0(opp.final.heal)}. ${ag.name} was in your plan.`,
        fix: `Buy ${ag.name}.`, shot: null, score: 40 + Math.min(30, (opp.final.heal - 10000) / 500) });
    }
  }

  // 3. Died holding gold (needs the live log).
  const rich = deaths.filter((d) => d.gold != null && d.gold >= 1000);
  if (rich.length >= 2 || rich.some((d) => d.gold >= 1500)) {
    const worst = rich.reduce((a, b) => (b.gold > a.gold ? b : a));
    const rest = rich.filter((d) => d !== worst);
    cands.push({ id: "gold-at-death", t: worst.t, title: "Died holding gold",
      number: `${n0(worst.gold)} gold unspent at ${mmss(worst.t)}.${rest.length ? ` Also ${listOf(rest.map((d) => `${n0(d.gold)} at ${mmss(d.t)}`))}.` : ""}`,
      fix: "Back once you hold 1,000 gold.", shot: worst.shot || null, score: 35 + rich.reduce((s, d) => s + d.gold, 0) / 80 });
  }

  // 4. Behind the lane opponent (CS at 10, gold at 15), from before any time away only.
  const lane = laneReport(rec, ctx);
  if (lane) {
    const [r10, r15] = lane.rows;
    const csGap = !awayBefore(600) && r10.opp.cs != null && r10.me.cs != null ? r10.opp.cs - r10.me.cs : null;
    const goldGap = !awayBefore(900) && r15.opp.gold != null && r15.me.gold != null ? r15.opp.gold - r15.me.gold : null;
    const csBar = role === "Jungle" ? 20 : 15;
    const csFlag = role !== "Support" && csGap != null && csGap >= csBar;
    const goldFlag = goldGap != null && goldGap >= 1000;
    if (csFlag || goldFlag) {
      const parts = [];
      if (csGap != null && role !== "Support") parts.push(`${r10.me.cs} CS to ${r10.opp.cs} at 10:00`);
      if (goldGap != null) parts.push(goldGap > 0 ? `${n0(goldGap)} gold behind at 15:00` : `${n0(-goldGap)} gold ahead at 15:00`);
      const behindMode = String(rec.import?.mode || "").toLowerCase() === "behind";
      cands.push({ id: "behind-lane", t: goldFlag && !csFlag ? 900 : 600, title: `Behind ${champ(opp, ctx)}`,
        number: `${parts.join(". ")}.`,
        fix: csFlag ? "Last-hit before you trade." : behindMode ? "Play for the first item." : "Pick Even / Behind in the build page.",
        shot: null, score: 30 + Math.max(csFlag ? csGap * 1.8 : 0, goldFlag ? goldGap / 40 : 0) });
    }
  }

  // 5. First item late.
  if (role !== "Support") {
    const mine = completedBuys(rec, rec.me, info).find((c) => !c.boots);
    const theirs = opp ? completedBuys(rec, opp.i, info).find((c) => !c.boots) : null;
    if (mine && theirs && mine.t - theirs.t >= 180 && !awayBefore(mine.t)) {
      cands.push({ id: "first-item-late", t: mine.t, title: "First item late",
        number: `${mine.name} at ${mmss(mine.t)}. ${champ(opp, ctx)} finished ${theirs.name} at ${mmss(theirs.t)}.`,
        fix: "Back once you can buy a full component.", shot: null, score: 30 + ((mine.t - theirs.t) / 60) * 8 });
    }
  }

  // 6. Deaths in one stretch.
  if (deaths.length >= 3) {
    const early = deaths.filter((d) => d.t < 840);
    let best = null;
    if (early.length >= 3) best = { list: early, label: `${early.length} deaths before 14:00`, early: true };
    for (const d0 of deaths) {                                  // any 6-minute window
      const win = deaths.filter((d) => d.t >= d0.t && d.t < d0.t + 360);
      if (win.length >= 3 && (!best || win.length > best.list.length)) best = { list: win, label: `${win.length} deaths in ${mmss(win.at(-1).t - win[0].t)}`, early: false };
    }
    if (best) {
      const last = best.list.at(-1).t;
      const taken = (rec.objectives || []).filter((o) => o.team === "theirs" && o.t >= best.list[0].t && o.t <= last + 75 && o.kind !== "Tower");
      const first = best.list[0];
      cands.push({ id: "death-cluster", t: first.t, title: best.early ? "Early deaths" : "Deaths in a row",
        number: `${best.label}, from ${mmss(first.t)}.${taken.length ? ` They took ${taken.map((o) => o.kind).join(" and ")} meanwhile.` : ""}`,
        fix: best.early ? "Play for farm until your first item." : "Stay with your team after the first death.",
        shot: first.shot || null, score: 30 + best.list.length * 8 + taken.length * 6 });
    }
  }

  // 7. No Control Wards in a long game.
  if (me.final.controlWards === 0 && played >= 1200) {
    cands.push({ id: "no-control-ward", t: null, title: "No Control Wards",
      number: `0 bought in ${Math.round(played / 60)} minutes.`, fix: "Buy one every back.", shot: null, score: 24 });
  }

  const findings = cands.sort((a, b) => b.score - a.score).slice(0, MAX_FINDINGS)
    .sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9))                // by time, the whole-game ones last
    .map((f) => ({ ...f, when: f.t == null ? null : mmss(f.t), score: Math.round(f.score) }));
  return { findings, skipped: null };
}

// Everything the view needs from one record.
export function review(rec, ctx = {}) {
  const a = analyze(rec, ctx);
  return { ...a, away: awayTimes(rec), lane: laneReport(rec, ctx), build: buildReport(rec, ctx), damage: damageTaken(rec) };
}

// ── the scoreboard, the tiles and the chart ─────────────────────────────────
const LANES = ["Top", "Jungle", "Mid", "Bot", "Support"];
const laneRank = (p) => { const i = LANES.indexOf(p.pos); return i < 0 ? LANES.length : i; };

// Your team first, lanes in order. Null when the client gave no end-of-game numbers.
export function scoreboard(rec) {
  const me = pl(rec, rec.me);
  if (!me?.final) return null;
  const withFinal = rec.players.filter((p) => p.final);
  const won = rec.result === "win" ? true : rec.result === "loss" ? false : null;
  const teams = [me.team, me.team === "blue" ? "red" : "blue"].map((team, t) => {
    const list = withFinal.filter((p) => p.team === team).sort((a, b) => laneRank(a) - laneRank(b));
    const kills = list.reduce((n, p) => n + p.final.kills, 0);
    return { team, mine: t === 0, won: won == null ? null : (t === 0) === won, kills,
      gold: list.reduce((n, p) => n + p.final.gold, 0),
      players: list.map((p) => ({ i: p.i, champ: p.champ, champId: p.champId, pos: p.pos, me: !!p.me, opp: !!p.opp, ...p.final,
        kp: kills ? Math.round((100 * (p.final.kills + p.final.assists)) / kills) : null })) };
  });
  const all = teams.flatMap((t) => t.players);
  const taken = (p) => p.magicTaken + p.physTaken + p.trueTaken;
  return { teams, maxDmg: Math.max(1, ...all.map((p) => p.dmg)), maxTaken: Math.max(1, ...all.map(taken)) };
}

// Who was best in the game at four plain numbers. No MVP: that would be a score of our own.
export function tiles(rec) {
  const all = scoreboard(rec)?.teams.flatMap((t) => t.players) || [];
  if (!all.length) return [];
  const kda = (p) => (p.kills + p.assists) / Math.max(1, p.deaths);
  const top = (id, label, of, show) => {
    const best = all.reduce((a, b) => (of(b) > of(a) || (of(b) === of(a) && b.me) ? b : a));
    return { id, label, i: best.i, champ: best.champ, champId: best.champId, me: best.me, value: show(best) };
  };
  return [
    top("cs", "Most CS", (p) => p.cs, (p) => n0(p.cs)),
    top("dmg", "Most damage", (p) => p.dmg, (p) => n0(p.dmg)),
    top("gold", "Most gold", (p) => p.gold, (p) => n0(p.gold)),
    top("kda", "Best KDA", kda, (p) => `${p.kills}/${p.deaths}/${p.assists}`),
  ];
}

// You against your lane opponent, minute by minute: only the minutes both lines have.
export function chartLines(rec, metric = "cs") {
  const a = rec.series?.[rec.me]?.[metric], b = rec.opp == null ? null : rec.series?.[rec.opp]?.[metric];
  if (!a || !b) return null;
  const points = [];
  for (let m = 0; m < Math.min(a.length, b.length); m++) {
    if (Number.isFinite(a[m]) && Number.isFinite(b[m])) points.push({ m, me: a[m], opp: b[m] });
  }
  return points.length >= 5 ? points : null;
}
