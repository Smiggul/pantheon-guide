// FRGE.GG postgame: the pure half of the recorder (no Electron, no network, so
// it can be tested in plain node). Two things live here:
//
//   LiveTracker   turns Riot's Live Client Data API samples into a light data
//                 log (per-minute CS / level / deaths for all ten players, the
//                 local player's unspent gold, inventory changes, deaths and
//                 objectives). It is NOT a recording and shows nothing in game.
//   buildRecord   merges that log with the League client's end-of-game block,
//                 match-history game and timeline into ONE game record, with
//                 every other player's identity removed.
//
// Privacy: other players' names exist only as a per-game salted hash while the
// game runs, and the record keeps champion, team and position only (Riot:
// "products cannot de-anonymize players"). Nothing here is ever sent anywhere.

const crypto = require("crypto");

// Queues the owner wants (2026-10-24): Ranked Solo/Duo, Flex, Normal Draft, Blind.
const QUEUES = { 420: "Ranked Solo", 440: "Ranked Flex", 400: "Normal Draft", 430: "Normal Blind" };
const eligibleQueue = (id) => Object.prototype.hasOwnProperty.call(QUEUES, Number(id));

const POS = { TOP: "Top", JUNGLE: "Jungle", MIDDLE: "Mid", MID: "Mid", BOTTOM: "Bot", BOT: "Bot", UTILITY: "Support", SUPPORT: "Support" };
const normPos = (p) => POS[String(p || "").toUpperCase()] || null;
// Match history (V4 shape) has lane + role instead of a position.
function posFromTimeline(tlm) {
  const lane = String(tlm?.lane || "").toUpperCase();
  const role = String(tlm?.role || "").toUpperCase();
  if (lane === "BOTTOM") return role.includes("SUPPORT") ? "Support" : "Bot";
  return POS[lane] || null;
}

// The one window the recorder may picture: the running game. Never the launcher, another
// program or the whole screen, so a browser or a chat can't end up in a game's folder.
const GAME_WINDOW = "League of Legends (TM) Client";
const pickGameWindow = (sources) =>
  (sources || []).find((s) => String(s?.id).startsWith("window:") && s.name === GAME_WINDOW) || null;

// The last imported build belongs to this game only if it went in shortly before the start.
const IMPORT_WINDOW = 30 * 60e3;
const importFor = (ctx, startedAt) => (ctx && startedAt - ctx.at < IMPORT_WINDOW ? ctx : null);

const nameKey = (s) => String(s || "").split("#")[0].trim().toLowerCase();
const newSalt = () => crypto.randomBytes(8).toString("hex");
const hashName = (salt, s) => (nameKey(s) ? crypto.createHash("sha1").update(salt + nameKey(s)).digest("hex").slice(0, 10) : "");
const idKeys = (p) => [p?.riotIdGameName, p?.summonerName, p?.riotId, p?.gameName].filter(Boolean);

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const minuteOf = (t) => Math.floor(Math.max(0, t) / 60);

// ── Live Client log ─────────────────────────────────────────────────────────
class LiveTracker {
  constructor(state) {
    const s = state || {};
    this.salt = s.salt || newSalt();
    this.players = s.players || [];       // [{k, champ, team, pos}]
    this.meK = s.meK || null;
    this.series = s.series || {};         // k -> {cs:[], lvl:[], k:[], d:[], a:[]}
    this.cur = s.cur || [];               // local player's unspent gold by minute
    this.inv = s.inv || {};               // k -> {id: count}  (last seen)
    this.buys = s.buys || {};             // k -> [{t, add:[], rm:[]}]
    this.deaths = s.deaths || [];         // local player's deaths
    this.objectives = s.objectives || [];
    this.seen = new Set(s.seen || []);    // event ids already handled
    this.lastMinute = s.lastMinute ?? -1;
    this.lastT = s.lastT || 0;
    this.samples = s.samples || 0;
    this.mode = s.mode || null;
    this.map = s.map || null;
    this.onDeath = null;                  // set by the recorder: (death) => void
  }

  snapshot() {
    return { salt: this.salt, players: this.players, meK: this.meK, series: this.series, cur: this.cur,
      inv: this.inv, buys: this.buys, deaths: this.deaths, objectives: this.objectives,
      seen: [...this.seen], lastMinute: this.lastMinute, lastT: this.lastT, samples: this.samples,
      mode: this.mode, map: this.map };
  }

  hash(name) { return hashName(this.salt, name); }
  playerByHash(k) { return this.players.find((p) => p.k === k) || null; }
  playerByName(name) { return this.playerByHash(this.hash(name)); }

  // One /liveclientdata/allgamedata sample.
  ingest(g) {
    const gt = num(g?.gameData?.gameTime);
    const all = Array.isArray(g?.allPlayers) ? g.allPlayers : [];
    if (!all.length) return;
    this.mode = g.gameData?.gameMode || this.mode;
    this.map = g.gameData?.mapNumber ?? this.map;
    this.lastT = gt;
    this.samples++;

    // Who is the local player: the allPlayers entry sharing a name with activePlayer.
    const act = g.activePlayer || {};
    const actKeys = new Set(idKeys(act).map(nameKey));
    // (Roster is rebuilt on every sample: positions fill in after the first minute.)
    const players = all.map((p) => {
      const k = this.hash(p.riotIdGameName || p.summonerName || p.riotId);
      const me = idKeys(p).some((n) => actKeys.has(nameKey(n)));
      if (me) this.meK = k;
      return { k, champ: p.championName || "", team: p.team || "", pos: normPos(p.position), bot: !!p.isBot };
    });
    this.players = players;

    const newMinute = minuteOf(gt) > this.lastMinute;
    for (let i = 0; i < all.length; i++) {
      const p = all[i], k = players[i].k;
      // inventory changes (an id appearing / disappearing; stack counts ignored)
      const now = {};
      for (const it of p.items || []) now[it.itemID] = (now[it.itemID] || 0) + (it.count || 1);
      const prev = this.inv[k] || {};
      const add = Object.keys(now).filter((id) => !prev[id]).map(Number);
      const rm = Object.keys(prev).filter((id) => !now[id]).map(Number);
      if (add.length || rm.length) (this.buys[k] ||= []).push({ t: Math.round(gt), add, rm });
      this.inv[k] = now;

      if (newMinute) {
        const s = (this.series[k] ||= { cs: [], lvl: [], k: [], d: [], a: [] });
        const m = minuteOf(gt);
        const sc = p.scores || {};
        s.cs[m] = num(sc.creepScore); s.lvl[m] = num(p.level);
        s.k[m] = num(sc.kills); s.d[m] = num(sc.deaths); s.a[m] = num(sc.assists);
      }
    }
    if (newMinute) {
      this.cur[minuteOf(gt)] = Math.round(num(act.currentGold));
      this.lastMinute = minuteOf(gt);
    }
    // Gold held at a death: the first sample at or after it.
    for (const d of this.deaths) if (d.gold == null && gt >= d.t) d.gold = Math.round(num(act.currentGold));
    if (g.events?.Events) this.ingestEvents(g.events.Events);
  }

  // /liveclientdata/eventdata (or the events inside allgamedata).
  ingestEvents(events) {
    for (const e of events || []) {
      const id = `${e.EventID}:${e.EventName}:${e.EventTime}`;
      if (this.seen.has(id)) continue;
      this.seen.add(id);
      const t = Math.round(num(e.EventTime));
      if (e.EventName === "ChampionKill") {
        const victim = this.playerByName(e.VictimName);
        if (victim && victim.k === this.meK) {
          const killer = this.playerByName(e.KillerName);
          const assistChamps = (e.Assisters || []).map((n) => this.playerByName(n)?.champ).filter(Boolean);
          const d = { t, gold: null, by: killer ? killer.champ : (/turret/i.test(e.KillerName || "") ? "Turret" : "Minions"),
            assists: (e.Assisters || []).length, assistChamps, shot: null };
          this.deaths.push(d);
          if (this.onDeath) { try { this.onDeath(d, this.deaths.length); } catch { /* never block the log */ } }
        }
      } else if (/^(DragonKill|BaronKill|HeraldKill|TurretKilled|InhibKilled|HordeKill|FirstBrick)$/.test(e.EventName)) {
        const me = this.playerByHash(this.meK);
        let team = null;
        if (e.EventName === "TurretKilled" || e.EventName === "InhibKilled" || e.EventName === "FirstBrick") {
          const s = String(e.TurretKilled || e.InhibKilled || "");
          const owner = /_T1_/.test(s) ? "ORDER" : /_T2_/.test(s) ? "CHAOS" : null;   // the side that LOST it
          if (owner && me) team = owner === me.team ? "theirs" : "mine";
        } else {
          const killer = this.playerByName(e.KillerName);
          if (killer && me) team = killer.team === me.team ? "mine" : "theirs";
        }
        const kind = { DragonKill: "Dragon", BaronKill: "Baron", HeraldKill: "Herald", TurretKilled: "Tower",
          InhibKilled: "Inhibitor", HordeKill: "Grubs", FirstBrick: "Tower" }[e.EventName];
        if (e.EventName !== "FirstBrick") this.objectives.push({ t, kind, team });
      }
    }
  }
}

// ── Normalisers: every source to one "final" shape ───────────────────────────
const items7 = (arr) => (arr || []).map(Number).filter((n) => n > 0);

function finalFromMh(p) {
  const s = p?.stats;
  if (!s) return null;
  return {
    kills: num(s.kills), deaths: num(s.deaths), assists: num(s.assists),
    cs: num(s.totalMinionsKilled) + num(s.neutralMinionsKilled),
    gold: num(s.goldEarned), level: num(s.champLevel),
    dmg: num(s.totalDamageDealtToChampions),
    magicTaken: num(s.magicalDamageTaken), physTaken: num(s.physicalDamageTaken), trueTaken: num(s.trueDamageTaken),
    heal: num(s.totalHeal), timeDead: num(s.totalTimeSpentDead),
    vision: num(s.visionScore), controlWards: num(s.visionWardsBoughtInGame), wards: num(s.wardsPlaced),
    items: items7([s.item0, s.item1, s.item2, s.item3, s.item4, s.item5, s.item6]),
    win: typeof s.win === "boolean" ? s.win : null,
  };
}
function finalFromEog(p) {
  const s = p?.stats;
  if (!s) return null;
  return {
    kills: num(s.CHAMPIONS_KILLED), deaths: num(s.NUM_DEATHS), assists: num(s.ASSISTS),
    cs: num(s.MINIONS_KILLED) + num(s.NEUTRAL_MINIONS_KILLED),
    gold: num(s.GOLD_EARNED), level: num(s.LEVEL),
    dmg: num(s.TOTAL_DAMAGE_DEALT_TO_CHAMPIONS),
    magicTaken: num(s.MAGIC_DAMAGE_TAKEN), physTaken: num(s.PHYSICAL_DAMAGE_TAKEN), trueTaken: num(s.TRUE_DAMAGE_TAKEN),
    heal: num(s.TOTAL_HEAL), timeDead: num(s.TOTAL_TIME_SPENT_DEAD),
    vision: num(s.VISION_SCORE), controlWards: num(s.VISION_WARDS_BOUGHT_IN_GAME), wards: num(s.WARD_PLACED),
    items: items7(p.items),
    win: s.WIN != null ? !!s.WIN : (s.LOSE != null ? !s.LOSE : null),
  };
}
// MH first, EOG fills the gaps (and the other way for a source that is missing).
const mergeFinal = (a, b) => (a && b ? { ...b, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v != null)) } : a || b || null);

const eogPlayers = (eog) => {
  const out = [];
  for (const t of eog?.teams || []) for (const p of t.players || []) out.push({ ...p, teamId: p.teamId ?? t.teamId, _win: t.isWinningTeam, _mine: t.isPlayerTeam });
  return out;
};

// ── The merge ───────────────────────────────────────────────────────────────
//  live  LiveTracker.snapshot() or null        eog / mh / tl  raw LCU bodies or null
//  meta  { gameId, key, queueId, salt?, mePuuid?, savedAt, mhDelaySec, source }
//  ctx   the import context main kept from the last frge:apply-build, or null
function buildRecord({ live, eog, mh, tl, meta, ctx }) {
  const salt = live?.salt || meta.salt || newSalt();
  const H = (n) => hashName(salt, n);
  const eps = eogPlayers(eog);
  const mps = mh?.participants || [];
  const idByPid = {};
  for (const x of mh?.participantIdentities || []) idByPid[x.participantId] = x.player || {};
  const mhHash = (mp) => { const pl = idByPid[mp.participantId] || {}; return H(pl.gameName || pl.summonerName || ""); };
  const mhMine = (mp) => meta.mePuuid && (idByPid[mp.participantId] || {}).puuid === meta.mePuuid;

  // 1. the roster
  let roster;
  if (live?.players?.length) roster = live.players.map((p) => ({ k: p.k, champ: p.champ, team: p.team, pos: p.pos }));
  else if (mps.length) roster = mps.map((mp) => ({ k: mhHash(mp) || `m${mp.participantId}`, champ: "", team: mp.teamId === 100 ? "ORDER" : "CHAOS", pos: posFromTimeline(mp.timeline), _mp: mp }));
  else roster = eps.map((p, i) => ({ k: H(p.summonerName) || `e${i}`, champ: "", team: p.teamId === 100 ? "ORDER" : "CHAOS", pos: normPos(p.selectedPosition || p.detectedTeamPosition), _ep: p }));

  const players = roster.map((r, i) => {
    // find this player in the other sources: by hashed name, else team + position
    const ep = r._ep || eps.find((e) => H(e.summonerName || e.gameName) === r.k)
      || (r.pos ? eps.find((e) => (e.teamId === 100 ? "ORDER" : "CHAOS") === r.team && normPos(e.selectedPosition || e.detectedTeamPosition) === r.pos) : null) || null;
    const mp = r._mp || mps.find((m) => mhHash(m) === r.k)
      || (ep ? mps.find((m) => m.championId === ep.championId) : null)
      || (r.pos ? mps.find((m) => (m.teamId === 100 ? "ORDER" : "CHAOS") === r.team && posFromTimeline(m.timeline) === r.pos) : null) || null;
    const pos = r.pos || normPos(ep?.selectedPosition || ep?.detectedTeamPosition) || posFromTimeline(mp?.timeline);
    const isMe = (live?.meK ? live.meK === r.k : false) || (mp && mhMine(mp)) || false;
    return { i, team: r.team === "ORDER" ? "blue" : "red", champ: r.champ || "", champId: ep?.championId || mp?.championId || 0,
      pos, me: isMe, opp: false, final: mergeFinal(finalFromMh(mp), finalFromEog(ep)), _k: r.k, _ep: ep, _mp: mp };
  });
  if (!players.some((p) => p.me)) {                       // no live log: the EOG says who "I" am
    // newer clients: eog.localPlayer; older: eog.summonerId names the local player
    const lp = eog?.localPlayer;
    const hit = lp?.championId ? players.find((p) => p.champId === lp.championId && p._ep?.teamId === lp.teamId) : null;
    const byId = !hit && eog?.summonerId != null ? players.find((p) => p._ep && p._ep.summonerId === eog.summonerId) : null;
    const first = hit || byId;
    if (first) first.me = true;
  }
  const me = players.find((p) => p.me) || null;
  const opp = me && me.pos ? players.find((p) => p.team !== me.team && p.pos === me.pos) || null : null;
  if (opp) opp.opp = true;

  // 2. series (minute-indexed)
  const series = {};
  const frames = tl?.frames || [];
  for (const p of [me, opp]) {
    if (!p) continue;
    const ls = live?.series?.[p._k] || {};
    const s = { cs: [...(ls.cs || [])], lvl: [...(ls.lvl || [])], d: [...(ls.d || [])], k: [...(ls.k || [])], a: [...(ls.a || [])], gold: [], xp: [], cur: p.me ? [...(live?.cur || [])] : [] };
    const pid = p._mp?.participantId;
    if (pid != null && frames.length) {
      frames.forEach((f, idx) => {
        const pf = f.participantFrames?.[pid] ?? f.participantFrames?.[String(pid)];
        if (!pf) return;
        const m = Math.round(num(f.timestamp) / 60000) || idx;
        s.cs[m] = num(pf.minionsKilled) + num(pf.jungleMinionsKilled);
        s.lvl[m] = num(pf.level);
        s.gold[m] = num(pf.totalGold);
        s.xp[m] = num(pf.xp);
      });
    }
    series[p.i] = s;
  }

  // 3. deaths of the local player
  let deaths = (live?.deaths || []).map((d) => ({ ...d }));
  if (!deaths.length && me?._mp && frames.length) {
    const pid = me._mp.participantId;
    for (const f of frames) for (const e of f.events || []) {
      if ((e.type === "CHAMPION_KILL" || e.type === "CHAMPION_KILLED") && e.victimId === pid) {
        const killer = players.find((p) => p._mp?.participantId === e.killerId);
        deaths.push({ t: Math.round(num(e.timestamp) / 1000), gold: null, by: killer?.champ || killer?.champId || (e.killerId ? "?" : "Minions"),
          assists: (e.assistingParticipantIds || []).length, assistChamps: [], pos: e.position ? { x: e.position.x, y: e.position.y } : null, shot: null });
      }
    }
  }
  deaths.sort((a, b) => a.t - b.t);

  // 4. buys (live only)
  const buys = {};
  for (const p of [me, opp]) if (p && live?.buys?.[p._k]) buys[p.i] = live.buys[p._k];

  // 5. result, length, patch
  const length = num(eog?.gameLength) || num(mh?.gameDuration) || Math.round(live?.lastT || 0);
  const meFinal = me?.final;
  let win = meFinal?.win;
  if (win == null && mh?.teams && me?._mp) win = (mh.teams.find((t) => t.teamId === me._mp.teamId)?.win || "").toLowerCase().startsWith("w");
  if (win == null && eog) win = eps.find((e) => e._mine)?._win ?? null;
  const early = !!(eog?.gameEndedInEarlySurrender || mh?.participants?.[0]?.stats?.gameEndedInEarlySurrender);
  const result = early && length < 300 ? "remake" : win == null ? "unknown" : win ? "win" : "loss";

  // 6. which import was this? Only if the champion matches the one played.
  let imp = null;
  if (ctx && me && ctx.champ && me.champ && String(ctx.champ).toLowerCase() === me.champ.toLowerCase()) imp = ctx;
  else if (ctx && me && ctx.championId && me.champId === ctx.championId) imp = ctx;

  // 7. answers to the four capture unknowns, kept in the record for the owner
  const evTypes = new Set();
  for (const f of frames) for (const e of f.events || []) evTypes.add(e.type);
  const mhTl = me?._mp?.timeline;
  const probe = {
    liveSamples: live?.samples || 0, liveMap: live?.map ?? null, liveMode: live?.mode ?? null,
    eogTopKeys: eog ? Object.keys(eog).slice(0, 60) : null,
    eogStatKeys: eog ? Object.keys(eps.find((e) => e.stats)?.stats || {}) : null,
    eogHasLocalPlayer: !!eog?.localPlayer,
    mhFetched: !!mh, mhDelaySec: meta.mhDelaySec ?? null,
    tlFrames: frames.length, tlEventTypes: [...evTypes],
    mhPerMinKeys: mhTl ? Object.keys(mhTl.creepsPerMinDeltas || {}) : null,
    mhPerMinFilled: mhTl ? Object.keys(mhTl.creepsPerMinDeltas || {}).length > 0 : null,
    positionsFromLive: players.filter((p) => p.pos).length,
  };

  return {
    v: 1, source: meta.source || (live ? "live" : "backfill"), key: meta.key, gameId: meta.gameId ?? null,
    savedAt: meta.savedAt || Date.now(), queueId: Number(meta.queueId) || null, queue: QUEUES[Number(meta.queueId)] || null,
    patch: String(mh?.gameVersion || "").split(".").slice(0, 2).join(".") || null,
    length, result,
    timing: !!(live && live.samples > 3),            // item times and gold at death exist
    me: me ? me.i : null, opp: opp ? opp.i : null,
    players: players.map((p) => ({ i: p.i, team: p.team, champ: p.champ, champId: p.champId, pos: p.pos, me: p.me, opp: p.opp, final: p.final })),
    series, buys, deaths,
    objectives: live?.objectives || [],
    import: imp,
    probe,
  };
}

module.exports = { pickGameWindow, importFor, QUEUES, eligibleQueue, normPos, posFromTimeline, nameKey, hashName, LiveTracker, buildRecord, finalFromMh, finalFromEog, eogPlayers };
