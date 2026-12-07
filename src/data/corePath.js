// The core build for the app's Ahead / Even-Behind switch (2026-11-25).
//
// A role (or alternate) may carry `corePathAhead`: the build to follow when the
// lane is won. `corePath` stays the Even/Behind build, which is the app's
// default mode, so every role without the field behaves exactly as before.
// Pantheon Top is the first user: Voltaic Cyclosword opens when ahead, Eclipse
// when even or behind (the owner, 2026-11-25; lolalytics 16.23 data in the
// comment above Pantheon's Top corePath).
//
// Read the core build through this, never `corePath` directly, wherever the
// mode is known: gamePlan, buildItemSet and the build card.
export function corePathFor(build, mode) {
  if (!build) return "";
  return (mode === "ahead" && build.corePathAhead) || build.corePath || "";
}

/**
 * The role block with a selected alternate merged in, as gamePlan and buildItemSet read it.
 * corePathAhead is reset too: the role's Ahead build must never replace an alternate's.
 * flexItems, start, supportItem and fromMatchup are the FRGE-Optimal build's (laneTeamBuild.js).
 */
export function withAlt(base, alt) {
  if (!alt) return base;
  return { ...base, corePath: alt.corePath, corePathAhead: alt.corePathAhead,
    sideItems: alt.sideItems || base?.sideItems, pet: alt.pet || base?.pet,
    flexItems: alt.flexItems, start: alt.start, supportItem: alt.supportItem, fromMatchup: !!alt.fromMatchup };
}
