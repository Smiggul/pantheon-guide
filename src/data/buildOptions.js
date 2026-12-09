// The build selector (spec: 2026-11-30): two tabs (the main build, and "FRGE-Optimal"
// once the lane opponent is known) and a "More builds" menu holding the alternates,
// grouped Alt / Off-meta / Meme. Keys match the app's altBuildIdx: "-1" is the main
// build, "-2" the FRGE-Optimal build, "0".."n" an alternate's index in altBuilds.
import { LANE_TEAM_LABEL } from "./laneTeamBuild.js";

export const MAIN_KEY = "-1";
export const LANE_TEAM_KEY = "-2";
const GROUPS = [["Alt", (b) => b.tag !== "off-meta" && b.tag !== "meme"], ["Off-meta", (b) => b.tag === "off-meta"], ["Meme", (b) => b.tag === "meme"]];

// laneTitle: the FRGE-Optimal tab's hover text (the patch of its data when that is an earlier one).
export function buildOptions(altList, hasFoe, mainLabel, laneTitle) {
  const tabs = [{ key: MAIN_KEY, label: mainLabel }];
  if (hasFoe) tabs.push(laneTitle ? { key: LANE_TEAM_KEY, label: LANE_TEAM_LABEL, title: laneTitle } : { key: LANE_TEAM_KEY, label: LANE_TEAM_LABEL });
  const items = (altList || []).map((b, i) => ({ b, key: String(i), label: b.label, title: b.tag === "meme" ? b.hint : undefined }));
  const groups = GROUPS
    .map(([label, test]) => ({ label, items: items.filter((x) => test(x.b)).map(({ key, label: l, title }) => ({ key, label: l, title })) }))
    .filter((g) => g.items.length);
  return { tabs, groups };
}
