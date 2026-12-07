// Lane matchup win rates (public/data/matchup-rates.json): per champion, role and rank
// bracket, every common lane opponent's [dd, win rate %, games], hardest first. There is no
// file until we have our own numbers from Riot's API: no file, or any problem with it, means
// null, and the app shows the hand-picked bans and no Counters tab.
import { DDRAGON_VERSION } from "./lcuData.js";

const PATCH = DDRAGON_VERSION.split(".").slice(0, 2).join(".");

export async function loadMatchupRates(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl("data/matchup-rates.json");
    if (!res?.ok) return null;
    const data = await res.json();
    return data && typeof data.rates === "object" && data.rates !== null && data.patch === PATCH ? data : null;
  } catch {
    return null;
  }
}

/** [{dd, wr, games}] at the player's bracket (Emerald+ when it has none), hardest first. */
export function ratesFor(data, dd, role, bracket) {
  const byBracket = data?.rates?.[`${dd}|${role}`];
  const rows = byBracket?.[bracket] || byBracket?.high || [];
  return rows.map(([foe, wr, games]) => ({ dd: foe, wr, games }));
}

export const rateVs = (rows, foeDd) => rows.find((r) => r.dd === foeDd) || null;

// Half the list each at most, so a short list never shows one champion as both.
const half = (rows, n) => Math.min(n, Math.floor(rows.length / 2));
export const hardestInto = (rows, n) => rows.slice(0, half(rows, n));
export const bestInto = (rows, n) => rows.slice(rows.length - half(rows, n)).reverse();

/** The bans worth most: how far below your average you win, times how often you meet them. */
export function bansFrom(rows, n = 3) {
  const games = rows.reduce((s, r) => s + r.games, 0);
  if (!games) return [];
  const avg = rows.reduce((s, r) => s + r.wr * r.games, 0) / games;
  const cost = (r) => (avg - r.wr) * r.games;
  return rows.filter((r) => r.wr < avg && r.wr < 50).sort((a, b) => cost(b) - cost(a)).slice(0, n);
}

/** Three ban names: the data's, then the authored ones (a strong champion has few losing lanes). */
export function banList(rows, nameOf, authored = []) {
  const fromData = bansFrom(rows).map((r) => nameOf(r.dd)).filter(Boolean);
  return [...new Set([...fromData, ...authored])].slice(0, 3);
}
