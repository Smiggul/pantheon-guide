# Dynamic Matchup Builds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Runes and builds that follow the exact lane matchup at the player's own rank, a "Vs lane & team" build ordered by who outscales whom, pruned alternates, and a less cluttered build selector.

**Architecture:** A per-patch generator reads lolalytics matchup pages for three rank brackets and writes the decisions (rune page, items per slot, scaling verdict) to `public/data/matchup-data.json`. The app lazy-loads it, reads the player's rank from the League client, and applies it to the main build's runes and to the new build; no network at runtime.

**Tech Stack:** Node ESM helpers, React 19 + Vite (JSX, inline styles), Electron main process, `node --test` for unit tests.

**Spec:** `docs/superpowers/specs/2026-11-30-dynamic-matchup-builds-design.md`

## Global Constraints

- Decision rule: most common option; switch only if a less common option's win rate beats it by **> 2 standard errors** with **≥ 150 games**. Start in the player's bracket, fall back **low → mid → high**, else the static page.
- Brackets: low = Iron + Bronze + Silver, mid = Gold + Platinum, high = Emerald+ (lolalytics tiers `iron`, `bronze`, `silver`, `gold`, `platinum`, `emerald_plus`, summed per bracket).
- Rank order: Solo/Duo tier → Flex tier → last season's Solo/Duo end tier → high. Client closed or web build → high.
- The generator uses an unofficial endpoint: report-only, never in CI, never called by the app at runtime.
- Every rune page reaching the client is legal (one rune per row of its declared trees, shards from their own rows); any doubt → the static page.
- Pantheon's curated `champOverrides` beat the dynamic page; alternates keep their own pages.
- Player-facing text follows `.claude/skills/player-facing-text/SKILL.md`; block titles ≤ 24 characters; new labels exactly "Vs lane & team", "More builds", "You outscale", "They outscale", "Even".
- After any data or export change: `npm run check:runes`, `npm run check:items`, `npm run check:exports`, the champion-validator, `npm run build`, and the `App.jsx` brace-balance check (CLAUDE.md).
- `App.jsx` rules from CLAUDE.md hold (RunePage sub-renderers called as functions, `runeImg` null guard).
- Work on branch `feat/dynamic-matchup-builds` off `frge-gg`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Lane opponent with no entry in the data (a new champion, a rare pair) → static page and today's plan; no crash, no empty build (Task 5 `test_missing_pair_returns_null`, Task 7 `test_lane_team_without_data_matches_game_plan`).
2. `matchup-data.json` missing, truncated or from another patch → the app works exactly as today (Task 5 `test_bad_file_falls_back`).
3. Rank call fails, times out, or returns an unknown tier string → high bracket (Task 4 `test_unknown_tier_is_high`).
4. Pre-hover auto-import fires before the opponent is known → it exports today's generic build, unchanged (Task 6 `test_no_foe_keeps_static_runes`).
5. A role with no alternates left after pruning → no "More builds" control rendered; switching champion resets the selection to Main (Task 9 manual check + `test_build_options_without_alts`).

---

### Task 1: Decision core

**Files:** Create `helpers/matchup/decide.mjs`, `helpers/tests/decide.test.mjs`; Modify `package.json` (script `"test": "node --test helpers/tests/"`)

**Interfaces:**
- Produces:
  - `decide(options: Array<{id, wr: number /*0-1*/, n: number}>, { minGames = 150, z = 2 } = {}) -> { choice, common, switched: boolean } | null` (null when the most common option has < minGames).
  - `acrossBrackets(byBracket: { low?, mid?, high? } /* each an options array */, start: "low"|"mid"|"high", opts) -> { choice, bracket, switched } | null`.
  - `runePage(statsByBracket, trees, start, staticPage) -> { keystone, primary, primaryRunes, secondary, secondaryRunes, shards, bracket } | null` — `trees` is `RUNE_TREES` shape `{ [tree]: { rows: [[names…] …] } }`; returns null when the page can't be completed legally (the caller keeps `staticPage`).
  - `scalingVerdict(pairTime, baseTime, { z = 2 } = {}) -> { verdict: "outscale"|"fade"|"even", turnMinute: number|null } | null` — inputs are lolalytics `sidebar.time` objects `{ time: {1..7: games}, timeWin: {1..7: wins} }`; early = buckets 1–3 (< 25 min), late = 6–7 (> 35 min); the test statistic is (pair late − early) − (base late − early) against the combined standard error; `turnMinute` is the lower bound (15/20/25/30/35/40) of the first bucket from 4 on where the pair's win rate crosses the base's.

- [ ] **Step 1: Failing tests**

```js
test("keeps the most common when the gap is under 2 SE", () => {
  assert.equal(decide([{ id: "LT", wr: .565, n: 464 }, { id: "Grasp", wr: .610, n: 123 }]).choice.id, "LT");
});
test("switches when a less common option wins by more than 2 SE with 150+ games", () => {
  assert.equal(decide([{ id: "A", wr: .50, n: 3000 }, { id: "B", wr: .56, n: 800 }]).choice.id, "B");
});
test("returns null under 150 games", () => assert.equal(decide([{ id: "A", wr: .6, n: 90 }]), null));
test("falls back low -> mid -> high", () => {
  const r = acrossBrackets({ low: [{ id: "A", wr: .5, n: 80 }], mid: [{ id: "B", wr: .5, n: 400 }] }, "low");
  assert.deepEqual([r.choice.id, r.bracket], ["B", "mid"]);
});
test("rune page is legal by construction", () => { /* one rune per row, secondary from two different rows, shards from legal rows */ });
test("incomplete rune data returns null", () => { /* missing a primary row -> null */ });
test("Irelia vs Kayle fades, Kayle vs Irelia outscales, an even pair is even", () => { /* fixture time objects from .scratch cache */ });
```

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `feat(matchups): decision rule, rune page and scaling verdict`.

### Task 2: Shared lolalytics fetching and pair selection

**Files:** Create `helpers/lolalytics-fetch.mjs`, `helpers/matchup-pairs.mjs`; Modify `helpers/gen-matchup-starts.mjs` (import them; behaviour unchanged)

**Interfaces:**
- Produces: `fetchPage(url: string, cacheFile: string, { maxAgeDays = 7, offline = false } = {}) -> Promise<string|null>` (gzip cache, the existing throttle and user agent); `rolePageUrl(dd, role, tier, window)`, `vsPageUrl(dd, role, foeDd, tier, window)`; `selectPairs(rolePage) -> string[]` (the existing 80%-of-games / 300+ games rule).
- [ ] **Step 1:** Capture today's output: `node helpers/gen-matchup-starts.mjs 30 --offline` into a temp copy of `src/data/matchupStarts.js`.
- [ ] **Step 2:** Extract the functions; `gen-matchup-starts.mjs` imports them; the cache path gains a tier segment with `emerald_plus` reading the existing `.scratch/starts/cache/30/` layout unchanged (so no re-download).
- [ ] **Step 3:** Rerun offline → `matchupStarts.js` byte-identical to Step 1 (`git diff --exit-code src/data/matchupStarts.js`).
- [ ] **Step 4:** commit `refactor(gen): shared lolalytics fetch and pair selection`.

### Task 3: The generator

**Files:** Create `helpers/gen-matchup-data.mjs`, `helpers/tests/gen-matchup-data.test.mjs`, `helpers/tests/fixtures/` (two role pages and two matchup pages, gzipped, copied from the cache); Modify `package.json` (`"gen:matchups": "node helpers/gen-matchup-data.mjs"`)

**Interfaces:**
- Consumes: Tasks 1–2; `RUNE_TREES` read from `App.jsx` the way `helpers/check-rune-rows.mjs` reads it; the static rune constants via `src/data/champs/index.js`.
- Produces: `public/data/matchup-data.json`:
  `{ patch, window, generated, pairs: { "<dd>|<role>|<foeDd>": { runes: { low, mid, high } /* runePage() for each start bracket, or null */, items: { low, mid, high } /* per slot 1-5: up to 3 { id, wr, n, minute } after decide() */, scaling: { verdict, turnMinute } | null } } }`
  and the CLI `node helpers/gen-matchup-data.mjs [window] [--offline] [--plan] [--tiers=iron,bronze,…]`.
- [ ] **Step 1: Failing tests:** `test_writes_pairs_for_fixture_pages` (keys, three brackets present), `test_brackets_are_tier_sums` (a fixture rune's games in low = iron + bronze + silver), `test_every_page_passes_rune_legality` (feeds the output through the same row check as `check-rune-rows.mjs`), `test_file_stays_under_size` (fixture output per pair under 2 KB).
- [ ] **Step 2–4:** fail, implement, pass.
- [ ] **Step 5:** Run the real download in the background: `node helpers/gen-matchup-data.mjs 30` (about 3 hours; `--plan` first to print the page count). Commit the generator, tests and fixtures now: `feat(gen): per-bracket matchup data generator`; commit `public/data/matchup-data.json` when the download finishes (Task 10).

### Task 4: The player's rank

**Files:** Create `src/data/rankBracket.js`, `helpers/tests/rankBracket.test.mjs`; Modify `electron/main.cjs` (IPC `frge:get-rank`), `electron/preload.cjs` (expose `getRank`)

**Interfaces:**
- Produces: `bracketForRanked(stats: object | null) -> "low"|"mid"|"high"` (input is the LCU `/lol-ranked/v1/current-ranked-stats` body: `queueMap.RANKED_SOLO_5x5.tier`, `queueMap.RANKED_FLEX_SR.tier`, `queueMap.RANKED_SOLO_5x5.previousSeasonEndTier`); `window.frge.getRank() -> Promise<{ bracket, source: "solo"|"flex"|"lastSeason"|"default" }>` (main process calls `lcu("GET", "/lol-ranked/v1/current-ranked-stats", creds)` with a 3 s timeout; any failure → `{ bracket: "high", source: "default" }`).
- [ ] **Step 1: Failing tests:** `test_iron_solo_is_low`, `test_gold_flex_used_when_solo_unranked_is_mid`, `test_last_season_used_when_both_unranked`, `test_unknown_tier_is_high`, `test_null_is_high`.
- [ ] **Step 2–4.** **Step 5:** commit `feat(rank): bracket from the player's League rank`.

### Task 5: Loading the data in the app

**Files:** Create `src/data/matchupData.js`, `helpers/tests/matchupData.test.mjs`

**Interfaces:**
- Produces: `loadMatchupData(fetchImpl = fetch) -> Promise<Data|null>` (fetches `data/matchup-data.json` relative to the page; returns null on any error, on a missing `pairs` object, or when `patch` doesn't match `DDRAGON_VERSION`'s major.minor); `matchupFor(data, dd, role, foeDd, bracket) -> { runes, items, scaling } | null` (picks `runes[bracket]` / `items[bracket]`).
- [ ] **Step 1: Failing tests:** `test_missing_pair_returns_null`, `test_bad_file_falls_back` (truncated JSON, wrong patch, network error → null), `test_bracket_selects_variant`.
- [ ] **Step 2–4.** **Step 5:** commit `feat(app): matchup data loader`.

### Task 6: Dynamic runes on the main build

**Files:** Modify `src/App.jsx` (where `recommendedRunes` merges `champOverrides`), `helpers/screen-exports.mjs` and `helpers/check-rune-rows.mjs` (also screen every dynamic page in the data file); Create `helpers/tests/dynamicRunes.test.mjs`

**Interfaces:**
- Consumes: Tasks 4–5. Produces: `dynamicRunesFor({ champ, role, foeDd, bracket, data, staticPage, override }) -> page` in `src/data/matchupData.js` (override wins, then the dynamic page, else `staticPage`).
- [ ] **Step 1: Failing tests:** `test_override_beats_dynamic`, `test_dynamic_used_when_foe_known`, `test_no_foe_keeps_static_runes`, `test_alternate_keeps_its_page`.
- [ ] **Step 2–4:** fail, implement, pass; App loads the data once (`useEffect` on mount) and the rank at startup and at each new champ select (the existing champ-select callback), and passes both into the rune choice. **Step 5:** `npm run check:runes && npm run check:exports` → pass. Commit `feat(app): matchup runes for the main build`.

### Task 7: The "Vs lane & team" build

**Files:** Create `src/data/laneTeamBuild.js`, `helpers/tests/laneTeamBuild.test.mjs`; Modify `src/data/lcuExport.js` only if `buildExport` needs the new build passed as an alternate-shaped object

**Interfaces:**
- Consumes: `gamePlan` / `teamThreats` / `matchupAdvice` (existing), Task 5's `matchupFor`, Task 6's `dynamicRunesFor`.
- Produces: `laneTeamBuild({ champ, role, foeDd, enemies, mode, bracket, data }) -> { label: "Vs lane & team", corePath: string, runes: page, verdict: "outscale"|"fade"|"even"|null, turnMinute, planLine: string|null }`, shaped so `buildExport(champ, role, cls, laneTeam, …)` treats it like an alternate. Ordering per spec: *fade* → damage first, matchup slot-1 item kept, defensive answers after the core, `planLine` "Win lane, end early"; *outscale* → lane answers first, `planLine` "Safe lane, you outscale"; *even* → today's `gamePlan`; team damage lean of 4+ one type → team answers move into mid game. Late answers prefer items mixing damage and defence.
- [ ] **Step 1: Failing tests:** `test_fade_puts_damage_first`, `test_outscale_puts_lane_answers_first`, `test_even_matches_game_plan`, `test_team_lean_pulls_answers_to_mid`, `test_lane_team_without_data_matches_game_plan`, `test_titles_within_24_chars` (export every pair in the fixture data).
- [ ] **Step 2–4.** **Step 5:** extend `helpers/check-items.mjs` (or the script behind `npm run check:items`) to resolve every item the new build exports for each pair in the fixture data, both modes; `npm run check:items && npm run check:exports` → pass. Commit `feat(app): Vs lane & team build`.

### Task 8: Pruning the alternates

**Files:** Create `helpers/audit-alternates.mjs`; Modify the champion files it lists for removal

**Interfaces:**
- Produces: `node helpers/audit-alternates.mjs` prints every alternate as `keep|remove  <champ> <role> "<label>"  <reason>` and writes `.scratch/alt-audit.md`. Keep rules (spec): `tag === "meme"`; `tag === "off-meta"`; else a different keystone or first item from the main build **and** (5%+ of games or win rate within 1 point of the main) in the high bracket's cached role page (keystone share from `runes.stats`, first item from `item1`).
- [ ] **Step 1:** Run the audit; check by hand three keeps and three removes against lolalytics' role pages.
- [ ] **Step 2:** Remove the alternates marked remove (keep each file's Research comments for the ones that stay); `npm run check:runes`, `check:items`, `check:exports`, validator → pass.
- [ ] **Step 3:** commit `chore(builds): remove alternates that duplicate the main build or lack data`, with the removal list in the commit body.

### Task 9: Build selector and verdict chip

**Files:** Modify `src/App.jsx` (the `builds` list near the `Seg label="Build"` call), `src/ForgeCards.jsx` (a `MoreBuilds` dropdown component and the verdict chip in the plan strip)

**Interfaces:**
- Consumes: Task 7 (`laneTeamBuild`), the pruned `altBuilds`.
- Produces: build state `{ kind: "main" } | { kind: "laneTeam" } | { kind: "alt", index }` replacing the `altBuildIdx` sentinel (−1 main) without changing how `activeAlt` reaches `buildExport`; `buildOptions(altList, hasFoe) -> { tabs: [...], groups: { Alt, "Off-meta", Meme } }` (pure, in `src/data/buildOptions.js`, tested by `test_build_options_without_alts` and `test_groups_by_tag`). Tabs: "Main", then "Vs lane & team" only when a lane opponent is known; "More builds ▾" only when an alternate exists, its menu grouped by tag, showing the chosen name in its place. The verdict chip ("You outscale" / "They outscale" / "Even", plus "from N min") shows in the plan strip when the laneTeam build or a known opponent has a verdict.
- [ ] **Step 1:** Failing tests for `buildOptions`; **Step 2–4:** implement, pass.
- [ ] **Step 5:** Check in the desktop app (`npm run app:dev` with `npm run dev`): Pantheon Top shows two tabs and a dropdown with its alternates grouped; a champion with no alternates shows no dropdown; switching champion resets to Main; keyboard: Tab reaches the dropdown, Enter opens, arrows move, Escape closes; the 1920×945 and 806×1000 layouts still fit (CLAUDE.md "Fit").
- [ ] **Step 6:** commit `feat(ui): two build tabs, More builds dropdown, scaling chip`.

### Task 10: Data, checks and docs

**Files:** Add `public/data/matchup-data.json` (from Task 3's download); Modify `CLAUDE.md` (a "Dynamic matchup builds" section: generator, brackets, rule, rank order, patch-day step), `CHANGELOG.md` (Unreleased)

- [ ] **Step 1:** When the download finishes, run `node helpers/gen-matchup-data.mjs 30 --offline` → the data file; spot-check Volibear Top vs Fiora (low bracket: report what the rule picks, with numbers) and Irelia Top vs Kayle (verdict fade).
- [ ] **Step 2:** `npm test`, `npm run check:runes`, `check:items`, `check:exports`, validator, brace balance, `npm run build` → all pass; ESLint on `src/App.jsx` adds no findings over its current 19.
- [ ] **Step 3:** commit `feat(data): matchup data for 16.23` and `docs: dynamic matchup builds`; open the PR against `frge-gg` with the Task 8 removal list.
