# Search, versus and counters: plan

**Spec:** `docs/superpowers/specs/2026-12-07-search-versus-counters-design.md`. Built inline, tests first for the data and search modules.

1. **Rates data.** `helpers/matchup/rates.mjs` `combineRates(tables, ddByKey, selfDd)` merges tiers by games and applies the minimums. `helpers/gen-matchup-rates.mjs` (`gen:rates`) writes `public/data/matchup-rates.json`. Tests: `helpers/tests/rates.test.mjs`.
2. **App data module.** `src/data/matchupRates.js`: `loadMatchupRates`, `ratesFor`, `rateVs`, `bestInto`, `hardestInto`, `bansFrom`. Wrong patch or a broken file = null. Tests: `helpers/tests/matchupRates.test.mjs`.
3. **Search.** `commandSearch.js`: `x vs y` queries and `versusRows()`. Tests: `helpers/tests/commandSearch.test.mjs`.
4. **UI.** Search field, versus button in `CommandMenu.jsx`, win rate and x beside the opponent, `CountersTab.jsx`, Build / Counters switch. Delete `CounterPicker.jsx`.
5. **Bans** from the data in champ select, Draft coach and How to play.
6. **Check** in a browser at wide, docked and narrow widths; run every check; CHANGELOG and CLAUDE.md.

## Review focus
- Entering champ select after browsing a matchup: main build, no leftover opponent.
- `darius vs trynda` then `panth vs trynda`: the second still opens the matchup build.
- A champion and role with no data: no empty tab, hand-picked bans.
- Searching the champion you're already on: no "Pantheon vs Pantheon".
- An opponent from another lane: no win rate shown, no crash.
