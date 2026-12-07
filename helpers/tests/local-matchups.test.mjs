import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
const { localMatchupFile } = createRequire(import.meta.url)("../../electron/local-matchups.cjs");

test("only a champion's matchup file comes from the local folder", () => {
  assert.equal(localMatchupFile("ud", "/data/matchups/Pantheon.json"), path.join("ud", "matchups", "Pantheon.json"));
  for (const p of ["/data/matchups/../x.json", "/data/matchups/a/b.json", "/data/matchups/..%5Cx.json", "/data/matchup-rates.json", "/index.html", "/data/matchups/Pantheon.json.exe"])
    assert.equal(localMatchupFile("ud", p), null, p);
});
