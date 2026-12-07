// Matchup files on this PC (<userData>/matchups/<Data Dragon key>.json). They are not part of
// the app: without the folder the app shows its own builds.
const path = require("path");
const NAME = /^\/data\/matchups\/([A-Za-z]+)\.json$/;

/** The file for an app:// path, or null when the path is not a matchup file. */
const localMatchupFile = (userData, pathname) => {
  const m = NAME.exec(pathname);
  return m ? path.join(userData, "matchups", `${m[1]}.json`) : null;
};
module.exports = { localMatchupFile };
