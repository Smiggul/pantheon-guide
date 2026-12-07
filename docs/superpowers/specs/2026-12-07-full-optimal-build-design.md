# The full FRGE-Optimal build

Date: 2026-12-07. Owner's request: "I don't want it to search, I want it to be based off of
the currently selected champion, and it changes the entire current build according to the
matchup, runes and all", then "top v top, mid v mid, jung v jung, along with our existing team
comp item builder, and import the matchup build in champ select as the Optimal build pill".

## What the player gets

- Pick an opponent beside the selected champion and the whole build changes: runes, stat
  mods, skill order, summoner spells, start, boots and five items.
- In champ select, once the lane opponent is known, the FRGE-Optimal pill is selected and
  imported. Another pill picked by hand stays until the opponent changes.
- The enemy team's answers (gamePlan) go on top: items 1 to 3 are the matchup's, items 4 and 5
  give way to what the team calls for.
- A pair without data keeps the build the app shows today.
- "vs" leaves the top search. The Counters tab stays.

## Data

Changed the same day: the data is private to the owner's PC, his champions only, runes and
items only (`docs/CLAUDE-history.md`). The plan below was for every champion, in the app.

- Same lane only, all five roles. Every opponent met 1,500+ times over all tiers, plus the
  pairs the Emerald+ rule already covered: about 13,400.
- One file per champion, `public/data/matchups/<Data Dragon key>.json`, loaded when the
  champion is selected. Never fetched from lolalytics at runtime.

## Decisions

- Runes, spells, start, boots, max order, items: the owner's rule of 2026-12-01 (expected win
  rate against the champion's own data, switch on a gain of 1+ point), low -> mid -> high.
  With too few games in the matchup, the champion's own most common choice.
- Level-by-level sequence: the most common one for the chosen max order. Not by win rate:
  only games that reach level 15 are counted, so near-identical sequences differ by 20 points.
- Items are chosen slot by slot. Left out of a slot: what is already in the path, items the
  game does not allow together (`src/data/itemGroups.js`), and items players of the champion
  do not combine with the path so far (no AD item after an AP start on Udyr).
- Stat mods: whole sets, from the most picked and the best rune setup of each page.

## Approaches considered

- **Per-slot decisions with a path check (chosen).** Uses every game in the matchup.
- lolalytics' "Highest Win Build" as shown: 6 to 50 games, mostly luck.
- Fetching pages when an opponent is picked: breaks the rule that the app never contacts
  lolalytics.
