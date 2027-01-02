// FRGE.GG postgame recorder (Electron main process).
//
//   * Watches the League client's gameflow phase. When an eligible game (Ranked
//     Solo/Flex, Normal Draft/Blind) starts it polls Riot's official Live Client
//     Data API (https://127.0.0.1:2999) and keeps a LIGHT data log. No video, no
//     overlay, no notification: nothing is shown until the game is over.
//   * On each of the local player's deaths it takes ONE downscaled picture of the
//     GAME WINDOW (desktopCapturer) for the player's own review afterwards. Never the
//     whole screen or another program. Fire-and-forget: it never blocks the poll.
//   * When the game ends it reads the client's end-of-game block, match-history
//     game and timeline, merges everything into one record (postgameRecord.cjs),
//     writes Documents\FRGE.GG\games\<id>.json, keeps the last 200, and brings
//     the window forward.
//   * On first run it back-fills the last 20 eligible games from the client's
//     match history (no item timing, no screen grabs).
// Settings > After a game switches all of it, or only the pictures, off.
// The analysis itself is in the renderer (src/data/postgame.js).

const fs = require("fs");
const path = require("path");
const https = require("https");
const { LiveTracker, buildRecord, eligibleQueue, pickGameWindow, importFor, QUEUES } = require("./postgameRecord.cjs");

const KEEP = 200;
const SHOT_W = 960;
const BACKFILL_N = 20;
const posInt = (v) => { const n = Number(v); return Number.isSafeInteger(n) && n >= 0 ? n : null; };
const SAFE_KEY = /^[A-Za-z0-9]{1,40}$/;              // "_meta" and "_live" are ours, not games
const SAFE_SHOT = /^[A-Za-z0-9]{1,40}\/[A-Za-z0-9_-]{1,40}\.jpg$/;

// ── Live Client Data API (official, local, self-signed cert) ──────────────
function gameGet(p) {
  return new Promise((resolve) => {
    const req = https.request({ hostname: "127.0.0.1", port: 2999, path: p, method: "GET", rejectUnauthorized: false, timeout: 2500 },
      (res) => {
        let out = "";
        res.on("data", (c) => (out += c));
        res.on("end", () => { try { resolve(res.statusCode === 200 ? JSON.parse(out) : null); } catch { resolve(null); } });
      });
    req.on("error", () => resolve(null));
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.end();
  });
}

// dir, liveGet, wait and start are for the tests (helpers/tests/postgameRecorder.test.mjs).
function init({ app, ipcMain, shell, desktopCapturer, getWin, reveal, lcu, getCreds, log,
  dir = process.env.FRGE_GAMES_DIR || path.join(app.getPath("documents"), "FRGE.GG", "games"),
  liveGet = gameGet, wait: sleep = (ms) => new Promise((r) => setTimeout(r, ms)), start = true }) {
  const say = (...a) => { try { (log?.info || console.log)("[postgame]", ...a); } catch { /* ignore */ } };
  // Every path is built here, from a plain key only: nothing read from a file or the page
  // can point outside the games folder.
  const safe = (k) => { if (typeof k !== "string" || !SAFE_KEY.test(k)) throw new Error("bad game key"); return k; };
  const file = (k) => path.join(dir, `${safe(k)}.json`);
  const metaFile = path.join(dir, "_meta.json");
  // The game being played, so a restart can carry on. Not in Documents, and gone as soon as
  // the game is saved, skipped or switched off, or four hours old.
  const liveFile = path.join(app.getPath("userData"), "postgame-live.json");
  const readLive = () => { try { const p = JSON.parse(fs.readFileSync(liveFile, "utf8")); return Date.now() - p.startedAt < 4 * 3600e3 ? p : null; } catch { return null; } };
  const dropLive = () => { try { fs.rmSync(liveFile, { force: true }); } catch { /* ignore */ } };
  if (!readLive()) dropLive();
  const ensureDir = () => { try { fs.mkdirSync(dir, { recursive: true }); return true; } catch { return false; } };

  // ── small persisted settings / state ──────────────────────────────────────
  let meta = { on: true, shots: true, backfillDone: false };
  try { meta = { ...meta, ...JSON.parse(fs.readFileSync(metaFile, "utf8")) }; } catch { /* first run */ }
  const saveMeta = () => { if (ensureDir()) { try { fs.writeFileSync(metaFile, JSON.stringify(meta)); } catch { /* ignore */ } } };

  let importCtx = null;                 // the last build that reached the client
  let state = { logging: false, backfill: "idle" };
  const emit = (ev) => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send("frge:pg-event", ev); };

  // ── the store ─────────────────────────────────────────────────────────────
  function summary(r, key) {
    const me = r.players.find((p) => p.me), opp = r.players.find((p) => p.opp);
    return { key, gameId: r.gameId, savedAt: r.savedAt, source: r.source, queue: r.queue, result: r.result, length: r.length,
      champ: me?.champ || "", champId: me?.champId || 0, pos: me?.pos || null,
      oppChamp: opp?.champ || "", oppChampId: opp?.champId || 0,
      kda: me?.final ? [me.final.kills, me.final.deaths, me.final.assists] : null };
  }
  function readIndex() {
    const out = [];
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => n.endsWith(".json") && SAFE_KEY.test(n.slice(0, -5))); } catch { return out; }
    for (const n of names) {
      try { out.push(summary(JSON.parse(fs.readFileSync(path.join(dir, n), "utf8")), n.slice(0, -5))); } catch { /* skip a bad file */ }
    }
    return out.sort((a, b) => b.savedAt - a.savedAt);
  }
  function prune() {
    const all = readIndex();
    for (const s of all.slice(KEEP)) {
      try { remove(s.key); } catch { /* ignore */ }
    }
  }
  function remove(key) {
    fs.rmSync(file(key), { force: true });
    fs.rmSync(path.join(dir, safe(key)), { recursive: true, force: true });
  }
  function write(rec) {
    if (!ensureDir()) return false;
    fs.writeFileSync(file(rec.key), JSON.stringify(rec));
    prune();
    return true;
  }

  // ── screen grab ───────────────────────────────────────────────────────────
  const blank = (img) => {
    try {
      const b = img.toBitmap(); const step = Math.max(4, Math.floor(b.length / 4 / 200)) * 4;
      let lit = 0;
      for (let i = 0; i < b.length; i += step) if (b[i] + b[i + 1] + b[i + 2] > 24) lit++;
      return lit < 4;
    } catch { return false; }
  };
  async function grab() {
    const sources = await Promise.race([
      desktopCapturer.getSources({ types: ["window"], thumbnailSize: { width: SHOT_W, height: 600 }, fetchWindowIcons: false }),
      sleep(4000).then(() => null),
    ]);
    const win = pickGameWindow(sources);
    if (!win || win.thumbnail.isEmpty() || blank(win.thumbnail)) return null;   // full screen exclusive gives a black one
    const img = win.thumbnail;
    return (img.getSize().width > SHOT_W ? img.resize({ width: SHOT_W, quality: "good" }) : img).toJPEG(72);
  }
  let shotChain = Promise.resolve();
  function shootDeath(L, death, n) {
    const wanted = () => meta.on && meta.shots && !L.cancelled;    // asked again after the picture: it may be switched off meanwhile
    if (!wanted()) return;
    shotChain = shotChain.then(async () => {
      try {
        const jpeg = wanted() ? await grab() : null;
        if (!jpeg || !wanted() || !ensureDir()) return;
        const sub = path.join(dir, L.key);
        fs.mkdirSync(sub, { recursive: true });
        fs.writeFileSync(path.join(sub, `death-${n}.jpg`), jpeg);
        death.shot = `${L.key}/death-${n}.jpg`;
      } catch (e) { say("grab failed", e?.message); }
    });
  }

  // ── the in-game logger ────────────────────────────────────────────────────
  let L = null;                        // the game being logged
  let ignored = null;                  // gameId we decided not to log
  let finishing = null;                // the game being saved
  let gameLogged = false, revealed = false;   // one reveal per logged game
  const doReveal = () => { if (!gameLogged || revealed) return; revealed = true; reveal(); emit({ type: "pending" }); };
  let tickN = 0, busy = false;

  async function beginGame(creds) {
    const s = await lcu("GET", "/lol-gameflow/v1/session", creds).catch(() => null);
    if (!meta.on) return;
    const gd = s?.body?.gameData || {};
    const gameId = posInt(gd.gameId);
    const queueId = posInt(gd.queue?.id);
    const tag = gameId != null ? String(gameId) : "x";
    if (queueId == null && !gd.isCustomGame) return;                  // not filled in yet: ask again next time
    if (gd.isCustomGame || !eligibleQueue(queueId)) { ignored = tag; say("ignoring game", tag, "queue", queueId); return; }
    let tracker = new LiveTracker();
    let startedAt = Date.now(), ctx = importFor(importCtx, startedAt);
    let key = gameId != null ? String(gameId) : `t${startedAt}`;
    const prev = readLive();               // carry on after an app restart mid-game
    if (prev?.key === key) { tracker = new LiveTracker(prev.tracker); startedAt = prev.startedAt; ctx = prev.ctx || ctx; say("resumed", key); }
    L = { key, gameId, queueId, startedAt, tracker, ctx, lastSave: 0 };
    tracker.onDeath = (d, n) => shootDeath(L, d, n);
    state.logging = true; gameLogged = true; revealed = false;
    say("logging", key, QUEUES[queueId]);
  }

  async function liveTick() {
    if (!L || busy) return;
    busy = true;
    try {
      tickN++;
      const ev = await liveGet("/liveclientdata/eventdata");
      if (ev?.Events) L.tracker.ingestEvents(ev.Events);
      if (tickN % 5 === 0) {
        const all = await liveGet("/liveclientdata/allgamedata");
        if (all) L.tracker.ingest(all);
      }
      if (Date.now() - L.lastSave > 60000 && L.tracker.samples > 0) {
        L.lastSave = Date.now();
        fs.writeFileSync(liveFile, JSON.stringify({ key: L.key, startedAt: L.startedAt, ctx: L.ctx, tracker: L.tracker.snapshot() }));
      }
    } catch (e) { say("tick", e?.message); } finally { busy = false; }
  }

  async function fetchRetry(fn, tries, gap) {
    for (let i = 0; i < tries; i++) {
      const r = await fn().catch(() => null);
      if (r && r.status === 200 && r.body && typeof r.body === "object") return r;
      await sleep(gap);
    }
    return null;
  }

  async function finish(creds) {
    if (!L || finishing) return;
    const game = finishing = L; L = null; state.logging = false;
    const t0 = Date.now();
    try {
      if (game.tracker.samples === 0 && !game.tracker.deaths.length) say("no live samples were collected");
      await shotChain.catch(() => {});                           // let a pending grab land
      let eog = null, mh = null, tl = null, puuid = null;
      const e = await fetchRetry(() => lcu("GET", "/lol-end-of-game/v1/eog-stats-block", creds), 20, 2000);
      eog = e?.body || null;
      if (eog) doReveal();
      const gameId = game.gameId ?? posInt(eog?.gameId);
      const sm = await lcu("GET", "/lol-summoner/v1/current-summoner", creds).catch(() => null);
      puuid = sm?.body?.puuid || null;
      let delay = null;
      if (gameId != null) {
        const m = await fetchRetry(() => lcu("GET", `/lol-match-history/v1/games/${gameId}`, creds), 24, 5000);
        mh = m?.body || null;
        if (mh) {
          delay = Math.round((Date.now() - t0) / 1000);
          const t = await fetchRetry(() => lcu("GET", `/lol-match-history/v1/game-timelines/${gameId}`, creds), 6, 4000);
          tl = t?.body || null;
        }
      }
      let key = game.key;
      if (gameId != null && key !== String(gameId)) {            // the id was unknown at the start
        const nk = String(gameId);
        try { fs.renameSync(path.join(dir, key), path.join(dir, nk)); } catch { /* no shots */ }
        for (const d of game.tracker.deaths) if (d.shot) d.shot = d.shot.replace(key + "/", nk + "/");
        key = nk;
      }
      const rec = buildRecord({ live: game.tracker.snapshot(), eog, mh, tl,
        meta: { gameId, key, queueId: game.queueId ?? mh?.queueId, mePuuid: puuid, savedAt: Date.now(), mhDelaySec: delay, source: "live" },
        ctx: game.ctx });
      // the snapshot's deaths are copies; carry the shot paths that landed after it
      rec.deaths = rec.deaths.map((d, i) => ({ ...d, shot: game.tracker.deaths[i]?.shot ?? d.shot ?? null }));
      if (game.cancelled) { remove(key); emit({ type: "off" }); return; }                // switched off while it was being saved
      if (rec.result === "remake" || rec.length < 300) { say("remake / too short, not saved"); remove(key); emit({ type: "none" }); }
      else if (write(rec)) { say("saved", key); emit({ type: "saved", key }); }
      else emit({ type: "failed" });
    } catch (e) {
      say("finish failed", e?.message);
      emit({ type: "failed" });
    } finally { finishing = null; dropLive(); }
  }

  // Switched off: drop the game being played or saved, and its pictures once the last one lands.
  function cancel() {
    for (const g of [L, finishing]) if (g) { g.cancelled = true; shotChain = shotChain.then(() => remove(g.key)).catch(() => {}); }
    L = null; state.logging = false;
    dropLive();
  }

  // ── back-fill ─────────────────────────────────────────────────────────────
  async function backfill(creds) {
    if (state.backfill === "running") return;
    state.backfill = "running";
    try {
      const sm = await lcu("GET", "/lol-summoner/v1/current-summoner", creds);
      const puuid = sm.body?.puuid;
      const picked = [];
      for (let beg = 0; beg < 60 && picked.length < BACKFILL_N; beg += 20) {
        const r = await lcu("GET", `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${beg}&endIndex=${beg + 19}`, creds);
        if (r.status !== 200) { state.backfill = "idle"; return; }
        const games = r.body?.games?.games || [];
        if (!games.length) break;
        for (const g of games) if (picked.length < BACKFILL_N && eligibleQueue(g.queueId) && num(g.gameDuration) >= 300) picked.push(g.gameId);
      }
      let done = 0;
      for (const id of picked) {
        if (L || !meta.on) { state.backfill = "idle"; return; }                  // a game started: pause, resume next time
        if (fs.existsSync(file(String(id)))) { done++; continue; }
        const m = await lcu("GET", `/lol-match-history/v1/games/${id}`, creds).catch(() => null);
        if (m?.status !== 200 || !m.body) continue;
        const t = await lcu("GET", `/lol-match-history/v1/game-timelines/${id}`, creds).catch(() => null);
        const rec = buildRecord({ live: null, eog: null, mh: m.body, tl: t?.status === 200 ? t.body : null,
          meta: { gameId: id, key: String(id), queueId: m.body.queueId, mePuuid: puuid, savedAt: num(m.body.gameCreation) || Date.now(), source: "backfill" }, ctx: null });
        if (rec.me != null && meta.on) { write(rec); done++; }
        await sleep(400);
      }
      if (!meta.on) { state.backfill = "idle"; return; }
      meta.backfillDone = true; saveMeta();
      state.backfill = "done";
      say("backfill", done, "of", picked.length);
      emit({ type: "list" });
    } catch (e) { state.backfill = "idle"; say("backfill failed", e?.message); }
  }
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  // ── the phase watcher ─────────────────────────────────────────────────────
  let phaseBusy = false, pending = null;
  async function phaseTick() {
    if (phaseBusy || (!meta.on && !L)) return;
    phaseBusy = true;
    try {
      const creds = await getCreds();
      if (!creds) return;
      const r = await lcu("GET", "/lol-gameflow/v1/gameflow-phase", creds).catch(() => null);
      const phase = r?.status === 200 && typeof r.body === "string" ? r.body : null;
      if (!phase) return;
      const playing = phase === "InProgress" || phase === "Reconnect" || phase === "GameStart";
      const over = phase === "WaitingForStats" || phase === "PreEndOfGame" || phase === "EndOfGame";
      if (playing && meta.on && !L && !finishing && ignored == null) await beginGame(creds);
      if (!playing) ignored = null;
      if (L && (over || (!playing && phase !== "None" && phase !== "Reconnect"))) {
        // game ended (or the client moved on): read the results and save
        pending = finish(creds);
      }
      if (phase === "EndOfGame") doReveal();
      if (meta.on && !playing && !L && !finishing && !meta.backfillDone && state.backfill !== "running" && (phase === "None" || phase === "Lobby")) pending = backfill(creds);
    } catch (e) { say("phase", e?.message); } finally { phaseBusy = false; }
  }

  // ── IPC ───────────────────────────────────────────────────────────────────
  ipcMain.handle("frge:pg-list", () => readIndex());
  ipcMain.handle("frge:pg-get", (_e, key) => {
    if (typeof key !== "string" || !SAFE_KEY.test(key)) return null;
    try { return JSON.parse(fs.readFileSync(file(key), "utf8")); } catch { return null; }
  });
  ipcMain.handle("frge:pg-shot", (_e, rel) => {
    if (typeof rel !== "string" || !SAFE_SHOT.test(rel)) return null;
    try { return "data:image/jpeg;base64," + fs.readFileSync(path.join(dir, rel)).toString("base64"); } catch { return null; }
  });
  ipcMain.handle("frge:pg-delete", (_e, key) => {
    if (typeof key !== "string" || !SAFE_KEY.test(key)) return false;
    try { remove(key); return true; } catch { return false; }
  });
  ipcMain.handle("frge:pg-open-folder", async () => { ensureDir(); return shell.openPath(dir); });
  ipcMain.handle("frge:pg-settings", (_e, patch) => {
    if (patch && typeof patch === "object") {
      for (const k of ["on", "shots"]) if (typeof patch[k] === "boolean") meta[k] = patch[k];
      if (!meta.on) cancel();
      saveMeta();
    }
    return { on: meta.on, shots: meta.shots, logging: state.logging, backfill: state.backfill };
  });

  if (start) {
    setInterval(phaseTick, 3000);
    setInterval(liveTick, 1000);
  }

  return {
    // called by frge:apply-build once the client accepted the build
    setImportContext(c) {
      if (!c || typeof c !== "object") return;
      importCtx = { champ: String(c.champ || ""), champDd: String(c.champDd || ""), championId: posInt(c.championId), role: String(c.role || ""), altLabel: c.altLabel || null,
        foe: c.foe || null, mode: c.mode || null, plan: c.plan || null, blocks: Array.isArray(c.blocks) ? c.blocks.slice(0, 20) : [], at: Date.now() };
    },
    // for the tests
    _phaseTick: phaseTick, _liveTick: liveTick, _idle: async () => { await pending; await shotChain; },
  };
}

module.exports = { init };
