// The recorder end to end, with a pretend League client, game and screen: no Electron, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scenarios } from "./postgame-fixtures.mjs";

const require = createRequire(import.meta.url);
const { init } = require("../../electron/postgame.cjs");
const { pickGameWindow, importFor } = require("../../electron/postgameRecord.cjs");

const image = (w = 1920) => ({ isEmpty: () => false, toBitmap: () => Buffer.alloc(4000, 120), getSize: () => ({ width: w, height: 1080 }),
  resize: () => image(960), toJPEG: () => Buffer.from("jpeg") });
const GAME = { id: "window:1:0", name: "League of Legends (TM) Client", thumbnail: image() };
const BROWSER = { id: "window:2:0", name: "My bank - Browser", thumbnail: image() };
const LAUNCHER = { id: "window:3:0", name: "League of Legends", thumbnail: image() };

function rig({ sim = scenarios.stompLoss(), queue = 420, custom = false, sources = [BROWSER, GAME], history = [], during = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "frge-pg-"));
  const handlers = {}, events = [], calls = [];
  const s = { phase: "None", live: null, revealed: 0 };
  const replies = {
    "/lol-gameflow/v1/gameflow-phase": () => s.phase,
    "/lol-gameflow/v1/session": () => ({ gameData: { gameId: sim.meta.gameId, queue: { id: queue }, isCustomGame: custom } }),
    "/lol-end-of-game/v1/eog-stats-block": () => sim.eog,
    "/lol-summoner/v1/current-summoner": () => ({ puuid: "puuid-0" }),
  };
  const lcu = async (_m, p) => {
    calls.push(p);
    for (const k in during) if (p.includes(k)) during[k](handlers);
    if (replies[p]) return { status: 200, body: replies[p]() };
    if (p.includes("/current-summoner/matches")) return { status: 200, body: { games: { games: p.includes("begIndex=0") ? history : [] } } };
    if (p.includes("/game-timelines/")) return { status: 200, body: sim.tl };
    if (p.includes("/games/")) return { status: 200, body: sim.mh };
    return { status: 404, body: null };
  };
  const make = () => init({
    app: { getPath: () => dir }, dir, ipcMain: { handle: (n, f) => { handlers[n] = (...a) => f({}, ...a); } }, shell: { openPath: async () => "" },
    desktopCapturer: { getSources: async (o) => { calls.push(`capture:${o.types.join("+")}`); during.capture?.(handlers); return sources; } },
    getWin: () => ({ isDestroyed: () => false, webContents: { send: (_c, e) => events.push(e) } }),
    reveal: () => { s.revealed++; }, lcu, getCreds: async () => ({}), log: { info() {} },
    liveGet: async (p) => (s.live ? s.live[p.split("/").pop()] : null), wait: async () => {}, start: false,
  });
  return { dir, handlers, events, calls, s, make, pg: make(), files: () => fs.readdirSync(dir).filter((f) => !f.startsWith("_")).sort(),
    done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
const DEATH = { eventdata: { Events: [{ EventID: 1, EventName: "ChampionKill", EventTime: 230, VictimName: "FixtureMe", KillerName: "FixtureFoeLane", Assisters: [] }] } };
function sample(t) {
  const P = scenarios.stompLoss().P;
  return { allgamedata: { activePlayer: { riotIdGameName: "FixtureMe", currentGold: 400 }, gameData: { gameMode: "CLASSIC", gameTime: t, mapNumber: 11 },
    allPlayers: P.map((p) => ({ championName: p.champ, team: p.team, level: 3, position: "TOP", riotIdGameName: p.name.split("#")[0], items: [], scores: {} })) }, eventdata: { Events: [] } };
}
async function play(r, ticks = 10) {
  r.s.phase = "InProgress"; await r.pg._phaseTick();
  r.s.live = sample(200); for (let i = 0; i < ticks; i++) await r.pg._liveTick();
  r.s.live = { ...sample(232), ...DEATH }; for (let i = 0; i < 5; i++) await r.pg._liveTick();
  r.s.phase = "EndOfGame"; await r.pg._phaseTick(); await r.pg._idle();
}

test("only the game's own window is ever pictured", () => {
  assert.equal(pickGameWindow([BROWSER, LAUNCHER, GAME]), GAME);
  assert.equal(pickGameWindow([BROWSER, LAUNCHER, { id: "screen:0:0", name: "Entire screen", thumbnail: image() }]), null);
  assert.equal(pickGameWindow([{ ...GAME, id: "screen:0:0" }]), null);
  assert.equal(pickGameWindow([{ ...GAME, name: "League of Legends (TM) Client - Browser" }]), null);
  assert.equal(pickGameWindow([]), null);
});
test("a build counts as imported only when it went in for this game", () => {
  const ctx = { champ: "Pantheon", at: 1_000_000 };
  assert.equal(importFor(ctx, 1_000_000 + 10 * 60e3), ctx);
  assert.equal(importFor(ctx, 1_000_000 + 3 * 3600e3), null);
  assert.equal(importFor(null, 1_000_000), null);
});
test("a whole game: logged, one picture, saved, opened once", async () => {
  const r = rig();
  await play(r);
  assert.deepEqual(r.files(), ["7002", "7002.json"]);
  assert.deepEqual(r.calls.filter((c) => c.startsWith("capture")), ["capture:window"]);
  assert.equal(r.s.revealed, 1);
  assert.deepEqual(r.events.map((e) => e.type), ["pending", "saved"]);
  const [row] = r.handlers["frge:pg-list"]();
  assert.equal(row.key, "7002"); assert.equal(row.result, "loss");
  const rec = r.handlers["frge:pg-get"]("7002");
  assert.equal(rec.deaths[0].shot, "7002/death-1.jpg");
  assert.match(r.handlers["frge:pg-shot"]("7002/death-1.jpg"), /^data:image\/jpeg;base64,/);
  assert.doesNotMatch(JSON.stringify(rec), /Fixture|puuid-/);
  r.done();
});
test("the build you imported is kept with the game, in any client language", async () => {
  const r = rig();
  r.pg.setImportContext({ champ: "판테온", championId: 80, role: "Top", foe: "Darius", mode: "behind", plan: { phases: [{ title: "Lane", items: [{ name: "Eclipse" }] }] } });
  await play(r);
  const { import: imp } = r.handlers["frge:pg-get"]("7002");
  assert.equal(imp.foe, "Darius"); assert.equal(imp.plan.phases[0].items[0].name, "Eclipse");
  r.done();
});
test("without the game window there is no picture, and the game is still saved", async () => {
  const r = rig({ sources: [BROWSER] });
  await play(r);
  assert.deepEqual(r.files(), ["7002.json"]);
  r.done();
});
test("ARAM, Arena and custom games are left alone, and asked about once", async () => {
  for (const o of [{ queue: 450 }, { queue: 1700 }, { custom: true }]) {
    const r = rig(o);
    r.s.phase = "InProgress";
    for (let i = 0; i < 4; i++) await r.pg._phaseTick();
    assert.equal(r.calls.filter((c) => c.endsWith("gameflow/v1/session")).length, 1);
    r.s.phase = "EndOfGame"; await r.pg._phaseTick(); await r.pg._idle();
    assert.deepEqual(r.files(), []); assert.equal(r.s.revealed, 0);
    r.done();
  }
});
test("switched off, nothing is read or saved; pictures have their own switch", async () => {
  const off = rig();
  assert.equal(off.handlers["frge:pg-settings"]({ on: false }).on, false);
  await play(off);
  assert.deepEqual(off.files(), []); assert.equal(off.s.revealed, 0);
  off.s.phase = "None"; await off.pg._phaseTick(); await off.pg._idle();
  assert.ok(!off.calls.some((c) => c.includes("match-history")));
  off.make(); assert.equal(off.handlers["frge:pg-settings"]().on, false);   // remembered
  off.done();
  const noShots = rig();
  noShots.handlers["frge:pg-settings"]({ shots: false });
  await play(noShots);
  assert.deepEqual(noShots.files(), ["7002.json"]);
  assert.ok(!noShots.calls.some((c) => c.startsWith("capture")));
  noShots.done();
});
test("the first run fills in past games, without other queues", async () => {
  const sim = scenarios.backfill();
  const r = rig({ sim, history: [{ gameId: 7004, queueId: 420, gameDuration: 1740 }, { gameId: 1, queueId: 450, gameDuration: 1200 }, { gameId: 2, queueId: 420, gameDuration: 200 }] });
  r.s.phase = "Lobby"; await r.pg._phaseTick(); await r.pg._idle();
  assert.deepEqual(r.files(), ["7004.json"]);
  assert.equal(r.s.revealed, 0);
  r.done();
});
test("a remake leaves nothing behind", async () => {
  const sim = scenarios.stompLoss(); sim.eog.gameLength = 200; sim.eog.gameEndedInEarlySurrender = true;
  const r = rig({ sim });
  await play(r);
  assert.deepEqual(r.files(), []);
  r.done();
});
test("the page can only ask for its own games and pictures", () => {
  const r = rig();
  for (const bad of ["../secret", "..\\x", "a/b", "", null, 5, "_meta", "_live"]) assert.equal(r.handlers["frge:pg-get"](bad), null, String(bad));
  for (const bad of ["../a/b.jpg", "a/../../b.jpg", "a/b.png", "C:/x/y.jpg", null]) assert.equal(r.handlers["frge:pg-shot"](bad), null, String(bad));
  r.done();
});
test("a game can be deleted, with its pictures", async () => {
  const r = rig();
  await play(r);
  assert.equal(r.handlers["frge:pg-delete"]("../x"), false);
  assert.equal(r.handlers["frge:pg-delete"]("7002"), true);
  assert.deepEqual(r.files(), []);
  r.done();
});
test("a game file that lies about its name can't delete anything else", async () => {
  const r = rig();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "frge-keep-")); fs.writeFileSync(path.join(outside, "a.txt"), "x");
  const evil = { key: path.relative(r.dir, outside), savedAt: 1, players: [], result: "win", length: 1 };
  fs.writeFileSync(path.join(r.dir, "0001.json"), JSON.stringify(evil));
  for (let i = 0; i < 200; i++) fs.writeFileSync(path.join(r.dir, `9${i}.json`), JSON.stringify({ key: `9${i}`, savedAt: 1000 + i, players: [] }));
  await play(r);                                        // saving one more prunes the oldest
  assert.ok(fs.existsSync(path.join(outside, "a.txt")));
  assert.equal(fs.existsSync(path.join(r.dir, "0001.json")), false);
  assert.equal(r.handlers["frge:pg-list"]().length, 200);
  assert.ok(r.handlers["frge:pg-list"]().every((g) => /^[A-Za-z0-9]+$/.test(g.key)));
  fs.rmSync(outside, { recursive: true }); r.done();
});
test("switching it off stops what is already under way", async () => {
  const off = (h) => h["frge:pg-settings"]({ on: false });
  for (const at of ["gameflow/v1/session", "capture", "eog-stats-block", "/games/", "/game-timelines/"]) {
    const r = rig({ during: { [at]: off } });
    await play(r);
    assert.deepEqual(r.files(), [], at);
    assert.ok(!r.events.some((e) => e.type === "saved"), at);
    r.done();
  }
  const past = rig({ sim: scenarios.backfill(), history: [{ gameId: 7004, queueId: 420, gameDuration: 1740 }], during: { "/game-timelines/": off } });
  past.s.phase = "Lobby"; await past.pg._phaseTick(); await past.pg._idle();
  assert.deepEqual(past.files(), []);
  past.done();
  const noPic = rig({ during: { capture: (h) => h["frge:pg-settings"]({ shots: false }) } });
  await play(noPic);
  assert.deepEqual(noPic.files(), ["7002.json"]);
  noPic.done();
});
test("the unfinished game never stays behind", async () => {
  const live = (r) => path.join(r.dir, "postgame-live.json");
  const remake = scenarios.stompLoss(); remake.eog.gameLength = 200; remake.eog.gameEndedInEarlySurrender = true;
  for (const o of [{}, { sim: remake }]) {
    const r = rig(o);
    r.s.phase = "InProgress"; await r.pg._phaseTick();
    r.s.live = sample(200); for (let i = 0; i < 10; i++) await r.pg._liveTick();
    await r.pg._idle();
    assert.ok(fs.existsSync(live(r)), "kept while the game runs, for a restart");
    r.s.phase = "EndOfGame"; await r.pg._phaseTick(); await r.pg._idle();
    assert.equal(fs.existsSync(live(r)), false);
    r.done();
  }
  const old = rig();
  fs.writeFileSync(live(old), JSON.stringify({ key: "1", startedAt: Date.now() - 5 * 3600e3 }));
  old.make();
  assert.equal(fs.existsSync(live(old)), false);
  old.done();
});
