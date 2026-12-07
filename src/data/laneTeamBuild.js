// The "FRGE-Optimal" build (spec: 2026-11-30 dynamic matchup builds): the matchup
// data's rune page and its first three item slots for this lane opponent at the player's
// rank, ordered by who outscales whom, with the enemy team's answers from gamePlan.
// Shaped like an alternate, so buildExport and gamePlan treat it like one.
//
// Order by the scaling verdict (matchup-data.json, relative to the champion's own curve):
//   fade      you win early: gamePlan's damage-first order ("ahead"), defensive answers last
//   outscale  you win late: gamePlan's survive-first order ("behind"), lane answers early
//   even      the player's own Ahead / Even-Behind choice, today's plan
// A team with 4+ champions of one damage type gets its resist answer in mid game, not late.
import { matchupFor, dynamicRunesFor } from "./matchupData.js";
import { gamePlan, isBoots } from "./gamePlan.js";
import { teamThreats } from "./enemyTeam.js";

export const LANE_TEAM_LABEL = "FRGE-Optimal";
export const PLAN_LINE = { fade: "Win lane, end early", outscale: "Safe lane, you outscale" };
const TEAM_LEAN = 4;
const RESIST_WHY = /^(armor against their physical damage|magic resist against their casters)$/;
const split = (p) => String(p || "").split("›").map((s) => s.trim()).filter(Boolean);
const join = (items) => items.join("  ›  ");

/**
 * The enemy team for the lean check: only while in champ select or in the game that
 * followed it (the app's frozen snapshot); after that the last game's team is stale.
 */
export function liveEnemies({ csState, csFrozen, enemies }) {
  const live = !!csState?.active || (!!csFrozen && !!csState && csState.reason !== "no-client");
  return live ? enemies || [] : [];
}

/** null without a lane opponent or matchup data for the pair; else an alternate-shaped build plus verdict, mode and plan line. */
export function laneTeamBuild({ champ, role, foe, enemies = [], mode = "behind", bracket = "high", data = null, enemyClass = null }) {
  if (!champ || !foe || foe.dd === champ.dd) return null;
  const roleData = champ.roles?.[role] || champ;
  const classes = roleData.data || {};
  const staticPage = (classes[enemyClass] || Object.values(classes)[0] || {}).runes || null;
  const runes = dynamicRunesFor({ dd: champ.dd, role, foeDd: foe.dd, bracket, data, staticPage,
    override: staticPage?.champOverrides?.[foe.display] || null, isAlt: false }).page;
  const m = matchupFor(data, champ.dd, role, foe.dd, bracket);
  if (!m) return null; // no data for this pair: no extra tab, the app stays as it was
  const verdict = m?.scaling?.verdict || null;
  const outMode = verdict === "fade" ? "ahead" : verdict === "outscale" ? "behind" : mode;

  // Items: the matchup's choice for slots 1-3, then the authored core, same length as the core.
  const authored = split(roleData.corePath);
  const authoredItems = authored.filter((n) => !isBoots(n));
  // An item can lead two slots (about a quarter of pairs): the later slot then gives its next pick.
  const picks = [];
  for (const slot of (m?.items || []).slice(0, 3)) {
    const name = (slot || []).map(([id]) => data?.itemNames?.[id]).find((n) => n && !isBoots(n) && !picks.includes(n));
    if (name) picks.push(name);
  }
  let core = picks.length
    ? [...new Set([...picks, ...authoredItems])].slice(0, Math.max(authoredItems.length, picks.length))
    : authoredItems;
  const boots = authored.find(isBoots);
  let corePath = picks.length ? join(boots ? [core[0], boots, ...core.slice(1)] : core) : roleData.corePath;

  // A strong team damage lean: its resist answer moves to item 2 (mid game).
  let leanAnswer = null;
  const dds = [...new Set([...(enemies || []), foe.dd])].filter((d) => d !== champ.dd);
  const team = dds.length >= 2 ? teamThreats(dds) : null;
  if (team && (team.ad >= TEAM_LEAN || team.ap >= TEAM_LEAN)) {
    // Asked with item 1 alone, so the answer cannot spill past the plan's cap.
    const plan = gamePlan({ champ, roleName: role, roleData: { ...roleData, corePath: core[0], corePathAhead: undefined },
      enemyClass, mode: outMode, foe, enemies, page: runes });
    const answer = (plan?.phases || []).flatMap((p) => p.items).find((i) => i.tag === "team" && RESIST_WHY.test(i.why || ""));
    if (answer) {
      leanAnswer = answer.name;
      core = [core[0], leanAnswer, ...core.slice(1).filter((n) => n !== leanAnswer)];
      corePath = join(boots ? [core[0], boots, ...core.slice(1)] : core);
    }
  }

  return {
    label: LANE_TEAM_LABEL,
    tag: "laneTeam",
    corePath,
    sideItems: roleData.sideItems,
    runes,
    verdict,
    turnMinute: m?.scaling?.turnMinute ?? null,
    planLine: PLAN_LINE[verdict] || null,
    mode: outMode,
    leanAnswer,
  };
}
