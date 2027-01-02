// The post-game breakdown: what is saved about a game, what it says went wrong, and what the screen shows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { scenarios, recordOf } from "./postgame-fixtures.mjs";
import { CHAMPS } from "../../src/data/champs/index.js";
import { buildExport } from "../../src/data/lcuExport.js";
import { review, buildItemInfo, scoreboard, tiles, chartLines, buildReport, importContext, KEY_TO_DD, MAX_FINDINGS, awayTimes } from "../../src/data/postgame.js";

const require = createRequire(import.meta.url);
const { LiveTracker, buildRecord, eligibleQueue } = require("../../electron/postgameRecord.cjs");
const info = buildItemInfo();
const rec = (name, opts) => recordOf(scenarios[name](), opts);
const ids = (r) => review(r, { info }).findings.map((f) => f.id);
const finding = (r, id) => review(r, { info }).findings.find((f) => f.id === id);

test("no other player's name, Riot ID or account id is saved", () => {
  for (const name of Object.keys(scenarios)) for (const backfill of [false, true]) {
    const text = JSON.stringify(rec(name, { backfill }));
    assert.doesNotMatch(text, /Fixture|puuid-|EUW|"_/i, `${name}, backfill ${backfill}`);
  }
});
test("ranked and normals only", () => {
  assert.deepEqual([420, 440, 400, 430, 450, 2400, 1700, 0, null].filter((q) => eligibleQueue(q)), [420, 440, 400, 430]);
});
test("a clean win finds nothing wrong", () => {
  assert.deepEqual(ids(rec("cleanWin")), []);
});
test("a stomp: behind in lane, early deaths, each with its time", () => {
  const r = rec("stompLoss"), found = ids(r);
  assert.ok(found.includes("behind-lane") && found.includes("death-cluster"), String(found));
  assert.match(finding(r, "behind-lane").number, /48 CS to 71 at 10:00/);
  assert.equal(finding(r, "death-cluster").when, "3:50");
  assert.equal(finding(r, "death-cluster").shot, "7002/death-1.jpg");
  assert.equal(finding(r, "gold-at-death").number, "1,596 gold unspent at 9:20. Also 1,188 at 7:20 and 1,375 at 17:55.");
});
test("magic damage with no magic resist names the item that was planned", () => {
  const f = finding(rec("magicLane"), "no-mr");
  assert.match(f.number, /61% of the damage you took was magic/);
  assert.match(f.fix, /Maw of Malmortius/);
});
test("never more than five findings, in the order they happened, then the whole-game ones", () => {
  for (const name of Object.keys(scenarios)) {
    const f = review(rec(name), { info }).findings;
    assert.ok(f.length <= MAX_FINDINGS);
    assert.deepEqual(f.map((x) => x.t ?? 1e9), f.map((x) => x.t ?? 1e9).sort((a, b) => a - b));
  }
});
test("a remake or a five-minute surrender isn't judged", () => {
  const r = rec("stompLoss");
  assert.deepEqual(review({ ...r, length: 600 }, { info }).findings, []);
  assert.deepEqual(review({ ...r, result: "remake" }, { info }).findings, []);
});
test("nothing is compared with another site's numbers", () => {
  const r = rec("magicLane");
  const alone = { ...r, buys: { [r.me]: [{ t: 1500, add: [3071], rm: [] }] } };   // a very late first item, opponent's buys unknown
  assert.ok(!review(alone, { info }).findings.some((f) => f.id === "first-item-late"));
});
test("an older game from the client's history still gets its lane, without item times", () => {
  const r = rec("backfill", { backfill: true });
  assert.equal(r.timing, false);
  assert.equal(r.source, "backfill");
  assert.match(finding(r, "behind-lane").number, /52 CS to 76 at 10:00/);
});
test("the scoreboard: your team first, lanes in order, your opponent marked", () => {
  const s = scoreboard(rec("stompLoss"));
  assert.deepEqual(s.teams.map((t) => t.players.map((p) => p.pos)), Array(2).fill(["Top", "Jungle", "Mid", "Bot", "Support"]));
  assert.equal(s.teams[0].mine, true);
  assert.deepEqual(s.teams.map((t) => t.won), [false, true]);
  assert.equal(s.teams[0].players[0].me, true);
  assert.equal(s.teams[1].players[0].opp, true);
  assert.equal(s.maxDmg, Math.max(...s.teams.flatMap((t) => t.players.map((p) => p.dmg))));
  const team = s.teams[0], kills = team.players.reduce((n, p) => n + p.kills, 0);
  assert.equal(team.players[0].kp, Math.round(100 * (team.players[0].kills + team.players[0].assists) / kills));
});
test("the tiles name who was best, and never an MVP", () => {
  const r = rec("cleanWin"), t = tiles(r);
  assert.deepEqual(t.map((x) => x.id), ["cs", "dmg", "gold", "kda"]);
  assert.equal(t.find((x) => x.id === "dmg").i, r.me);
  assert.ok(t.find((x) => x.id === "dmg").me);
});
test("the chart uses only the minutes both players have", () => {
  const r = rec("stompLoss"), cs = chartLines(r);
  assert.ok(cs.length >= 20 && cs.every((p) => Number.isFinite(p.me) && Number.isFinite(p.opp)));
  assert.deepEqual(cs.find((p) => p.m === 10), { m: 10, me: 48, opp: 71 });
  assert.ok(chartLines(r, "gold").at(-1).opp > 14000);
  const holed = structuredClone(r); holed.series[r.opp].cs[10] = null;
  assert.equal(chartLines(holed).some((p) => p.m === 10), false);
  assert.equal(chartLines({ ...r, opp: null }), null);
});
test("missing end-of-game numbers never break the screen", () => {
  const sim = scenarios.stompLoss();
  const r = buildRecord({ live: sim.live, eog: null, mh: null, tl: null, meta: sim.meta, ctx: null });
  assert.equal(r.result, "unknown");
  assert.deepEqual(review(r, { info }).findings, []);
  assert.equal(scoreboard(r), null);
  assert.deepEqual(tiles(r), []);
});
test("a restart in the middle of a game carries on", () => {
  const a = scenarios.stompLoss().live, b = new LiveTracker(JSON.parse(JSON.stringify(a))).snapshot();
  assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(a)));
});
test("champion ids become Data Dragon names", () => {
  assert.equal(KEY_TO_DD[80], "Pantheon");
});
test("what was imported is remembered as the plan, in the order it was shown", () => {
  const c = CHAMPS.find((x) => x.dd === "Pantheon"), foe = CHAMPS.find((x) => x.dd === "Mordekaiser");
  for (const f of [foe, null]) {
    const exp = buildExport(c, "Top", null, null, null, null, f, { mode: "behind", enemies: [] });
    const ctx = importContext({ champ: c, role: "Top", foe: f?.display || null, mode: "behind", exp });
    assert.equal(ctx.championId, 80);
    assert.equal(ctx.champ, "Pantheon");
    const names = ctx.plan.phases.flatMap((p) => p.items.map((i) => i.name));
    assert.ok(names.length >= 4, String(names));
    assert.ok(JSON.stringify(ctx).length < 6000);
    const r = { ...rec("stompLoss"), import: ctx };
    assert.ok(buildReport(r, { info }).planned.every((p) => p.id != null), "every planned item has an id");
  }
});
test("the build row: what you finished with, when, and what was left out", () => {
  const b = buildReport(rec("stompLoss"), { info });
  assert.equal(b.imported, true);
  assert.ok(b.finalItems.some((i) => i.name === "Eclipse" && i.t === 1000));
  assert.deepEqual(b.planned.filter((p) => !p.bought).map((p) => p.name), ["Death's Dance", "Thornmail"]);
  const old = buildReport(rec("backfill", { backfill: true }), { info });
  assert.equal(old.imported, false);
  assert.ok(old.finalItems.every((i) => i.t == null));
});

// ── disconnected for part of the game ───────────────────────────────────────
// Nothing earned from minute `from` to `to`: CS and XP stand still, gold only trickles, and the live log has a hole.
function disconnect(r, from, to, { log = true } = {}) {
  const c = structuredClone(r), s = c.series[c.me];
  for (let m = from; m <= to; m++) {
    s.cs[m] = s.cs[from]; s.xp[m] = s.xp[from]; s.lvl[m] = s.lvl[from]; s.gold[m] = s.gold[from] + 122 * (m - from);
    if (log && m < to) s.k[m] = s.d[m] = s.a[m] = null;
  }
  return c;
}
test("time away is found, and a long death or a walk back isn't", () => {
  const r = rec("cleanWin");
  assert.deepEqual(awayTimes(r), []);
  assert.deepEqual(awayTimes(disconnect(r, 12, 14, { log: false })), []);
  assert.deepEqual(awayTimes(disconnect(r, 12, 15, { log: false })), [{ from: 720, to: 900 }]);
  assert.deepEqual(awayTimes(disconnect(r, 11, 20)), [{ from: 660, to: 1200 }]);
});
test("the hole in the live log widens the time away, but is not enough by itself", () => {
  const r = disconnect(rec("cleanWin"), 13, 20), s = r.series[r.me];
  s.k[11] = s.k[12] = null;                              // the turret's XP came in after the cut
  assert.deepEqual(awayTimes(r), [{ from: 660, to: 1200 }]);
  const played = structuredClone(rec("cleanWin"));       // FRGE was closed, the player was not
  for (let m = 8; m < 15; m++) played.series[played.me].k[m] = null;
  assert.deepEqual(awayTimes(played), []);
});
test("a disconnect isn't read as falling behind in lane", () => {
  const r = disconnect(rec("cleanWin"), 11, 20);
  r.series[r.opp].gold[15] = r.series[r.me].gold[15] + 2400;
  assert.deepEqual(ids(r), []);
});
test("what happened before the disconnect still counts", () => {
  const f = finding(disconnect(rec("stompLoss"), 11, 20), "behind-lane");
  assert.equal(f.number, "48 CS to 71 at 10:00.");
});
test("no CS comparison when the disconnect came before 10:00", () => {
  assert.ok(!ids(disconnect(rec("stompLoss"), 5, 12)).includes("behind-lane"));
});
test("a first item delayed by a disconnect isn't late, and deaths while away aren't yours", () => {
  const r = disconnect(rec("magicLane"), 14, 22);
  r.buys[r.me] = [{ t: 1500, add: [3071], rm: [] }];
  r.buys[r.opp] = [{ t: 700, add: [3071], rm: [] }];
  r.deaths = [850, 900, 1000, 1100].map((t) => ({ t, gold: 2000, by: "Vi", assists: 0, assistChamps: [], shot: null }));
  const found = ids(r);
  for (const id of ["first-item-late", "death-cluster", "gold-at-death"]) assert.ok(!found.includes(id), id);
});
test("a game mostly spent away isn't judged", () => {
  const v = review(disconnect(rec("stompLoss"), 4, 22), { info });
  assert.deepEqual([v.findings, v.skipped], [[], "away"]);
});
test("a game with no minute-by-minute numbers has no time away", () => {
  assert.deepEqual(awayTimes({ ...rec("cleanWin"), series: {} }), []);
  assert.deepEqual(awayTimes({ ...rec("cleanWin"), me: null }), []);
});
