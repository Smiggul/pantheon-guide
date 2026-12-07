// ─────────────────────────────────────────────────────────────────────────────
//  laneOpponent.js — which locked enemy is in your lane.
//
//  In ranked the client gives no enemy positions, so they have to be inferred.
//  The old guess looked at each enemy alone and took the first one whose main
//  lane is your role, so with Jax and Malphite on the enemy team a Top player got
//  whichever was listed first, even when Jax was clearly their only jungler.
//
//  This gives every locked enemy a role at once: the one-enemy-per-role
//  assignment Riot's own position list makes most likely (champPositions.js, the
//  client's main position and other positions per champion). Our own roster lanes
//  count for a tenth, which settles most ties between two champions Riot lists the
//  same way. A position neither has counts as rare, not impossible (FLOOR). A
//  champion Riot's list does not have yet uses its roster lanes alone.
//  Checked 2026-12-07 on 311 ranked games from Riot's API, Iron to Emerald (3,105
//  players with their real position): right for 88.6%, against 85.2% for the role
//  shares it replaced.
// ─────────────────────────────────────────────────────────────────────────────
import { CHAMP_POSITIONS } from "./champPositions.js";

export const ROLES = ["Top", "Jungle", "Mid", "Bot", "Support"];
const FLOOR = 0.005;
const MAIN = 6; // how much likelier the main position is than another listed one
const ROSTER = 0.1; // how much our own lanes count next to Riot's list
const ROSTER_WEIGHTS = [6, 2, 1, 0.5, 0.25]; // main lane first

const toShares = (weight) => {
  const total = ROLES.reduce((sum, role) => sum + weight(role), 0) || 1;
  return (role) => Math.max(FLOOR, weight(role) / total);
};

/** { Top: share, Jungle: share, ... } for one champion (Data Dragon key). */
export function roleShares(dd, rosterLanes = []) {
  const listed = CHAMP_POSITIONS[dd];
  const roster = toShares((role) => ROSTER_WEIGHTS[rosterLanes.indexOf(role)] || 0);
  if (!listed) return Object.fromEntries(ROLES.map((role) => [role, roster(role)]));
  const riot = toShares((role) => (listed[0] === role ? MAIN : listed.includes(role) ? 1 : 0));
  return Object.fromEntries(ROLES.map((role) => [role, (1 - ROSTER) * riot(role) + ROSTER * roster(role)]));
}

/**
 * The most likely role for each enemy, one enemy per role: an array of role
 * names in the same order as `dds`. Up to five enemies, so trying every
 * assignment (at most 120) is cheap and exact. Worked out in name order, so an
 * exact tie never depends on the order the client lists the enemies in.
 */
export function assignRoles(dds, lanesOf = () => []) {
  const order = dds.map((_, i) => i).sort((a, b) => (dds[a] < dds[b] ? -1 : 1));
  const shares = order.map((i) => roleShares(dds[i], lanesOf(dds[i])));
  let best = null, bestScore = -Infinity;
  const pick = [], used = new Set();
  const walk = (i, score) => {
    if (i === dds.length) {
      if (score > bestScore) { bestScore = score; best = [...pick]; }
      return;
    }
    for (const role of ROLES) {
      if (used.has(role)) continue;
      used.add(role); pick.push(role);
      walk(i + 1, score + Math.log(shares[i][role]));
      pick.pop(); used.delete(role);
    }
  };
  walk(0, 0);
  const roles = [];
  order.forEach((at, i) => { roles[at] = best[i]; });
  return roles;
}

/** The enemy (Data Dragon key) the assignment puts in `myRole`, or null. */
export function laneOpponent(dds, myRole, lanesOf) {
  if (!myRole || !dds.length || dds.length > ROLES.length) return null;
  const roles = assignRoles(dds, lanesOf);
  const at = roles.indexOf(myRole);
  return at >= 0 ? dds[at] : null;
}
