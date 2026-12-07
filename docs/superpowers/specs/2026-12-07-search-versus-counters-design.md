# Search, versus and counters: design

Approved by the owner on 2026-12-07, from his lolalytics screenshots.

## Intent
One flow instead of two: search a champion, see the build, search again, see the build against that champion. Plus a Counters tab: who is best to play against, who is hardest, who to ban.

## Goals
1. **Always-visible search field** in the top bar (Ctrl+K still works).
2. Picking a champion shows its build, without an opponent.
3. A second search shows "Pantheon vs Tryndamere" on the result. Typing `panth vs trynda` works too.
4. Versus shows the matchup's runes and items (the FRGE-Optimal build), the win rate and games, and an x to clear it.
5. **Build / Counters** tabs on the champion page. Counters replaces the Counter picker.

## Non-goals
- No fetching from lolalytics while the app runs. No per-tier (Iron only) numbers: one tier has too few games.
- No change to how the opponent is chosen in champ select (the Enemy team panel).

## Data
- `public/data/matchup-rates.json`, from `npm run gen:rates`: per champion, role and bracket (Iron-Silver, Gold-Platinum, Emerald+), each lane opponent's win rate and games over 30 days.
- An opponent needs 200 games and 0.3% of the role's games.
- **Hardest / best:** by win rate. **Bans:** games × (your average win rate − your win rate into them), so a ban covers how badly you lose and how often you meet them.
- The same bans replace the hand-picked ones in champ select, Draft coach and How to play. Without data for the patch, the hand-picked bans show.

## Approaches considered
- **Extend the Ctrl+K menu (chosen):** the name matching and keyboard control already work.
- A separate second search box: two boxes that look alike, more to learn.
- Live lolalytics requests: always current, but slow, unofficial, and breaks when they change the page.

## Rules that must hold
- Choosing an opponent while browsing must never change what champ select imports: entering champ select clears it.
- The ability notes from the Counter picker stay reachable: Counters shows them for the chosen opponent.
- Player-facing text stays short (`player-facing-text` skill).
