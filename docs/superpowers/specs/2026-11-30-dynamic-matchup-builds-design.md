# Dynamic matchup runes and builds — design

Date: 2026-11-30 · Status: awaiting the owner's approval · App: FRGE.GG (`D:\projects\pantheon-guide`)

## Intent

FRGE's rune pages are static: one page per champion-role, shared by all 13 enemy classes, from a hand-curated snapshot. Builds adapt to the opponent only through trait rules (resist swaps, anti-heal, three same-row rune swaps). The owner hit this in a Volibear Top game against Fiora: the page stayed Lethal Tempo and nothing reacted to the lane.

This change makes runes and builds follow the **real data for the exact lane matchup**, and adds a **"Vs lane & team"** build option that plays the lane opponent early and mid game and the enemy team late, in an order set by **who outscales whom**.

## Evidence (research run 2026-11-30)

Across all 4,207 cached lane pairs (Emerald+, 30 days to 2026-10-22, ~25M games; `.scratch/matchup-research/report.md`):
- **Scaling:** of 3,847 pairs with enough games at both ends, 23% fade late (win early), 29% outscale, 48% even (2-SE test, <25 min vs >35 min). Extremes: Irelia Top vs Kayle 73% → 40%; Vayne Top vs Malphite 26% → 56%.
- **Runes:** under the owner's rule (below), the keystone changes in 9% of pairs and at least one rune row in 23%.
- **Items:** the first item changes in 14%. Late, items mixing damage and defence beat their slot's average by 0.5–0.9 points whatever the scaling; pure defence and pure damage trail.
- **Volibear vs Fiora:** fades (52.0% → 45.1%); Emerald+ keeps Lethal Tempo and Dusk and Dawn; Grasp (61.0% over 123 games) and a Bramble Vest start only lead in Bronze, on samples too thin for the rule. Hence the rank brackets below.

## Goals

1. **Dynamic runes.** When the lane opponent is known, the main build's rune page is chosen from that matchup's data, row by row, and stays a legal page.
2. **"Vs lane & team" build option** in the build tabs (it appears once the lane opponent is known): matchup-chosen runes; items that answer the lane opponent in lane and mid game and the enemy team late; ordered by the scaling verdict.
3. **Scaling verdict** for every pair with enough data: you outscale / they outscale / even, with the minute it turns.
4. **The player's own rank picks the data.** FRGE reads the rank from the League client and uses one of three brackets: **low** (Iron + Bronze + Silver), **mid** (Gold + Platinum) or **high** (Emerald+). A decision without enough games in the player's bracket falls back to the next bracket up (low → mid → high).
5. **A tidier build selector.** Redundant alternates are removed; the rest move out of the tab row into a dropdown.
6. **One data file per patch,** generated on the owner's PC, shipped with the app. No network at runtime.

## Non-goals

- Fetching anything live during champ select (approach 2, rejected).
- Changing an alternate build's identity (River Shen stays Spellbook, meme builds stay meme).
- Replacing the owner's curated Pantheon `champOverrides` pages.

## Anti-goals (failure even if it works)

- An illegal rune page reaching the client (two runes from one row, a rune from the wrong tree, a shard from the wrong row).
- A choice made from a sample below the minimum, presented as data.
- Any slowdown in champ select, or any runtime call to lolalytics.
- Player-facing text explaining sources, sample sizes or how the choice was made (the `player-facing-text` skill).

## The owner's decision rule (memory: frge-winrate-over-pickrate)

For every choice (each rune row, the keystone, each item slot): take the **most common** option; switch to a less common one only if its win rate beats the most common by **more than 2 standard errors** and it has at least **150 games**. Per decision, start in the player's bracket; if its most common option has fewer than 150 games, move up a bracket (low → mid → high); if none has enough, keep the static default.

## The player's rank (owner, 2026-11-30)

- Read through the existing LCU connection in `electron/main.cjs` (`/lol-ranked/v1/current-ranked-stats`), exposed to the renderer as `window.frge.getRank()`, refreshed when the client connects and at each champ select.
- Order: current Solo/Duo tier, then Flex tier, then last season's Solo/Duo end tier, then **high** (Emerald+).
- Mapping: Iron, Bronze, Silver → low; Gold, Platinum → mid; Emerald, Diamond, Master, Grandmaster, Challenger → high.
- Outside the desktop app (or with the client closed) the bracket is high.
- The bracket is never shown as player text beyond what changes a decision; the rank itself is not stored anywhere but memory.

## Approaches considered

1. **Generate per patch, ship with the app (chosen).** Extends the existing start-item generator; instant, offline, deterministic, testable. Costs: data trails by a patch-day refresh, about 3 hours of downloads per patch for six tiers, a few MB in the app.
2. Live fetch in champ select. Always fresh, but every user's app scraping an unofficial site mid champ select: slow, brittle, blockable, wrong for a public app.
3. Shipped data plus an optional live refresh. Most work for little gain.

Chosen by the owner, 2026-11-30 ("Option 1, go with your pick").

## Design

### Data pipeline

- **Generator:** `helpers/gen-matchup-data.mjs` (new), reusing `helpers/lolalytics-page.mjs` and the page cache layout of `gen-matchup-starts.mjs` (`.scratch/starts/cache/<window>/{role,vs}/`), with a tier segment added to the cache path. Unofficial, report-only, never in CI, like `gen:starts` and `gen:boots`. Script: `npm run gen:matchups [window]`.
- **Pages:** for each roster champion-role, its role page and its matchup pages (the same 80%-of-games / 300+ games pair selection as `gen:starts`), fetched for `iron`, `bronze`, `silver` (summed into low), `gold`, `platinum` (summed into mid) and `emerald_plus` (high). About 3 hours of downloads per patch at the existing throttle (owner accepted).
- **Extracted per page:** `runes.stats` (per rune: pick %, win rate, games; shards per row), `item1`–`item5` (id, win rate, pick %, games, average minute), `sidebar.time` (games and wins per game-length bucket), `header.n` and `header.wr`.
- **Output:** `public/data/matchup-data.json`, lazy-loaded by the app (not bundled into the JS). It stores **decisions plus the evidence the UI needs**, not raw tables: per pair, the chosen rune page (keystone, rows, secondary tree, shards) with the bracket used, up to 3 items per slot with win rate / games / minute, and the scaling verdict with the turning minute. The file records its patch and window, like `bootsTiming.js`.

### Choosing a rune page (legal by construction)

1. Keystone by the rule among keystones; the primary tree is the keystone's tree.
2. Primary rows 1–3: the rule among that tree's runes in each row.
3. Secondary tree: the tree (not the primary) with the most games summed across its rune picks.
4. Secondary runes: its two rows with the most games, the rule within each.
5. Shards: the rule within each shard row, restricted to the row's legal options (offense Adaptive / Attack Speed / Ability Haste; flex Adaptive / Move Speed / Health scaling; defense Health / Tenacity / Health scaling).
6. If any step lacks data, that part falls back to the static page; if the result fails `check:runes` legality, the whole page falls back.

Rows are chosen independently, so a page can combine choices that are rarely played together; accepted, because each row's choice is what wins in that matchup.

### Scaling verdict

Compare the pair's win rate in games under 25 minutes with games over 35 minutes, **relative to the champion's own curve** from its role page (late minus early, pair minus baseline), so short stomps don't read as scaling. A gap over 2 standard errors gives "you outscale" or "they outscale"; otherwise "even". The turning minute is the first bucket where the pair's win rate crosses the champion's baseline.

### "Vs lane & team" build

- **Runes:** the dynamic page.
- **Start:** unchanged (`dataStartsFor`, already per matchup).
- **Lane phase:** first item and early components from the matchup's slot 1 by the rule; lane answers from `matchupAdjust`.
- **Mid game:** slots 2–3 from the matchup by the rule, merged with lane answers that are still relevant.
- **Late game:** `teamThreats` answers, preferring items that mix damage and defence when an answer has a choice (research finding).
- **Order by verdict:**
  - *They outscale* (you fade): damage items first, the matchup's lane-winning first item kept, defensive answers moved later; plan line "Win lane, end early".
  - *You outscale:* lane-safety answers first, scaling items next, team answers late; plan line "Safe lane, you outscale".
  - *Even:* today's `gamePlan` order.
  - The owner's "or the other way round": when the enemy team's damage lean is strong (4+ of one type), team answers move into mid game, as `gamePlan`'s conflict handling already does.
- **Export:** the same `buildExport` path and item-set blocks (Start, First back, Lane, Mid game, Late game, …); block titles stay within 24 characters.

### Where dynamic runes apply

- The main build: dynamic when the opponent is known; otherwise the static page.
- "Vs lane & team": always dynamic.
- Alternates: static (their page is their identity); trait swaps still offered.
- Pantheon's curated `champOverrides`: still win over the dynamic page (the owner authored them).

### Pruning the alternates (owner, 2026-11-30)

Keep an alternate if it is:
- a **meme** build (`tag: "meme"`), or
- an **off-meta creator build** (`tag: "off-meta"`, sourced from a video), or
- a **different, viable build**: a different keystone or a different first item from the main build (memory: alternates only when different), **and** in the high bracket's role data either 5%+ of games or a win rate within 1 point of the main build's.

Everything else is removed (git history keeps it). An audit script (`helpers/audit-alternates.mjs`, report-only) lists every alternate with keep/remove and the reason; the removal list goes in the PR description for the owner to skim before merge.

### UI (player-facing text skill)

- **Build selector:** two visible tabs, **Main** and **Vs lane & team** (the second appears once a lane opponent is known), then a **More builds ▾** dropdown listing the remaining alternates grouped **Alt / Off-meta / Meme**. Selecting one shows its name in place of "More builds". Keyboard and screen-reader accessible like the existing segmented control.
- A short verdict chip in the plan strip: **"You outscale"**, **"They outscale"** or **"Even"**, with the minute ("from 35 min") when there is one.
- The rune page shows as usual; no source, bracket or sample text in the product. The research numbers stay in the data file and code comments.

### Checks

- `check:runes`, `check:items` and `check:exports` run over the dynamic pages and the new build for every pair in the data file, in both modes.
- New unit tests: the decision rule (switch only beyond 2 SE with ≥150 games), bracket fallback, page legality by construction, the scaling verdict against fixtures (Irelia vs Kayle fades, Kayle vs Irelia outscales, an even pair), and the build order per verdict.

## Decided by Claude (the owner can overrule)

- Minimum 150 games per option, z = 2 (the research thresholds).
- Brackets are sums of lolalytics' per-tier pages (it has no combined filter).
- Owner's choices (2026-11-30): three brackets with fallback upward; rank order Solo/Duo → Flex → last season → high; keep meme + creator + data-viable alternates; two tabs plus a grouped dropdown.
- Curated Pantheon overrides keep precedence; alternates stay static.
- Data as lazy-loaded JSON in `public/data/`, decisions only.
- Verdict chip wording: "You outscale" / "They outscale" / "Even".

## Left to the builder

File and function names beyond those above, the JSON schema, the throttle and cache age (reuse `gen:starts` defaults), and how the build tab is stored in state (it is not a champion `altBuilds` entry and must not shift alternate indices).

## Open for later (not blocking)

- Regenerating `matchupStarts` from the same downloads, so one patch-day run refreshes both.
