// The "FRGE-Optimal" build (spec: 2026-12-07 full Optimal build): the whole build the
// matchup data gives for this lane opponent at the player's rank. Runes and stat mods,
// skill order, spells, start, boots and five items, with the enemy team's answers from
// gamePlan on top. Shaped like an alternate, so buildExport and gamePlan treat it like one.
//
// Items 1 to 3 (corePath) are fixed, in the data's buying order. Items 4 and 5 (flexItems)
// give way to what the enemy team calls for.
//
// The team's answers by the scaling verdict (relative to the champion's own curve):
//   fade      you win early ("ahead"): the answers come after item 3
//   outscale  you win late ("behind"): an armor or magic resist answer comes before item 3
//   even      the player's own Ahead / Even-Behind choice
// A team with 4+ champions of one damage type gets its resist answer in mid game, not late.
import { matchupFor, dynamicRunesFor } from "./matchupData.js";
import { gamePlan, isBoots, bootsTimingOf } from "./gamePlan.js";
import { teamThreats } from "./enemyTeam.js";
import { itemsClash } from "./itemGroups.js";
import { skillSequenceOf } from "./skillOrders.js";
import { PET_INFO } from "./junglePets.js";

export const LANE_TEAM_LABEL = "FRGE-Optimal";
export const PLAN_LINE = { fade: "Win lane, end early", outscale: "Safe lane, you outscale" };
const TEAM_LEAN = 4;
const CORE_ITEMS = 3, FULL_ITEMS = 5;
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

  // The matchup's items, topped up from the champion's own build where the data runs out.
  const authored = split(roleData.corePath);
  const items = [...m.path];
  for (const n of [...authored, ...(roleData.sideItems || [])]) {
    if (items.length >= FULL_ITEMS) break;
    if (!isBoots(n) && !items.includes(n) && !items.some((x) => itemsClash(x, n))) items.push(n);
  }
  let core = items.slice(0, CORE_ITEMS);
  const boots = m.boots || authored.find(isBoots);
  // After item 1, or first where the champion's own build opens with boots (Garen).
  const bootsAt = bootsTimingOf(champ.dd, role, roleData.corePath).first ? 0 : 1;
  const withBoots = (list) => join(boots ? [...list.slice(0, bootsAt), boots, ...list.slice(bootsAt)] : list);
  let corePath = withBoots(core);

  // A strong team damage lean: its resist answer moves to item 2 (mid game).
  let leanAnswer = null;
  const dds = [...new Set([...(enemies || []), foe.dd])].filter((d) => d !== champ.dd);
  const team = dds.length >= 2 ? teamThreats(dds) : null;
  if (team && (team.ad >= TEAM_LEAN || team.ap >= TEAM_LEAN)) {
    // Asked with item 1 alone, so the answer cannot spill past the plan's cap.
    const plan = gamePlan({ champ, roleName: role, roleData: { ...roleData, corePath: core[0], corePathAhead: undefined, fromMatchup: true },
      enemyClass, mode: outMode, foe, enemies, page: runes });
    const answer = (plan?.phases || []).flatMap((p) => p.items).find((i) => i.tag === "team" && RESIST_WHY.test(i.why || ""));
    if (answer && !core.some((n) => itemsClash(n, answer.name))) {
      leanAnswer = answer.name;
      core = [core[0], leanAnswer, ...core.slice(1).filter((n) => n !== leanAnswer)];
      corePath = withBoots(core);
    }
  }

  const pet = role === "Jungle" ? (m.start || []).find((n) => PET_INFO[n]) : null;
  return {
    label: LANE_TEAM_LABEL,
    tag: "laneTeam",
    fromMatchup: true,
    corePath,
    flexItems: items.slice(CORE_ITEMS).filter((n) => n !== leanAnswer && !(leanAnswer && itemsClash(n, leanAnswer))),
    start: m.start,
    ...(pet ? { pet } : {}),
    ...(m.quest ? { supportItem: m.quest } : {}),
    ...(m.spells ? { spells: m.spells } : {}),
    // Never an order without its own sequence: the role may pin one for another order.
    ...(m.skillOrder ? { skillOrder: m.skillOrder,
      skillSequence: m.skillSequence || skillSequenceOf(null, null, { skillOrder: m.skillOrder }) } : {}),
    sideItems: roleData.sideItems,
    runes,
    verdict,
    turnMinute: m?.scaling?.turnMinute ?? null,
    planLine: PLAN_LINE[verdict] || null,
    mode: outMode,
    leanAnswer,
  };
}
