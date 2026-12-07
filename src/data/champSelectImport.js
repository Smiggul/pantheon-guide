// When champ select imports the FRGE-Optimal build by itself: as soon as the lane opponent
// is known, and again when something that changes the build does (App.jsx waits a moment,
// so a burst of locks is one import). The app's other builds are only imported by hand.

/**
 * A key for the build to import, or null when nothing should be. The same key twice means
 * nothing changed.
 *   live     in champ select now, not in the game after it
 *   follow   the app follows the client (the auto-sync switch)
 *   busy     an import is on its way
 *   forged   a Build Forge set is active: the player's own items
 *   optimal  FRGE-Optimal exists for this matchup and is the selected build
 *   champDd  the champion in the app;  myDd: the one hovered or locked in the client
 */
export function matchupImportKey({ live, follow, busy, forged, optimal, champDd, myDd, role, foeDd, bracket, enemies = [] }) {
  if (!live || !follow || busy || forged || !optimal || !foeDd || !myDd || myDd !== champDd) return null;
  return [champDd, role, foeDd, bracket, ...[...enemies].sort()].join("|");
}
