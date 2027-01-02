# Changelog

All notable changes to **FRGE.GG** are recorded here, newest first.

From the release after 0.21.1, versions read `0.<LoL patch>.<features>.<build updates>` (the owner, 2026-10-26):
- **The second number is League's patch** (26.21, Data Dragon 16.21, is `0.21`). A new patch starts at `.1.1`.
- **The third number counts feature releases** on that patch (`0.21.2.1`).
- **The fourth counts champion build updates** (`0.21.1.2`).
- Season 27 moves the first number to `1`.

The installer and the auto-updater only take three numbers, so a release ships as `0.<patch>.<features × 100 + builds>` (`0.21.1.1` ships as `0.21.101`); the app shows the four-part version.

Every release that ships a new downloadable build gets an entry below and a
matching GitHub Release. Changes land in **[Unreleased]** as they're made and are
rolled into a numbered version when a build is cut.

## [Unreleased]

## [0.24.2.1] — 2027-01-02

### Added
- **Last game:** after a ranked or normal game, FRGE opens a breakdown: what to fix and when, you against your lane opponent, damage, and the scoreboard. Your last 20 games are filled in the first time.
- **Last game:** time you were away (a disconnect) is marked on the chart and left out of the advice.
- **Settings, After a game:** turn the breakdown, or the small pictures of your deaths, off.
- **Volibear Top:** a High damage alternate (Statikk Shiv, Hextech Gunblade, Shadowflame, Stormsurge, Rabadon's Deathcap).

### Changed
- **Sion Jungle:** the Sunfire Aegis tank build is now the main build. Heartsteel is the alternate.
- **Volibear:** builds that open with Statikk Shiv start Doran's Ring in lane, and the first back is Dark Seal and Boots, or Aether Wisp.

## [0.24.1.3] — 2026-12-15

### Changed
- **Pantheon Mid:** the main rune page is now Press the Attack, with Presence of Mind, Legend: Haste, Cut Down, Transcendence and Scorch.
- **Pantheon Top:** still Stormraider's Surge, now with Manaflow Band and Cut Down instead of Axiom Arcanist and Absorb Life, and new shards.

## [0.24.1.2] — 2026-12-10

### Changed
- **Galio Top:** the tank alternate is now an Aftershock build: Doran's Helm start, Mercury's Treads, Hollow Radiance and Imperial Mandate, with Kaenic Rookern or Abyssal Mask fourth.

## [0.24.1.1] — 2026-12-09

### Added
- **Galio Top:** a full AP build (Liandry's Torment, Luden's Echo, Arcane Comet) with an Abyssal Mask tank alternate, and Top bans.

### Changed
- **Patch 26.24:** items, champions and skins from League's new patch.
- Your matchup builds from patch 26.23 keep working on 26.24 until new ones are made; hover the FRGE-Optimal tab to see which patch they're from.
- The spelling checker is off, so FRGE no longer contacts Google.

### Fixed
- **How to play** shows the skill order for your role, the same as the build page.

### Not yet updated
- Ability text and lane positions are still from 26.23: CommunityDragon hasn't published 26.24 yet. They follow in a build update.

## [0.23.10.1] — 2026-12-07

### Changed
- **Better at finding your lane opponent** in champ select.
- Starting items, boots and jungle pets follow FRGE's own builds.
- Riot's legal notice is at the foot of the build page and in Settings.

### Removed
- **Numbers that came from other sites:** the Counters tab, win rates, the tier list, "Your pool" and counter picks in champ select, and the "Higher win rate" builds. The plan is to bring them back with our own numbers from Riot.

## [0.23.9.1] — 2026-12-07

### Changed
- **FRGE-Optimal is a whole matchup build:** runes, stat mods, start, boots and five items against your lane opponent. Champ select selects it and imports it, with items for their team on top.
- **Pick the opponent beside your champion.** The build changes with it.
- **Change the opponent in game** and the items follow.

### Removed
- **The matchup data no longer comes with the app.** FRGE-Optimal only shows when the data is on your PC; otherwise you get the champion's own build.
- "vs" in the top search.

## [0.23.8.1] — 2026-12-07

### Added
- **Search for a matchup.** Search your champion for its build, then search the opponent and press "vs" (or Shift+Enter) for the build against them. "darius vs trynda" works in one go.
- **Counters tab.** Next to the build: who is best to play against, who is hardest, the best bans, and every lane matchup, with win rates at your own rank. Click a champion to open that matchup's build.
- **Your win rate in the matchup** shows beside the opponent.

### Changed
- **Bans follow the win rates at your rank:** the champions that cost you the most games, in champ select, Draft coach and How to play.
- **Picking an opponent opens the FRGE-Optimal build** when there is one. The × beside the opponent clears it.

### Removed
- The Counter picker page. The Counters tab replaces it, with its ability notes.

## [0.23.7.1] — 2026-12-07

### Added
- **Runes follow your lane matchup.** Once your lane opponent is known, the main build's rune page comes from what wins in that exact matchup at your own rank (Iron-Silver, Gold-Platinum or Emerald+, read from the League client). Your curated pages and alternates keep their own runes.
- **"FRGE-Optimal" build.** A second build tab, once your lane opponent is known: matchup items and runes, ordered by who outscales whom, with answers to the enemy team.
- **Who outscales whom.** A chip next to the build tabs: "You outscale", "They outscale" or "Even", with the minute it turns.

### Changed
- **Build tabs are tidier.** Alternates moved into a "More builds" menu, grouped Alt / Off-meta / Meme.
- **12 alternates removed** that only reordered the main build's items or that almost nobody plays (Sett Top Hail of Blades, Volibear Top Full Tank, Jinx Phantom Dancer kite, Lee Sin Sundered Sky, Garen Youmuu's lethality, Naafiri lethality burst, Jhin Collector, Talon Axiom Arcanist, Vex Stormsurge, Bel'Veth Guinsoo's, Anivia Malignance, Illaoi Sterak's second).
- **Tier list updated for patch 26.23.** All three brackets now come from live win and pick rates. Overall: Garen and Singed are OP top, Sion and Wukong OP in the jungle, Ekko and Fizz OP mid, Kog'Maw OP bot, Taric and Leona OP support. Low Elo now reflects Iron to Silver games.

### Security
- Updated Electron to 43.9.1 and the update checker's file reader.

## [0.23.6.1] — 2026-11-30

### Added
- **Champ select remembers your last pick per role.** Lock in Pantheon as Top and Wukong as Jungle, and your next Jungle game opens on Wukong: pre-hover hovers it and imports its Jungle build. Settings > General lists each role's last pick, with a button to clear it.
- **Shen Jungle: River Shen alternate.** Unsealed Spellbook, Bami's Cinder into Heartsteel, Lucidity boots and Dead Man's Plate, with play tips for the clear, the 6-minute Ghost swap and the 10-minute Teleport.
- **Five off-meta setups from Skill Capped's end-of-season video (30 Nov 2026):**
  - **Kayle Top, "Level 1 all-in":** Exhaust, Press the Attack with a Resolve secondary, and how to win the level 1 fight.
  - **Annie Mid, "Ghost skirmisher":** Deathfire Touch, Malignance into Rocketbelt and Rylai's, Flash and Ghost.
  - **Sion Jungle, "Frontline tank":** Sunfire Aegis, Unending Despair, Abyssal Mask. Sion Jungle also gets play tips for the clear and level 6 ganks.
  - **Ziggs Bot:** play tips for poking, shoving and taking plates.
  - **Rammus Support:** a new role, built around roaming, with Thornmail and Dead Man's Plate.
- **Alternate builds can recommend their own summoner spells** (Exhaust for the Kayle all-in, Ghost for Annie).

### Fixed
- **Only one FRGE.GG runs at a time.** Opening it again brings up the window that's already running instead of starting a second copy. Some installs started two copies at logon because an old startup entry from early builds was never removed; FRGE.GG now removes it.

## [0.23.5.4] — 2026-11-26

### Fixed
- **Garen Top: Proxy invade** now builds what was bought in the video: Stridebreaker, Black Cleaver, Spear of Shojin, then Dead Man's Plate.

## [0.23.5.3] — 2026-11-26

### Added
- **Garen Top: Proxy invade.** A level 1 cheese: clear the first wave behind their tower, then invade their jungler. Stormraider's with Absolute Focus, and play tips for each step.
- **Garen joins your Top pool.** Champ select now ranks him with your other top laners against the lane opponent.

## [0.23.5.2] — 2026-11-25

### Changed
- **More of your pool opens by game state.** The Ahead / Even-Behind switch picks a different first or second item on Pantheon Top's Lethality Carry, PTA Bruiser, Cleaver Bruiser and Meme builds, Pantheon Jungle (main and Cleaver Teamfight), Volibear Top and Jungle, Shen Top, Dr. Mundo Top, Yorick Top (main and Black Cleaver rush) and Trundle Top.
- **Pantheon's Meme Build hits back.** Ahead, Overlord's Bloodmail turns the Heartsteel health into damage, and Sunfire Aegis, Unending Despair, Thornmail and Warmog's are in its situational items.

## [0.23.5.1] — 2026-11-25

### Changed
- **Pantheon Top opens by game state.** Ahead: Voltaic Cyclosword › Bastionbreaker › Lord Dominik's Regards. Even or behind: Eclipse › Black Cleaver › Death's Dance. The Stormraider's runes stay. The Ahead / Even-Behind switch now changes the build card, the game plan and the item set sent to the client.

## [0.23.4.1] — 2026-11-25

### Added
- **Trundle Top**, with its own build and runes, and in your Top pool.

### Fixed
- **Your pool no longer names a losing pick.** When every champion in your pool loses the lane, it says so and points you to Counters. Clicking a pool champion opens the lane you're in.
- **Pantheon always shows in your pool**, your comfort pick. Against rare top laners he used to drop out for lack of games at your rank; he now shows the Emerald+ rate there.
- **Volibear Top suggests banning Jax, Illaoi and Teemo**, his worst lanes. Fiora and Aatrox are good lanes for him.

## [0.23.3.1] — 2026-11-24

### Added
- **Shen, Dr. Mundo and Yorick join your Top pool.**

### Fixed
- **Your pool ranks by your rank's win rates**, even when one of your champions has few games there. That champion now comes last, marked "few games". Into Singed it no longer suggests Volibear first.
- **Your pool says when it's a toss-up or a losing lane**: "Close" when the gap could be chance, "Few games" when the numbers are thin, and "All lose this lane" when every option is under 50%.

## [0.23.2.3] — 2026-11-24

### Changed
- **Pantheon Top: new Cleaver Bruiser build**: Black Cleaver › Sundered Sky › Death's Dance › Sterak's Gage, on Conqueror.
- **Pantheon Jungle: new Cleaver Teamfight build**: Black Cleaver › Death's Dance › Guardian Angel › Sterak's Gage.

## [0.23.2.2] — 2026-11-23

### Fixed
- **Your pool, Counters and Best vs their comp skip champions you can't pick**: banned ones, ones another player has locked in, and ones a teammate is hovering. With one pool champion left it names just that one.

## [0.23.2.1] — 2026-11-23

### Added
- **Counters in champ select**: the picks that beat your lane opponent, from real matchup win rates.
- **Your pool**: which of your own champions to play into your lane opponent, with the win rates side by side.
- **Vs their team**: the items that answer the whole enemy team, each with a short reason, including champions who stack health, armour or magic resist, and crit carries.
- **Best vs their comp** is back while your pick is open.
- **Higher win rate builds**: where a build wins clearly more often than the most played one, it is offered as an alternate beside the Standard build.
- **Favourite button** beside the champion name: FRGE opens on that champion.

### Changed
- **Against healers**, the anti-heal part (Executioner's Calling, Oblivion Orb, Bramble Vest) is bought in lane and the item finished later.
- **Builds checked against patch 26.23**: new rune pages for Viktor Bot, Malphite Jungle, Pantheon Support, Swain, Naafiri, Azir, Nunu, Bel'Veth, Talon Mid and Taliyah; new item orders for Draven, Hecarim, Talon Jungle, Zaahen Jungle and Jhin.

## [0.23.1.1] — 2026-11-18

### Changed
- **Patch 26.23** (Data Dragon 16.23.1; FRGE skipped 26.22, so this covers both). Champion, item, rune and skin data are up to date, including the new skins for Ahri, Akali, Evelynn, Kai'Sa, Neeko, Sona and Zoe.
- **Ability text for 26.23**, with the new numbers for this patch's changes: Annie, Azir, Bard, Ezreal, Galio, Gnar, K'Sante, LeBlanc, Master Yi, Mel, Syndra, Vel'Koz and Vi.

## [0.21.1.4] — 2026-11-02

### Changed
- **New look.** The forge-frog badge is the app, taskbar and tray icon.
- **The installer shows the version it installs**, in FRGE colours. Updates install quietly in the background and reopen the app.

## [0.21.1.3] — 2026-11-01

### Fixed
- **Back to the full guide after a game.** The in-game view now closes when your game ends, instead of staying up in the lobby until League closes.

## [0.21.1.2] — 2026-11-01

### Fixed
- **Stat shards import correctly.** 32 rune pages, Volibear's included, sent flat Health to the second shard row, which the client can't take. They now import as scaling Health in the second row and flat Health in the third.
- **No more items you can't buy.** Opportunity, Chemtech Putrifier and Demonic Embrace are gone from the shop and from the builds; supports now take Oblivion Orb against healing. Seraph's Embrace imports as Archangel's Staff, the item you buy.

## [0.21.1.1] — 2026-11-01

### Added
- **Command menu (Ctrl+K):** jump to any champion and lane ("darius jg", "tf mid") or any page (tier list, draft coach, settings) from anywhere in the app. Arrow keys and Enter, Esc closes. The top bar's Search opens it and shows the shortcut.
- **Level numbers on the skill order.** Every lit level in the 18-level grid shows its number, on the build page and in game.
- **Meme builds** for Pantheon, Volibear, Sion, Nasus, Yorick and Darius Top.

### Changed
- **Volibear Top:**
  - New **Heartsteel Tank** alternate: Heartsteel, Statikk Shiv, Thornmail and Spirit Visage, with Grasp of the Undying.
  - The Statikk alternate is now **Statikk Shiv first**, then Dusk and Dawn and Navori Flickerblade, the way players build it on patch 26.21.
  - The main rune page takes Adaptive Force in the second shard row.

## [0.21.1] — 2026-10-26

### Fixed

- **Change your lane opponent in game.** Tap "vs" in the in-game view to pick the right one from the enemy team, or go back to auto-detect.
- **Better lane opponent detection.** FRGE now places the whole enemy team in their lanes at once, so a Top champion who is jungling is no longer taken for your lane opponent.
- **An opponent you picked by hand no longer carries over** into your next game.

### Changed

- **Pantheon Top:** the Stormraider's build (Bastionbreaker, Voltaic Cyclosword, Edge of Night) is the main build, with how to play it. The Voltaic Cyclosword build is now the PTA Bruiser alternate.
- **New role: Darius Jungle**, with Youmuu's Ghostblade, Dead Man's Plate and Stormraider's Surge.
- **New alternates from the patch 26.21 guides:** Gangplank Top (Stormraider's), Cho'Gath Jungle (Hextech Rocketbelt), Taliyah Mid (Summon Aery), Anivia Mid (Malignance), Xayah (Conqueror), Twitch (Yun Tal scaling), Caitlyn (Collector first) and Thresh (Guardian).
- **Tier list updated for patch 26.21.** Darius, Miss Fortune and Vel'Koz Support move up; Zyra and Lillia are now OP in the jungle; Viktor, Caitlyn and Zed move down.
- **Scrollbars match the app.** Thin gold scrollbars instead of the system's grey ones.
- **Builds updated to how players build them on patch 26.21:**
  - **Miss Fortune Bot:** Bloodthirster first with Press the Attack. The Hubris and First Strike build is now an alternate.
  - **Camille Support:** Eclipse is the first item after Bloodsong. Sundered Sky first is now an alternate.
  - **Shyvana Top:** Experimental Hexplate first. Trinity Force first is now an alternate.
  - **Lee Sin Jungle:** Black Cleaver second, and a new rune page: Coup de Grace, with Magical Footwear and Cosmic Insight. Sundered Sky second is now an alternate.
  - **Ekko Mid:** Stormsurge first, then Dusk and Dawn. Dusk and Dawn first is now an alternate.
  - **Aurora Mid:** Stormsurge first. Luden's Echo first is now an alternate.
  - **Shaco Jungle:** new AP alternate built around his boxes: Blackfire Torch, Liandry's Torment and Arcane Comet, maxing W first.

## [0.21.0] — 2026-10-24

### Added
- **A new look.** The build page leads with the item set exactly as it imports, in buying order, beside a compact rune page, the skill order and a Situational list that says when to buy each item. Colours follow your champion's splash art; orange marks what changes for your lane opponent, blue what answers their team.
- **In-game view.** Once champ select ends, FRGE shows only the build you imported, so you never read a build that is not in your client. "Full guide" brings the rest back.
- **One game plan.** Lane, Mid game and Late game items, with answers to your lane opponent and to their whole team in one order. Ahead and Even / Behind change the order; boots come when your champion usually buys them.
- **Builds adjust to your lane opponent:** their damage type, healing, shields and health stacking (Maw of Malmortius instead of Death's Dance into Mordekaiser, for example).
- **Starting items players actually buy** against your lane opponent, in every lane, with the full 500 gold (Doran's Ring with two potions, Dark Seal with a Refillable Potion).
- Ability descriptions from Riot's own text for the current patch, numbers included, for all 173 champions.
- Viktor Bot and Gwen Mid; seven new one-trick alternates and a Stormraider's Pantheon line with play tips.
- Draft Coach now holds bans, lane counters and best picks; How to Play gains a "Vs each class" section.

### Changed
- Builds updated for patches 26.18 to 26.21, including 41 roles whose most common build had moved.
- Item set subheadings are a few words, so they no longer overrun in the shop.
- Every item appears once in the item set; the long boots and situational lists are trimmed.
- Choose your lane opponent in the Enemy team panel; Import stays available for any opponent.
- "Why this build" text is shorter and about playing, not research.
- One look (Forge) for now; the theme switcher is off.

### Fixed
- The item set sent another game mode's Stealth Ward (a green eye) and two other non-Rift items; every item is now the Summoner's Rift version.
- Items that cannot be bought on the Rift (Duskblade of Draktharr, Vigilant Wardstone) are gone from every build.
- 17 rune pages that took two runes from one row, which the client could not import.
- Mordekaiser's Dusk and Dawn alternate listed his main build; it is now a real Dusk and Dawn line.

## [0.17.0] — 2026-09-04

### Added
- **Draft Coach** — a new tab that reads the **whole enemy team** rather than one matchup at a time. Shows what they actually deal (physical/magic split, how many are auto-attack reliant) and turns that into a single build instruction, reads how they win fights, surfaces which of your abilities already answer them, and ranks stronger picks in your role. Fills itself from champ select over the League client — locked picks first, falling back to hover intent so it reacts while they're still deciding — and is fully usable by hand when the client isn't running.
- **Ability interactions** — 66 named spell-vs-kit interactions across 49 champions, each verified against the real ability text. These are the matchups where one ability turns a whole kit off: Pantheon's Aegis Assault blanking Sett's Haymaker, Malzahar's Void Shift eating a hook comp's engage, Morgana's Black Shield, Poppy's Steadfast Presence against every dash champion. Synergies use the same structure, including knock-ups that enable Yasuo and Yone's ultimate.
- **"Watch for" cues on every counter** — the cooldown to bait, the visual tell, and when your window opens. Bait Void Shift with a throwaway ability before committing; stop auto-attacking entirely while Rammus balls up; attack Pantheon from behind, because Aegis is directional and blocks damage but not crowd control.
- **Phase-aware matchups** — lanes that invert rather than settle now say so. Pantheon beats Jax early and loses to him late, and each note carries an **EARLY GAME** / **LATE GAME** badge.
- **Automatic patch review.** The patch workflow now reports which champions a patch actually affects, derived from Riot's own item data, and folds in Riot's official patch notes — so the PR carries their stated reasoning next to the exact numbers.

### Changed
- **Themes actually change the interface.** Buttons were byte-identical across all four themes and three of them used near-identical oranges. Each theme now owns a hue family — gold/orange (classic), indigo (depth), cyan and lime (hud), champion-reactive molten (forge) — and the accent now drives the whole interface rather than only the panels.
- **Forge palette follows the displayed skin.** The theme rolls a random skin splash, but the palette was fixed per champion, so Zombie Slayer Pantheon rendered with Ruined Pantheon's greens. Colours are now sampled from the splash actually on screen; new skins work with no update.
- **Counter engine understands damage type and defensive kits.** Malphite is now correctly a free lane into Pantheon, and Rammus into Warwick.
- Rune page opacity lowered and the core build path raised slightly, so champion art reads through the runes without hurting the build path.

### Fixed
- **Predator** was listed as a Domination keystone but Riot removed it, so it rendered a broken image in the rune picker.
- **Rune imports** now validate that every perk belongs to its declared tree. A cross-tree page previously passed locally and was refused by the client as an unexplained failure; the app now names the actual problem before sending.
- **"Blade of the Ruined King"** was written with a lowercase "the" in 144 places across 9 files while Data Dragon calls it "Blade of **The** Ruined King", so every one of those references silently failed to resolve.
- **Sett's counter picker** rated him favourable into nothing at all — he had no counter traits, so his score could never exceed zero against any champion.


## [0.16.1] — 2026-09-03

### Changed
- **Patch 26.17.** Data Dragon bundled at 16.17.1 (assets + LCU id tables synced); the in-app patch label derives from the bundled version, so it now reads 26.17 automatically.
- **Sett Top core build** is now **Stridebreaker › Black Cleaver › Overlord's Bloodmail › Sterak's Gage**, re-verified against live 26.17 data (A tier, ~50% WR over ~77k games). Boots moved to situational, bought after the first item. Runes confirmed unchanged (Conqueror).

### Added
- **Sett — Hail of Blades (Lethality) alternate build** on both Top and Jungle, with its own rune page. Documented honestly: it runs ~48% win rate on a ~800-game sample versus ~50-52% over ~77k for the standard build, so it is presented as an off-meta novelty rather than a co-equal choice.

## [0.16.0] — 2026-08-29

### Added
- **14 more OTP How-to-Play guides**, sourced by scouring onetricks.gg (community Guides tab first, top streamer as fallback): Darius (RaiderGO), Ahri (Locus), Ekko (V222), Evelynn (HOPE), Nasus (filip88sesak), Sylas (Petricite), Warwick (Krun), Garen (JimmyNeutron007), Miss Fortune (RedAstrals), Vayne (ATUMOWY), Yone (Saitamaro), Fiora (beronelol), Gwen (Blikna), Draven (EOWIDE). **50 of 173** champions now curated.

### Fixed
- Corrected Qiyana's guide author spelling to **Kaitania**.

## [0.15.4] — 2026-08-28

### Added
- **12 more OTP How-to-Play guides** (all credited to verified one-tricks): Kindred (CastFM & chiv), Lucian (LLTrigger), Naafiri (Raveydemon), Kalista (Mirrai), Qiyana (Kaitiana), Poppy (Relise), Viego (Mino), Tryndamere (Hurra), Ambessa (Voxtrik), Fizz (Esruc), Zaahen (SHIHAN0), Sett (Vitoo). **36 of 173** champions now curated.

## [0.15.3] — 2026-08-27

### Added
- OTP How-to-Play guides for **Singed (6pek)** and **Shen (xPetu)** — 24 champions now curated.

## [0.15.2] — 2026-08-27

### Changed
- **Ability descriptions are now deep and accurate, with real numbers** for all 173 champions — sourced from Meraki Analytics (which resolves Riot's tooltip formulas that Data Dragon only ships as placeholders). Pantheon's passive now reads "stacking up to 5 times," Q "slowed by 10% for up to 4 seconds," etc. The 3 newest champions fall back to a cleaned Data Dragon tooltip until Meraki adds them.
- **Tier list keeps the Heat Ladder backdrop** (OP red-hot → cooling down) as the chosen look.

### Added
- OTP How-to-Play guides for **Vel'Koz (Azzapp)** and **Graves / Bel'Veth / Wukong (Kirei)** — 22 champions now curated.

## [0.15.1] — 2026-08-27

### Added
- Champion skin art now shows **behind the How to Play and Counter Picker tabs and the Build Forge modal** (dimmed + scrimmed), matching the main build screen.

### Fixed
- **Ability level display** — Udyr shows "no ultimate (four stances)" and Elise / Nidalee / Jayce / Karma show "R is a transform, levelled from level 1" instead of a wrong "ult at 6/11/16".
- **Pantheon passive** detail made specific (Mortal Will stacks, empowered at 5, per-ability effects).
- Corrected the **Azzapp** guide to **Vel'Koz** (his 6.6M-mastery main); Rek'Sai reverts to a derived guide.

### Changed
- Began the **no-emoji pass** — the Jungle Coach tab and drawer now use the official jungle role icon instead of an emoji.

## [0.15.0] — 2026-08-27

### Added
- **📖 How to Play tab.** A deep, first-timer guide per champion — win condition, full ability breakdown (passive + Q/W/E/R with icons, cooldowns, costs), max order, combos, power spikes, core build & why, runes & why, situational items, what-to-look-out-for + hardest matchups, and synergies. Where a champion has a curated **OTP guide**, its tips are surfaced and the creator credited — **19 champions** seeded so far (Pantheon, Briar, Riven, Zed, Katarina, Lee Sin, Irelia, Kayn, Kassadin, Sion, Rek'Sai, Hecarim, Cho'Gath, Tahm Kench, Master Yi, Yasuo, Renekton, Shaco, Udyr); every other champion renders a full guide from the app's own data.
- **⚔️ Counter Picker tab.** The selected champion's full role matchup spread — who you can play against, hard counters, and even lanes — each with a trait score and what both sides shut down, with recommended bans flagged. Click any champion to switch to it.

### Changed
- **Reworked layout to match the Forge redesign.** A sticky **top nav bar** (FRGE.GG wordmark + Build Forge / How to Play / Counter Picker / Tier List / Jungle Coach + search + CLIENT-LIVE + settings) replaces the floating buttons; the Playing-as bar is now a proper **hero** (big champion name + role beside an enlarged portrait); the redundant centered header and the "Playing as" label are gone.
- **Build Forge lives in the top nav**, not a button inside the Core Build Path — and the **Share / Save / Import bar + Saved-builds library moved into the Forge modal**, so the Core path shows only the build itself.

## [0.14.1] — 2026-08-26

### Fixed
- **Build Forge boots are truly single-choice.** Once a pair is picked the slot shows **⇄ change** (which replaces it) instead of **+ add**, and the seed-from-build / imported-code paths can no longer inject more than one pair.

## [0.14.0] — 2026-08-26

### Added
- **Custom role in the Build Forge.** A Build role selector (Top / Jungle / Mid / Bot / Support) inside the Forge — the build you author is saved, shared (build code), and exported to the client under that role, free of the champion's listed roles.

### Changed
- **Build Forge is now a focused modal.** Opens from a compact "🔨 Build Forge" button into a centered, gold-framed card over a blurred backdrop (close via ×, Done, Esc, or backdrop) — a more exclusive home than the old inline collapsible.

## [0.13.1] — 2026-08-26

### Changed
- **Forge skin backdrop is now full-screen.** The champion splash is a fixed, full-viewport layer behind the whole app — visible throughout as you scroll, not just the hero band — and a touch more visible.
- **Randomized skin per champion.** Each champion now shows a random one of its skins (re-rolled when you switch champions), loaded from Data Dragon; offline it falls back to the bundled base splash.

## [0.13.0] — 2026-08-26

### Added
- **🌋 Forge theme (new default).** A molten-obsidian rework — warm forge glow, lava-crack panel headers, ember accents, self-hosted **Russo One + Chakra Petch** fonts. Switchable under **Settings → Display** (Classic / Refined Depth / Esports HUD still there).
- **Per-champion skin themes.** In the Forge theme every champion re-skins the app to **its own palette** and drops **its own splash art** behind the hero — dimmed and scrimmed so it never obscures the build. 10 champions (Ornn, Volibear, Pantheon, Aatrox, Lillia, Teemo, Yasuo, Jinx, Kai'Sa, Zed) use colours hand-sampled from a specific skin's art; the rest derive from each champion's tuned colours over their base splash.

### Changed
- **Build Forge now drives the Core Build Path.** A build you author in the Forge replaces the recommended core arrow and takes precedence over Ahead/Behind — the **Survive & Scale toggle disables** while a custom build is active so it can't override your work. The **boots slot is single-choice** (a new pair replaces the last).

### Fixed
- Build-note drift caught by a note-vs-corePath audit: **Pantheon Jungle** coach note (cited Eclipse → Sundered Sky), **Renekton Top** (Trinity/Sundered Sky text → Eclipse-first core), **Warwick Jungle** item order.

## [0.12.0] — 2026-08-26

### Added
- **🛡️ Counter Picker (champ-select).** When enemies lock in, the enemy panel now shows **how you fare vs your lane opponent** ("you handle / they punish") and two clickable recommendation rows — **best picks vs your laner** and **best [role] vs their whole comp** (aggregates all 5 enemies, e.g. surfaces Poppy vs a dash comp). Backed by a full 173-champ threat/counter trait model.
- **"When to build" on every item.** Hover any core or situational item for a concise, **verified** note (checked against live 16.17.1 item data); the ahead/behind cards show it inline. 134 items covered.

### Changed
- **"Survive & Scale" mode now reorders the core** — behind mode rushes a defensive item earlier; ahead mode keeps the damage-forward order. The floating toggle also hides behind the Jungle/Tier overlays.
- Renamed the carry-forward **"OP 26.16 ALT" builds → "OP 26.17 ALT"** (none used the nerfed Sundered Sky).

## [0.11.0] — 2026-08-26

### Added
- **🌲 Jungle Coach.** On the Jungle role, a tab on the far-right edge slides out a drawer with the champion's **optimal first-clear + gank plan** (48 junglers seeded) and **7 evergreen jungle fundamentals** (skip-camp rules, quadrant rule, base timers, objectives-vs-kills, counting numbers).
- **Patch 26.17.** Data Dragon bumped to 16.17.1; tier list updated to the 26.17 meta (Nasus OP top, Trundle/Rammus rising jungle, Jinx/Zeri OP bot, Sona/Thresh/Leona/Poppy support shifts, and more).
- **New builds** — Volibear (Statikk Waveclear, Full Tank), Wukong (Full HP "Exodia"), **Shen** (Full AP; **+ a new Jungle role**), Malphite (Full AP), Syndra (Mandate Burst), Poppy support → Aftershock, plus the Briar/Garen/Vex/Seraphine alts.

### Changed
- Extracted the canonical name→Data-Dragon map into `src/data/ddOverrides.js` (shared resolver, no behaviour change).

## [0.10.2] — 2026-08-17

### Added
- **Build Forge — Summoner's Rift items only.** The item picker now offers just the ~222 items actually purchasable on the Rift; Arena-only, champion-locked (Ornn masterworks), and non-Rift items no longer appear.
- **Build Forge — mandatory Boots slot.** Every planned build now has a required Boots slot with a boots-only picker, so you itemise properly in champ select.
- **"When to build" for every situational item.** Each situational item now answers *"in what situation do I need this?"* — 34 new item explanations (125/125 covered), shown under a **When to build** label on the item card.
- **Udyr Top build options.** Udyr Top now carries three toggles: AP stance-dancer, **AP DPS** (Nashor's → Lich Bane), and **AD Bruiser** (Trinity → Spear of Shojin).

### Fixed
- **Support item sets.** Applied/exported builds for supports now start the **World Atlas** support quest and suggest the finished support items (Bloodsong / Solstice Sleigh / Celestial Opposition / Dream Maker / Zaz'Zak's) instead of a Doran's Blade + Long Sword. Fixes every support at once.

## [0.10.1] — 2026-08-17

### Fixed
- **Auto-update "app is still running" error.** Installing an update from the in-app Update button closed FRGE's window but left the process alive in the system tray, so the installer refused to replace a "running" app. The update-install flow now tears down the tray and forces the process to exit before handing off to the installer. *(Note: the update **into** this build still hits the old behaviour once — quit FRGE from the tray, then run the installer. Every update after this one installs cleanly.)*

## [0.10.0] — 2026-08-17

### Added
- **Tier List elo brackets.** An OP.GG-style selector — **Overall / High Elo / Low Elo** — plus a region chip (**EUW**). *Overall* is the current Skill-Capped 26.16 list; *High Elo* pushes mechanically-demanding champs up (Azir, Lee Sin, Thresh…), *Low Elo* rewards the stat-checkers (Garen, Katarina…). Reads live `tiers.json`, so bracket data can update without an app release.
- **5 more "OP 26.16 ALT" builds** — spicy source-verified alternates read from patch videos: **Briar** (Top Eclipse short-trade; Jungle Hail-of-Blades lethality one-shot), **Garen** (Ghostblade lethality fork), **Vex** (Stormsurge burst), **Seraphine Bot** (Archangel's scaling APC).

### Changed
- Champion win-rate badges + tier placements refreshed against the live 26.16 tier list.

## [0.9.1] — 2026-08-17

### Added
- **Build Forge.** Assemble your own item set (start / core / situational) beside the rune page, then apply the *forged* set to the League client — not just the recommended one.
- **Custom build names.** 💾 Save now lets you name a build; it's stored under a fixed `FRGED <Champ>-` prefix.
- **Full-page Tier List.** A 🏆 button opens a dedicated tier-list page — premium tier "bands", staggered reveal, per-role filtering, a new **OP** tier above S, **win-rate badges** on every champion, and click-a-champ-to-open-their-build. Tiers refresh live from a hosted `tiers.json`, independent of app releases.
- **10 "OP 26.16 ALT" builds** — spicy source-verified alternates that toggle alongside the meta build: Illaoi, Yorick, Volibear, Viego, Talon, Bel'Veth, Galio, Azir, Yunara, Jinx.

### Changed
- **Tier List data rebuilt to patch 26.16** from the current live tier list (Garen OP top, Renekton/Nasus S top, Wukong/Zac/Lillia/Talon S jungle, Vex/Fizz OP mid, Xayah/Viktor/Seraphine OP bot, Poppy/Camille dropped support, and more).
- **Ahri** → Blackfire Torch → Lich Bane core (ability-haste / spellblade build). **Xayah** → Guinsoo's Rageblade first item over Essence Reaver.
- Regenerated the LCU item table (174 → 176 items) so new items (Bastionbreaker, Dusk and Dawn) resolve for client export.

## [0.9.0] — 2026-08-13

### Added
- **Build share codes.** A 🔗 Share build button copies a compact `FRGE1-…`
  code for the current champ, role and rune page — paste it into Discord/chat
  and a friend's app loads the exact build. A paste field imports codes back.
- **Saved Builds.** 💾 Save stores the current build to a local library; each
  saved entry loads, copies its share code, or deletes. First tier of the
  Build Studio.
- **Ability icons + hover on the skill order.** The grid/strip pills now show
  each champion's real Q/W/E/R icons, and hovering any pill shows the in-game
  ability name + description (pulled fresh from Data Dragon).

### Changed
- **Skill-order sweep finished — all 173 champions source-validated.** After the
  67 multi-role champs, the ~106 single-role champs were swept too (~30 more
  base-order fixes across every lane; Udyr/Pantheon handled earlier).
- **26.16 build re-sweep** (data has now settled): Aatrox → Eclipse-first,
  Renekton dropped Sundered Sky for Black Cleaver, Mordekaiser off Dusk-and-Dawn
  onto Rylai's/Riftmaker. Most Sundered-Sky bruisers (Xin Zhao/Vi/Jarvan/Wukong/
  Poppy) kept it — the nerf shifted less than intended.

### Fixed
- **Cursor tooltip offset** — rune/ability tooltips now sit on the cursor
  instead of down-and-left of it (a transformed ancestor was breaking
  `position:fixed`; the tooltip is now portalled to `<body>`).
- **Jungle starting items** — was pet + Refillable Potion (600g, unaffordable at
  the 500g start); now pet + Health Potion = exactly 500g.

## [0.8.1] — 2026-08-12

> Ships as 0.8.1 because the 0.8.0 tag got stuck in GitHub's immutable-release
> state on a failed first publish; 0.8.1 is the same content plus the first
> single-role skill fixes (Viktor/Anivia/Kassadin/Vex/Aurelion Sol/Darius/Gnar).

### Added
- **Patch 26.16.** Updated to Data Dragon **16.16.1** — the retuned AD-fighter
  items (Sundered Sky nerf, Eclipse/Sunfire/Tiamat/Sterak's buffs), jungle-
  companion buffs, and champion changes (Azir/Gwen/Kennen up, Bel'Veth down,
  Camille/Nasus/Poppy power-curve reworks) — and regenerated the in-client
  rune/item id tables. Existing build data carries forward as 26.15-verified;
  a 26.16 meta re-sweep follows once the new-patch data settles on the build
  sites (they were still serving 26.15 on release day).

### Changed
- **Per-role skill-order sweep — all 67 multi-role champions.** Validated every
  multi-role champion's ability max order against live build sites and split it
  per-role wherever the roles diverge (~26 champs were wrong). Base-order fixes:
  **Zac, Jax, Volibear, Briar, Fizz, Cassiopeia, Warwick, Sett, Renekton,
  Camille, Poppy, Veigar, Fiddlesticks, TahmKench, Sejuani, Sylas, Zyra, Morgana,
  Galio** and more were maxing the wrong ability. Per-role splits added for
  **Pantheon** (Top Q›E›W vs Mid/Jungle/Support Q›W›E), **Sion** (Mid),
  **Nasus/Malphite/Fizz/Zyra** (Jungle), **Varus/Zac** (Top),
  **Annie/Maokai/Galio** (Support), **Brand/Morgana** (Mid).
- **Udyr now renders the skill-order grid** for all three builds — the AP pages
  max R first, the AD jungle maxes Q with R dipped at 6/11/16 for the awaken CC.
- **Pantheon per-role skill orders fixed** — a Support-only sequence had leaked
  onto all four roles; each role now shows its own validated order.

## [0.7.8] — 2026-08-11

### Added
- **Skill-order grid & strip views.** The build panel now shows the full
  18-level skill sequence beneath the max-order header, in two switchable
  layouts: a u.gg-style **grid** (abilities × 18 level columns) or a
  Pantheon-style **strip** (one row of level pills, ultimate highlighted). A
  `grid / strip` toggle sits in the skill-order header and your choice is saved.
  Sequences are derived from the max-priority order, with exact per-champ pins
  where reality differs (Pantheon ships pinned to its real W-first order).
- **AP Udyr (Jungle).** A new "AP Bruiser" build toggle on Udyr's jungle page —
  Conqueror, Malignance › Boots of Swiftness › Liandry's › Riftmaker, R-max —
  alongside the existing AD bruiser build.

### Changed
- **Build/rune verification sweep — batches 5 & 6: the roster is now 100%
  verified.** Every one of the 173 champions × each role has been checked
  against live build sites (patch 26.15) across six batches. Batch 5 (52 champs)
  fixed **Aurelion Sol** (Blackfire Torch-first). Batch 6 (the final 52) fixed
  **Gragas Jungle** (Stormsurge-first) and **Hwei Mid** (Arcane Comet).
  Everything else matched current meta.
- **Udyr skill order now includes his R** (Wingborne Storm) and adapts to the
  build instead of hiding it — AD Jungle maxes Q with R last (`Q › E › W › R`),
  the AP pages max R (`R › E › W › Q`).

## [0.7.7] — 2026-08-09

### Changed
- **Build/rune verification sweep — batch 3 + 4** (39 more champions checked
  against live build sites). Batch 3 (jungle-heavy) was **all correct**. Batch 4
  fixes: **Fiora** (Press the Attack over Conqueror), **Renekton** (Eclipse-first
  core), **Irelia** (Triple Tonic), **Gwen** (Sorcerer's Shoes), **Nautilus**
  (Knight's Vow), **Nami** (Echoes of Helia). ~40 champion-roles now verified
  against sources across four batches; the rest are on the roadmap.

## [0.7.6] — 2026-08-09

### Changed
- **Build/rune verification sweep — batch 2** (13 more champions, checked against
  live build sites): corrected **Thresh** & **Leona** (Bone Plating/Unflinching +
  Inspiration secondary), **Ahri** (Taste of Blood), and **Darius** (Conqueror +
  Sorcery, Youmuu's-first tempo core — was on Grasp). Verified already-correct and
  left untouched: **Jinx, Caitlyn, Kai'Sa, Ezreal, Lux, Morgana, Katarina, Master
  Yi, Garen**.

## [0.7.5] — 2026-08-09

### Changed
- **Build/rune verification sweep — batch 1** (verified against live build sites,
  patch 26.15): corrected **Zed** (Electrocute page + Eclipse core, was First
  Strike), **Yasuo Mid** (Resolve secondary + Absorb Life), **Yone** (Absorb Life
  + Blade-of-the-Ruined-King-first core), **Wukong Top** (Resolve secondary +
  Death's Dance core), **Pantheon Jungle** (Conqueror + Inspiration — the real
  meta page; core Guardian Angel), and **Mel** (Zhonya's in core). Verified
  already-correct and left untouched: Volibear, Viego, Akali, Fiddlesticks,
  Naafiri, Zoe, Locke.
- **Skill order now covers all 173 champions** — Mel added (Q › E › W).

## [0.7.4] — 2026-08-09

### Fixed
- **Auto-import now uses the role you're actually assigned**, not the champion's
  first role. Being assigned jungle on Pantheon/Wukong used to import the Top
  build; it now resolves the build role from the client's assigned position.
- **Pantheon Jungle runes** corrected — the gimmick Inspiration secondary
  (Hextech Flashtraption) is replaced with the standard aggressive Domination
  page (Sudden Impact + Relentless Hunter).

### Changed
- **Skill order now covers 172 of 173 champions**, verified against build sites.
  The special-kit champs are handled too — Udyr shows a "stance priority (no
  ultimate)" order instead of a wrong "R at 6/11/16". (Only the newest champion,
  Mel, is still pending reliable data.)

## [0.7.3] — 2026-08-09

### Fixed
- **Enemy damage-type classification is now per-champion, not per-class.** Morgana
  (and other AP catchers like Zyra) were being counted as AD and as tanks; AP
  skirmishers (Gwen, Lillia), the AP juggernaut Mordekaiser, and AD tanks (Sion,
  Poppy) were also mis-typed. All 173 champions are now hand-classified, so the
  AD/AP split and counter recommendations are accurate.

### Changed
- **More champions now show a skill order** (89 of 173, including Viego). Coverage
  is being expanded champion by champion; the ones not yet covered stay hidden
  rather than show a guess.

## [0.7.2] — 2026-08-09

### Fixed
- **Auto-update download now works** (it was failing with "Update check failed").
  The installer/portable filenames contained spaces, which GitHub and
  electron-updater normalise differently (dots vs hyphens) — so the download URL
  pointed at a file that didn't exist and 404'd. Artifacts are now named without
  spaces (`FRGE.GG-Setup-x.y.z.exe`) so both agree. Auto-update works for anyone
  who reaches v0.7.2.
- **Picking a champion in FRGE now hovers it in the League client** during champ
  select. Previously only the one-shot pre-hover (at champ-select open) pushed to
  the client; changing your pick in FRGE afterwards did nothing.

## [0.7.1] — 2026-08-09

### Added
- **The build stays on screen after the game starts.** The matchup readout and the
  enemy-team panel (damage split, threats, counter-items) no longer disappear when
  champ select ends — they stay pinned as an in-game build reference (status shows
  "In game — build reference") until League closes.
- **Champion icons** in the live "You: _champ_ vs _enemy_" matchup readout.
- **Skill order** on the build — a row in the Core Build Path shows the ultimate
  (leveled at 6 / 11 / 16) then the basic abilities in max-priority order as
  Q / W / E badges with rank numbers. Curated for ~40 champions so far and growing;
  it's hidden for champions not yet covered.

## [0.7.0] — 2026-08-07

### Added
- **In-app auto-update** (desktop) — FRGE checks GitHub for new releases on launch
  (and every few hours). When one's available, an **Update** button appears top-
  right: click to download (with progress), then it turns into **Restart & update**
  to install. Nothing downloads or installs without you clicking. There's also an
  **Updates** section in Settings → General showing your version and a manual
  Check button. Built on `electron-updater` against the public releases.
  _Note: auto-update works from this version forward — v0.7.0 is the first build
  that ships the updater, so earlier installs need a one-time manual update._

## [0.6.0] — 2026-08-07

### Added
- **Favourite champion** — hit the ☆ next to your champion in the "Playing as"
  bar to make it your favourite, and FRGE opens straight to it every launch with
  the build ready.

### Fixed
- **Launch on startup now actually sticks.** The login item was written with a
  `--hidden` argument but read back without it, so Windows always reported it as
  off and the toggle never held (and the tray checkmark stayed empty). Both the
  read and the write now use the same command line.

## [0.5.0] — 2026-08-06

### Added
- **Tray companion mode** (desktop) — FRGE.GG now lives in the Windows system
  tray (hidden-icons area). Closing the window minimises it there instead of
  quitting; the tray menu has Open, Launch-on-startup, and Quit.
- **Auto-reveal when League launches** — while it sits in the tray, FRGE watches
  for the League client and, the moment it starts, brings itself forward **on a
  second monitor if you have one**, otherwise **docked beside League** on a single
  screen.
- **Launch on startup** setting — start FRGE with Windows, minimised to the tray,
  so it's ready to pop up when you load into League. Toggles the OS login item;
  also available from the tray menu.
- **Tabbed Settings** — the Settings popout is now organised into **Display**
  (themes), **General** (launch-on-startup + champ-select auto-sync / pre-hover),
  **Integrations** (live League-client status; Discord planned), and **Account**.

## [0.4.0] — 2026-08-06

### Added
- **Versus-team view** (desktop, live champ select) — once enemies lock in, a new
  panel lists all five in a column: portrait, role, class and damage type, with
  your lane opponent highlighted. A header sums up the team's **damage split**
  (AD / AP / hybrid / tank) and flags **threats** (heavy CC, dive, enemy
  shielding, healing, poke), and a **Consider** row recommends up to four
  counter-items tailored to your champion — anti-heal, the right boots + resist
  for the dominant damage type, shield-shred, and anti-dive.
- **Synergies** draft tile — alongside Recommended Ban and Recommended
  Replacement, a third tile suggests three teammates whose kit complements yours
  (the bot-lane duo partner, a jungler's gank buddies, a laner's dive jungler).
  Picked by role + class, and overridable per champion like the other draft tiles.
  Display-only (not clickable) — it's team-planning info, not a champion swap.
- **Click a Recommended Ban to pre-select it in the client's ban phase** (desktop)
  — the ban suggestions are now ranked **worst matchup first** with a numbered
  priority badge (#1 = the must-ban), so it's obvious which pick hurts you most.
  Clicking one hovers it in your ban slot when it's your turn.
- **Theme switcher** in a new Settings popout (⚙, top-right): **Classic** (the
  default look), **Refined Depth** (layered shadows, glow, a living empty-state),
  and **Esports HUD** (notched panels, orange accents, mono stat labels). The
  choice persists across sessions, and the picker already supports VIP-locked
  themes for the future account tier.
- **Account entry point** in Settings — a Sign in / Sign up section (currently a
  "coming soon" preview: link your Riot account, sync builds, opt into update
  emails). Deliberately not a working credential form until the backend exists.
- **Jungle pets** (smite companions) now show in every Jungle build — the
  recommended pet sits beside the summoner spells, and it's included in the
  "Import to League" item set (a jungle pet start + alt pets in place of the
  laning starters). **All 61 junglers are individually curated** to their meta
  pet — Scorchclaw for aggressive early duelists, Mosstomper for durable/scaling
  frontline, Gustwalker for mobility/kite/roam — with the why shown on hover.

### Internal
- **Auto patch updater** — a scheduled GitHub Action (`patch-update.yml`, every
  3 days) detects a new Data Dragon patch and opens a PR that refreshes the
  bundled assets and regenerated id tables, with the build verified in CI. Keeps
  FRGE.GG current with League's ~2-week patch cadence with a human review gate.

### Changed
- **Updated to Data Dragon patch 16.15.1** — champion/item/rune assets and the
  LCU export id tables refreshed to the live patch. The id generator stays pinned
  to the bundled asset version, so the export always matches what's on disk.

### Fixed
- **Patch label in the header no longer goes stale** — it's now derived from the
  bundled Data Dragon version (exported as `DDRAGON_VERSION`) instead of a
  hardcoded string, so it tracks every patch update automatically. Now reads
  "Patch 26.15".
- **Champion predictor** no longer breaks when several enemies could play your
  lane: it prefers the enemy whose *primary* role is yours, only considers picks
  it can resolve (so the "vs …" readout can't silently blank), and shows a
  "waiting for enemy picks" state instead of nothing.
- The LCU-id generator now pins to the project's ddragon version instead of
  always-latest, so regenerating can't drift export ids off the runtime data.

## [0.3.1] — 2026-07-23

### Changed
- **Removed the ad placeholders from the public build.** Ad zones are now hidden
  behind a single `ADS_ENABLED` switch in `src/App.jsx` (off). The layout, VIP
  gating and placeholders remain implemented — flip the flag once a real ad
  network is wired up. The "Preview VIP" toggle is hidden while ads are off.
- Supersedes 0.3.0, whose build still displayed the placeholders.

## [0.3.0] — 2026-07-23

### Added
- **Side-by-side build workspace** — the item build and the full rune page now
  sit next to each other and are always visible. The rune page is editable and
  imports to the League client **exactly as shown** (what you see is what you get).
- **Summoner spells** for every champion and role, shown above the build path.
- **Toggleable alternate builds** on more champions: Pantheon Top (Lethality
  Carry — PTA/Sorcery; and PTA Bruiser), AP Kai'Sa (Bot), Crit Master Yi
  (Jungle), Full-tank Cho'Gath (Top), and Lethality Varus (Bot) — alongside the
  existing Pantheon Mid / Wukong / Shyvana / Mordekaiser lines.
- **Motion & interaction polish** — class tiles and item cards lift on hover,
  pills give press feedback, and the build panel fades up when you switch
  matchup or build. Tuned to 150–220ms ease-out, animating only transform and
  opacity so nothing touches the layout path.
- **Keyboard access & motion preferences** — the class tiles are now real
  operable controls (Tab to focus, Enter/Space to select, `aria-pressed` state)
  with a visible focus ring, and every animation is disabled automatically for
  users with "reduce motion" enabled.
- **Labelled starting kits** per champion instead of one generic list: a standard
  start matched to the champion (Doran's Ring / Blade / Shield), plus situational
  swaps — *vs poke / ranged harass* (Doran's Shield), *vs heavy damage*
  (Doran's Helm), *greedy / snowball* (Dark Seal, AP builds), and *attack speed
  / on-hit* (Doran's Bow, marksmen).
- **Reserved ad zones** — a top banner, two side rails and a collapsible bottom
  bar. The side rails only appear when there's genuinely empty space beside the
  content, so they never cover the build. All four disappear for VIP users.

### Fixed
- **First-back items now make sense for the champion.** The filler was hardcoded
  to a Long Sword for everyone, so AP champions (e.g. Mordekaiser's Dusk & Dawn
  build) were told to buy an AD component. It's now damage-type aware —
  Amplifying Tome + Dark Seal for AP, Long Sword for AD, Ruby Crystal for tanks —
  alongside the real first-item component.

### Changed
- **New colour theme** — Charcoal / Gunmetal / Molten Orange / Gold / White, for
  a cleaner look that matches the FRGE.GG brand.
- **Tighter, wider layout** — the app fits on one screen at full size, the class
  pills span the full width, and only the situational-item descriptions scroll.
- Alternate builds now live inside each champion's own data file, so a champ's
  whole build picture is in one place (easier to maintain each patch).

### Fixed
- Full-screen scaling: the app fills the whole window with an on-theme dark
  background instead of being boxed in by white gutters.
- Half-screen / narrow windows: the items and rune page stack into one full-width
  column instead of the rune page getting cut off.
- Rune tooltips no longer stick on screen after you move off a rune.
- Pantheon build data: removed a redundant Black Cleaver + Serylda's Grudge
  double armor-pen, and corrected an illegal same-row rune pairing.
- First-back item recommendations resolve to the correct early component again.

### Security
- Hardened the desktop (Electron) app ahead of the planned login / ad-viewer /
  hosting work: a strict navigation allowlist (covering both navigation and
  server redirects), http/https-only external links, a path-traversal fix in the
  local asset server, and integer validation on every League-client request path.
  Reviewed with CodeRabbit.

## [0.2.0] — 2026-07-22
- Rebranded to **FRGE.GG**. Live champ-select assistant (auto-detect your hovered
  champion, auto-match the lane opponent, pre-hover + auto-import). One-click
  build import to the League client. Self-hosted Spartan MB font. Situational
  item counter-categories (Anti-Heal / Heavy Shields / Armor Stacking). First
  batch of alternate builds. First public Windows installer + portable release.
