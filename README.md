# FRGE.GG

**Builds forged for your matchup.** FRGE.GG is a free Windows app for League of Legends. It follows your champ select, changes the build for your lane opponent, and puts the runes and items in your client with one click.

**[Download the latest version](https://github.com/Smiggul/pantheon-guide/releases/latest)** · [Website](https://smiggul.github.io/pantheon-guide/) · [What's new](CHANGELOG.md) · [Privacy](https://smiggul.github.io/pantheon-guide/privacy.html)

## What it does

- **Builds for every champion and role:** items in buying order, runes, skill order, summoner spells and situational buys.
- **Matchup changes:** it finds your lane opponent in champ select, then swaps and adds items for them and for their team.
- **Import:** one click adds the item set and replaces the rune page that's selected in your client.
- **Draft coach:** who to ban, who to play if you're banned, and who fits beside you.
- **Build Forge:** make your own item set, save it and share it with a code.
- **How to play and Jungle coach:** tips for your champion and a first clear.

## Install

You need Windows 10 or 11, 64-bit.

1. Open the [latest release](https://github.com/Smiggul/pantheon-guide/releases/latest).
2. Download `FRGE.GG-Setup-….exe`, or `FRGE.GG-Portable-….exe` to run it without installing.
3. Open the file. The installer isn't signed yet, so Windows SmartScreen may warn you: choose **More info**, then **Run anyway**.

The installed app tells you when there's a new version. To remove it, go to Windows Settings, then Apps. Its saved data goes too.

## What it does in your client

FRGE.GG uses the League client's local API on your own PC. It reads champ select, hovers your champion, replaces the selected rune page and adds an item set.

During a ranked or normal game it reads the data the game shares with programs on your PC, and takes a small picture of the game window when you die. After the game it opens a breakdown, saved in your Documents. Nothing is shown during the game, nothing is uploaded, and **Settings > After a game** turns it off.

**Pre-hover** and **Auto-sync** are on each time the app starts, and you can turn either off. FRGE.GG never locks in a pick or a ban, accepts a match, controls a live game, or asks for your Riot login.

There are no accounts, ads or tracking. The [privacy page](https://smiggul.github.io/pantheon-guide/privacy.html) lists what the app saves and which servers it contacts.

## Questions and problems

[Open an issue](https://github.com/Smiggul/pantheon-guide/issues), or use the Feedback button in the app. Issues are public, so leave out anything private.

## For developers

You need [Node.js](https://nodejs.org) 24.

```bash
npm install
npm run dev          # the app in a browser, at http://localhost:5173
npm run app:dev      # the desktop app on that dev server (second terminal)
npm run build        # production build into dist/
npm run app          # the desktop app on that build
npm run dist:win     # installer and portable version into release/
npm run build:site   # the website into dist-site/
```

If `ELECTRON_RUN_AS_NODE` is set in your terminal, clear it before you start the desktop app.

**Checks**

```bash
npm test
npm run check:items     # every item is sold on Summoner's Rift
npm run check:runes     # every rune page is legal
npm run check:exports   # every import matches Riot's data
```

**Layout**

| Path | What's there |
|---|---|
| `src/App.jsx` | Most of the interface |
| `src/data/champs/` | One file per champion: items, runes and draft data |
| `src/data/lcuExport.js` | The item set and rune page that go to the client |
| `electron/` | The desktop app and its link to the League client |
| `public/ddragon/` | Riot's Data Dragon images and data |
| `helpers/` | Generators, checks and tests |
| `site/` | The website |

A [workflow](.github/workflows/patch-update.yml) looks for a new League patch twice a day and opens a pull request with Riot's updated data.

## License

© 2026 Smiggul. All rights reserved. You may download and run the released app for personal, non-commercial use. The source is public for transparency only and may not be copied, changed or reused without written permission. See [LICENSE](LICENSE).

FRGE.GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
