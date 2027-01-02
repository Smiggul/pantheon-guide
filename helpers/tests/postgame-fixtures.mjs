// Fixtures for the postgame tests. Nobody can play a game inside a test, so a
// small simulator turns a scripted game into the RAW shapes the real sources
// serve (Live Client allgamedata + events, LCU end-of-game block, match-history
// game and timeline), then runs them through the real recorder code
// (electron/postgameRecord.cjs). The shapes follow Riot's documentation
// (.scratch/postgame/dl/riot/lcd_sample.json, lcd_events.json) and the LCU
// schema dump (lcu_matchhistory_schema.txt); the end-of-game stat keys follow
// the community capture (dl/lcu/gist_response.json). Real values may differ:
// the record's `probe` keeps what the real client sent.
//
// Player names are deliberately fake and recognisable, so the tests can prove
// none of them reaches a saved record.
import { createRequire } from "node:module";
import { ITEM_IDS, CHAMP_KEYS } from "../../src/data/lcuData.js";
const require = createRequire(import.meta.url);
const { LiveTracker, buildRecord } = require("../../electron/postgameRecord.cjs");

const I = (n) => ITEM_IDS[n.toLowerCase()];
export const ids = {
  blade: 1055, pot: 2003, sword: 1036, boots: 1001, ward: 3340, cw: 2055, warhammer: 3133,
  steel: I("Plated Steelcaps"), mercs: I("Mercury's Treads"), eclipse: I("Eclipse"), dance: I("Death's Dance"),
  cleaver: I("Black Cleaver"), maw: I("Maw of Malmortius"), chempunk: I("Chempunk Chainsword"),
  strider: I("Stridebreaker"), thorn: I("Thornmail"), sterak: I("Sterak's Gage"), zhonya: I("Zhonya's Hourglass"),
  luden: I("Luden's Companion"), sorc: I("Sorcerer's Shoes"), rift: I("Rabadon's Deathcap"), shadow: I("Shadowflame"),
  hex: 3145, amp: 1052, cloak: 1057,
};

const CODE = { Top: "TOP", Jungle: "JUNGLE", Mid: "MIDDLE", Bot: "BOTTOM", Support: "UTILITY" };
const lerp = (pts, t) => {                                   // piecewise-linear [[t, v], ...]
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) {
    const [a, av] = pts[i - 1], [b, bv] = pts[i];
    return av + ((bv - av) * (t - a)) / (b - a || 1);
  }
  return pts.at(-1)[1];
};
const stateAt = (states, t) => { let cur = []; for (const [at, inv] of states) if (t >= at) cur = inv; return cur; };

// The ten players. Index 0 is the local player, index 5 the lane opponent.
function roster(spec) {
  const base = (list, skip) => list.filter(([, pos]) => pos !== skip);
  const allies = base([["Sett", "Top"], ["LeeSin", "Jungle"], ["Lux", "Mid"], ["Jinx", "Bot"], ["Thresh", "Support"]], spec.me.pos);
  const foes = base([["Garen", "Top"], ["Vi", "Jungle"], ["Syndra", "Mid"], ["Ezreal", "Bot"], ["Leona", "Support"]], spec.opp.pos);
  const out = [{ ...spec.me, team: "ORDER", name: "FixtureMe#EUW" }];
  allies.forEach(([champ, pos], i) => out.push({ champ, pos, team: "ORDER", name: `FixtureAlly${i + 1}#EUW` }));
  out.push({ ...spec.opp, team: "CHAOS", name: "FixtureFoeLane#EUW" });
  foes.forEach(([champ, pos], i) => out.push({ champ, pos, team: "CHAOS", name: `FixtureFoe${i + 1}#EUW` }));
  out.forEach((p, i) => { p.i = i; p.id = CHAMP_KEYS[p.champ]; });
  return out;
}

export function simulate(spec) {
  const P = roster(spec);
  const me = P[0], opp = P[5];
  const len = spec.length;
  const deathsMe = spec.deaths;                              // [{t, by?}]
  const tracker = new LiveTracker();
  const bySpec = (p) => (p.i === 0 ? spec.meScript : p.i === 5 ? spec.oppScript : null);

  const csOf = (p, t) => { const s = bySpec(p); return Math.max(0, Math.round(s ? lerp(s.cs, t) : t / 60 * 5.5)); };
  const lvlOf = (p, t) => Math.min(18, 1 + Math.floor(t / 100));
  const goldOf = (p, t) => { const s = bySpec(p); return Math.round(s ? lerp(s.gold, t) : 500 + t * 6); };
  const itemsOf = (p, t) => { const s = bySpec(p); return s ? stateAt(s.items, t) : [[1055], [3047]].map((x) => x[0]).concat(t > 700 ? [6692] : []); };
  const deathCount = (p, t) => (p.i === 0 ? deathsMe.filter((d) => d.t <= t).length : Math.floor(t / (spec.otherDeathEvery || 400)));
  const curGold = (t) => {                                   // unspent gold: grows until a back
    const last = [0, ...spec.meScript.backs].filter((b) => b <= t).at(-1);
    const dead = deathsMe.find((d) => t >= d.t && t < d.t + 25);
    const at = dead ? dead.t : t;
    return Math.round(100 + (at - last) * (spec.meScript.rate || 5));
  };

  // Live Client: events are polled every second, the full sample every 5.
  const events = [];
  let eid = 0;
  const nameOf = (i) => P[i].name;
  events.push({ EventID: eid++, EventName: "GameStart", EventTime: 0 });
  for (const d of deathsMe) events.push({ EventID: eid++, EventName: "ChampionKill", EventTime: d.t, VictimName: me.name,
    KillerName: P[d.killer ?? 5].name, Assisters: d.assisters ? d.assisters.map(nameOf) : [] });
  for (const o of spec.objectives || []) events.push({ EventID: eid++, EventName: o.name, EventTime: o.t,
    KillerName: P[o.by].name, ...(o.name === "DragonKill" ? { DragonType: "Earth", Stolen: "False" } : {}) });
  events.sort((a, b) => a.EventTime - b.EventTime);

  let fed = 0;
  for (let t = 1; t <= len; t++) {
    const due = [];
    while (fed < events.length && events[fed].EventTime <= t) due.push(events[fed++]);
    if (due.length) tracker.ingestEvents(due);
    if (t % 5 === 0) {
      tracker.ingest({
        activePlayer: { summonerName: me.name, riotId: me.name, riotIdGameName: me.name.split("#")[0], currentGold: curGold(t), level: lvlOf(me, t) },
        allPlayers: P.map((p) => ({
          championName: p.champ, isBot: false, isDead: false, level: lvlOf(p, t), position: CODE[p.pos],
          summonerName: p.name.split("#")[0], riotId: p.name, riotIdGameName: p.name.split("#")[0], team: p.team,
          items: itemsOf(p, t).map((id, slot) => ({ itemID: id, count: 1, slot })),
          scores: { assists: 2, creepScore: csOf(p, t), deaths: deathCount(p, t), kills: 1, wardScore: 0 },
        })),
        events: { Events: events.filter((e) => e.EventTime <= t) },
        gameData: { gameMode: "CLASSIC", gameTime: t, mapName: "Map11", mapNumber: 11, mapTerrain: "Default" },
      });
    }
  }
  // screen grabs land on the deaths (a stand-in path; the real file is written by main)
  tracker.deaths.forEach((d, i) => { if (spec.shots) d.shot = `${spec.gameId}/death-${i + 1}.jpg`; });

  // LCU end-of-game block, match-history game and timeline
  const finalOf = (p) => {
    const s = bySpec(p);
    const f = s ? s.final : {};
    const items = itemsOf(p, len);
    return { kills: 4, deaths: p.i === 0 ? deathsMe.length : 5, assists: 6, cs: csOf(p, len), gold: goldOf(p, len), level: 17,
      dmg: 21000, magic: 9000, phys: 14000, tru: 1200, heal: 3000, dead: 180, vision: 22, cw: 3, wards: 9, items, ...f };
  };
  const eogStats = (p) => { const f = finalOf(p); return { CHAMPIONS_KILLED: f.kills, NUM_DEATHS: f.deaths, ASSISTS: f.assists,
    MINIONS_KILLED: f.cs, NEUTRAL_MINIONS_KILLED: 0, GOLD_EARNED: f.gold, LEVEL: f.level, TOTAL_DAMAGE_DEALT_TO_CHAMPIONS: f.dmg,
    MAGIC_DAMAGE_TAKEN: f.magic, PHYSICAL_DAMAGE_TAKEN: f.phys, TRUE_DAMAGE_TAKEN: f.tru, TOTAL_HEAL: f.heal, TOTAL_TIME_SPENT_DEAD: f.dead,
    VISION_SCORE: f.vision, VISION_WARDS_BOUGHT_IN_GAME: f.cw, WARD_PLACED: f.wards, [spec.win === (p.team === "ORDER") ? "WIN" : "LOSE"]: 1 }; };
  const eog = {
    gameId: spec.gameId, gameLength: len, queueType: spec.queueType || "RANKED_SOLO_5x5", gameMode: "CLASSIC", summonerId: 111,
    localPlayer: { championId: me.id, teamId: 100 },
    teams: [100, 200].map((teamId) => ({ teamId, isPlayerTeam: teamId === 100, isWinningTeam: spec.win === (teamId === 100),
      players: P.filter((p) => (p.team === "ORDER") === (teamId === 100)).map((p) => ({ summonerName: p.name.split("#")[0], summonerId: p.i === 0 ? 111 : 200 + p.i,
        championId: p.id, teamId, selectedPosition: CODE[p.pos], items: finalOf(p).items, stats: eogStats(p) })) })),
  };
  const mhStats = (p) => { const f = finalOf(p); const it = [...f.items, 0, 0, 0, 0, 0, 0, 0]; return {
    kills: f.kills, deaths: f.deaths, assists: f.assists, totalMinionsKilled: f.cs, neutralMinionsKilled: 0, goldEarned: f.gold, champLevel: f.level,
    totalDamageDealtToChampions: f.dmg, magicalDamageTaken: f.magic, physicalDamageTaken: f.phys, trueDamageTaken: f.tru, totalHeal: f.heal,
    totalTimeSpentDead: f.dead, visionScore: f.vision, visionWardsBoughtInGame: f.cw, wardsPlaced: f.wards,
    item0: it[0], item1: it[1], item2: it[2], item3: it[3], item4: it[4], item5: it[5], item6: it[6], win: spec.win === (p.team === "ORDER") }; };
  const mh = {
    gameId: spec.gameId, queueId: spec.queueId || 420, gameDuration: len, gameVersion: "16.21.652.1234", mapId: 11,
    participantIdentities: P.map((p) => ({ participantId: p.i + 1, player: { gameName: p.name.split("#")[0], tagLine: "EUW", summonerName: p.name.split("#")[0], puuid: `puuid-${p.i}` } })),
    participants: P.map((p) => ({ participantId: p.i + 1, teamId: p.team === "ORDER" ? 100 : 200, championId: p.id, stats: mhStats(p),
      timeline: { lane: p.pos === "Support" || p.pos === "Bot" ? "BOTTOM" : CODE[p.pos], role: p.pos === "Support" ? "DUO_SUPPORT" : p.pos === "Bot" ? "DUO_CARRY" : "SOLO", creepsPerMinDeltas: { "0-10": 6.1, "10-20": 7.2 } } })),
    teams: [{ teamId: 100, win: spec.win ? "Win" : "Fail" }, { teamId: 200, win: spec.win ? "Fail" : "Win" }],
  };
  const frames = [];
  for (let m = 0; m <= Math.floor(len / 60); m++) {
    const t = m * 60;
    const f = { timestamp: t * 1000, participantFrames: {}, events: [] };
    for (const p of P) f.participantFrames[p.i + 1] = { participantId: p.i + 1, minionsKilled: csOf(p, t), jungleMinionsKilled: 0,
      level: lvlOf(p, t), totalGold: goldOf(p, t), currentGold: p.i === 0 ? curGold(t) : 300, xp: 280 * m, position: { x: 1000, y: 1000 } };
    for (const d of deathsMe) if (d.t > t - 60 && d.t <= t) f.events.push({ type: "CHAMPION_KILL", timestamp: d.t * 1000, victimId: 1,
      killerId: (d.killer ?? 5) + 1, assistingParticipantIds: (d.assisters || []).map((x) => x + 1), position: { x: 4200 + m * 10, y: 5100 } });
    frames.push(f);
  }
  const tl = { frames };
  const meta = { gameId: spec.gameId, key: String(spec.gameId), queueId: spec.queueId || 420, mePuuid: "puuid-0", savedAt: 1790000000000 + spec.gameId, mhDelaySec: 35, source: "live" };
  return { P, live: tracker.snapshot(), eog, mh, tl, meta, ctx: spec.ctx || null, spec };
}

export function recordOf(sim, { backfill = false } = {}) {
  if (!backfill) return buildRecord({ live: sim.live, eog: sim.eog, mh: sim.mh, tl: sim.tl, meta: sim.meta, ctx: sim.ctx });
  return buildRecord({ live: null, eog: null, mh: sim.mh, tl: sim.tl, meta: { ...sim.meta, source: "backfill" }, ctx: null });
}

// ── the scenarios ───────────────────────────────────────────────────────────
const planFor = (foe, mode, phases) => ({ champ: "Pantheon", champDd: "Pantheon", role: "Top", altLabel: null, foe, mode, at: 0, blocks: [],
  plan: { mode, phases, conflicts: [] } });

export const scenarios = {
  // 1. A clean win: ahead in lane, first item early, two deaths with nothing to spend.
  cleanWin() {
    return simulate({
      gameId: 7001, length: 1680, win: true, shots: true,
      me: { champ: "Pantheon", pos: "Top" }, opp: { champ: "Mordekaiser", pos: "Top" },
      deaths: [{ t: 570 }, { t: 1150, killer: 6, assisters: [6] }],
      objectives: [{ t: 700, name: "DragonKill", by: 1 }, { t: 1300, name: "BaronKill", by: 2 }],
      meScript: { rate: 4, backs: [330, 640, 860, 1090, 1260, 1450],
        cs: [[0, 0], [90, 0], [600, 75], [900, 118], [1680, 205]], gold: [[0, 500], [600, 3900], [900, 6300], [1680, 14800]],
        items: [[0, [ids.blade]], [330, [ids.blade, ids.sword, ids.boots]], [520, [ids.blade, ids.sword, ids.steel]], [640, [ids.eclipse, ids.steel]], [1090, [ids.eclipse, ids.steel, ids.dance]]],
        final: { magic: 7000, phys: 15500, tru: 1500, cw: 4, kills: 7, dmg: 27000 } },
      oppScript: { cs: [[0, 0], [90, 0], [600, 68], [900, 104], [1680, 180]], gold: [[0, 500], [600, 3700], [900, 5700], [1680, 12900]],
        items: [[0, [ids.blade]], [690, [ids.blade, 3133]], [690.5, [ids.strider]]],
        final: { heal: 6200, kills: 3 } },
      ctx: planFor("Mordekaiser", "ahead", [{ title: "Lane", items: [{ name: "Plated Steelcaps", tag: "boots" }, { name: "Eclipse", tag: "core" }] },
        { title: "Mid game", items: [{ name: "Death's Dance", tag: "core" }] }]),
    });
  },

  // 2. A stomp loss: behind from the start, four early deaths, gold held at death.
  stompLoss() {
    return simulate({
      gameId: 7002, length: 1560, win: false, shots: true,
      me: { champ: "Pantheon", pos: "Top" }, opp: { champ: "Darius", pos: "Top" },
      deaths: [{ t: 230 }, { t: 440, assisters: [6] }, { t: 560 }, { t: 810 }, { t: 1075, assisters: [6, 7] }, { t: 1290 }, { t: 1535 }],
      objectives: [{ t: 780, name: "DragonKill", by: 6 }, { t: 1100, name: "HeraldKill", by: 6 }],
      meScript: { rate: 3.4, backs: [120, 700, 1130],
        cs: [[0, 0], [90, 0], [600, 48], [900, 76], [1560, 128]], gold: [[0, 500], [600, 2900], [900, 4300], [1560, 9800]],
        items: [[0, [ids.blade]], [120, [ids.blade, ids.sword]], [700, [ids.blade, ids.sword, ids.boots]], [1000, [ids.eclipse, ids.boots]], [1130, [ids.eclipse, ids.steel]]],
        final: { cw: 0, kills: 2, dmg: 11000, magic: 6500, phys: 15500, tru: 800 } },
      oppScript: { cs: [[0, 0], [90, 0], [600, 71], [900, 112], [1560, 190]], gold: [[0, 500], [600, 3900], [900, 6200], [1560, 14500]],
        items: [[0, [ids.blade]], [680, [ids.strider]], [1100, [ids.strider, ids.thorn]]], final: { kills: 11 } },
      ctx: planFor("Darius", "behind", [{ title: "Lane", items: [{ name: "Plated Steelcaps", tag: "boots" }, { name: "Eclipse", tag: "core" }] },
        { title: "Mid game", items: [{ name: "Death's Dance", tag: "core" }, { name: "Thornmail", tag: "lane" }] }]),
    });
  },

  // 3. Magic damage lane: 61% magic taken, planned Maw and anti-heal never bought, three deaths in a row.
  magicLane() {
    return simulate({
      gameId: 7003, length: 1860, win: false, shots: true,
      me: { champ: "Pantheon", pos: "Top" }, opp: { champ: "Mordekaiser", pos: "Top" },
      deaths: [{ t: 760 }, { t: 1290, assisters: [6] }, { t: 1470 }, { t: 1610, assisters: [6] }],
      objectives: [{ t: 1660, name: "BaronKill", by: 6 }],
      meScript: { rate: 3, backs: [200, 540, 860, 1200, 1400, 1530],
        cs: [[0, 0], [90, 0], [600, 66], [900, 104], [1860, 196]], gold: [[0, 500], [600, 3650], [900, 5750], [1860, 13400]],
        items: [[0, [ids.blade]], [200, [ids.blade, ids.sword, ids.boots]], [560, [ids.blade, ids.steel]], [700, [ids.eclipse, ids.steel]], [1200, [ids.eclipse, ids.steel, ids.dance]], [1500, [ids.eclipse, ids.steel, ids.dance, ids.cleaver]]],
        final: { magic: 17500, phys: 10200, tru: 1000, cw: 0, kills: 5, dmg: 24500 } },
      oppScript: { cs: [[0, 0], [90, 0], [600, 69], [900, 105], [1860, 188]], gold: [[0, 500], [600, 3700], [900, 5800], [1860, 14100]],
        items: [[0, [ids.blade]], [710, [ids.zhonya]]], final: { heal: 12400, kills: 9, dmg: 31000 } },
      ctx: planFor("Mordekaiser", "behind", [{ title: "Lane", items: [{ name: "Mercury's Treads", tag: "lane", from: "Plated Steelcaps" }, { name: "Eclipse", tag: "core" }] },
        { title: "Mid game", items: [{ name: "Maw of Malmortius", tag: "lane", from: "Death's Dance" }, { name: "Chempunk Chainsword", tag: "lane" }] },
        { title: "Late game", items: [{ name: "Black Cleaver", tag: "core" }] }]),
    });
  },

  // 4. Back-filled from the client's match history: no live log, no screen grabs.
  backfill() {
    return simulate({
      gameId: 7004, length: 1740, win: false, shots: false,
      me: { champ: "Ahri", pos: "Mid" }, opp: { champ: "Zed", pos: "Mid" },
      deaths: [{ t: 380 }, { t: 700 }, { t: 790, assisters: [6] }, { t: 1300 }, { t: 1500 }],
      meScript: { rate: 4, backs: [200, 600],
        cs: [[0, 0], [90, 0], [600, 52], [900, 84], [1740, 150]], gold: [[0, 500], [600, 3100], [900, 4400], [1740, 10800]],
        items: [[0, [ids.blade]]], final: { magic: 11800, phys: 7600, tru: 900, cw: 2 } },
      oppScript: { cs: [[0, 0], [90, 0], [600, 76], [900, 118], [1740, 205]], gold: [[0, 500], [600, 3900], [900, 6000], [1740, 14900]],
        items: [[0, [ids.blade]]], final: {} },
      ctx: null,
    });
  },
};
