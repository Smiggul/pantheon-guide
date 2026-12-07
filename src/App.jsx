import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { CHAMPS } from "./data/champs/index.js";
import { ITEM_RATIONALE } from "./data/itemRationale.js";
import { DD_OVERRIDES, toDD, toDDKey } from "./data/ddOverrides.js";
import { buildExport } from "./data/lcuExport.js";
import { CHAMP_KEYS, DDRAGON_VERSION, ITEM_IDS } from "./data/lcuData.js";
import { classOf } from "./data/champClasses.js";
import { skillOrderOf, skillSequenceOf, NO_ULT } from "./data/skillOrders.js";
import { encodeBuild, decodeBuild } from "./data/buildCodec.js";
import TierList from "./TierList.jsx";
import JunglePanel from "./JunglePanel.jsx";
import CountersTab from "./CountersTab.jsx";
import DraftCoach from "./DraftCoach.jsx";
import HowToPlay from "./HowToPlay.jsx";
import InGameView from "./InGameView.jsx";
import FeedbackBubble from "./FeedbackBubble.jsx";
import CommandMenu, { Kbd } from "./CommandMenu.jsx";
import { commandEntries } from "./data/commandSearch.js";
import { spellsFor } from "./data/summonerSpells.js";
import { analyzeEnemyTeam } from "./data/enemyTeam.js";
import { laneOpponent } from "./data/laneOpponent.js";
import { shownVersion } from "./data/appVersion.js";
import { gamePlan } from "./data/gamePlan.js";
import { corePathFor, withAlt } from "./data/corePath.js";
import { laneCountersOf } from "./data/laneCounters.js";
import { poolPick, poolLead } from "./data/poolPick.js";
import { bestCountersVsComp, THREAT_LABEL } from "./data/counterPicker.js";
import { synergiesFor } from "./data/synergies.js";
import { skinThemeOf } from "./data/skinThemes.js";
import { randomSkinNum } from "./data/champSkins.js";
import { samplePaletteFromUrl } from "./data/samplePalette.js";
import { inGame as T } from "./theme.js";
import { Seg, ItemSetCard, SituationalCard, SkillsCard, RunesCard, Finding, EnemyChip, MoreBuilds, VerdictChip } from "./ForgeCards.jsx";
import { champColours, layoutOf, LANE, card as cardStyle, h2 as h2Style, head as headStyle, textBtn } from "./forgeStyle.js";
import { loadMatchupData, dynamicRunesFor, matchupFor, runeResetKey } from "./data/matchupData.js";
import { loadMatchupRates, ratesFor, rateVs, banList } from "./data/matchupRates.js";
import { laneTeamBuild, liveEnemies as liveEnemyDds } from "./data/laneTeamBuild.js";
import { buildOptions, LANE_TEAM_KEY } from "./data/buildOptions.js";
import { matchupImportKey, followsOpponentInGame } from "./data/champSelectImport.js";
import { bracketForTiers, clientUp, readRank } from "./data/rankBracket.js";

// ── Live champ-select lookup maps (LCU numeric championId ↔ app champ) ────────
const KEY_TO_DD = {};            // riot numeric key -> DDragon id
for (const [dd, key] of Object.entries(CHAMP_KEYS)) KEY_TO_DD[key] = dd;
const DD_TO_CHAMP = {};          // DDragon id -> CHAMPS entry
for (const c of CHAMPS) DD_TO_CHAMP[c.dd] = c;
const POS_ROLE = { top: "Top", jungle: "Jungle", middle: "Mid", bottom: "Bot", utility: "Support" };
// League client game phases after which no game is running: the in-game view
// closes on these. GameStart, InProgress and Reconnect keep it (and
// FailedToLaunch / TerminatedInError, from which the player can reconnect).
const GAME_OVER_PHASES = new Set(["WaitingForStats", "PreEndOfGame", "EndOfGame", "Lobby", "Matchmaking", "ReadyCheck", "None"]);
const champByKey = (key) => DD_TO_CHAMP[KEY_TO_DD[key]] || null;
// Which of a champ's roles matches the client's assigned position (top/jungle/…).
// Falls back to `fallback`, then the champ's first role — so an off-role / blind
// pick still resolves to something sensible.
function roleForPosition(champObj, assignedPosition, fallback) {
  if (!champObj) return fallback || null;
  const role = POS_ROLE[assignedPosition];
  const has = role && (champObj.roles ? !!champObj.roles[role] : (champObj.lanes || []).includes(role));
  if (has) return role;
  return fallback || (champObj.roles ? Object.keys(champObj.roles)[0] : champObj.lanes?.[0]) || null;
}

// Last champion locked in per role: { Top: "pantheon", Jungle: "wukong" } (champ ids).
const ROLE_CHAMP_KEY = "frge-role-champ";
const ROLE_ORDER = ["Top", "Jungle", "Mid", "Bot", "Support"];
function loadRoleChamps() {
  try {
    const v = JSON.parse(localStorage.getItem(ROLE_CHAMP_KEY) || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    // Drop anything that isn't a known role mapped to a champion still in the roster.
    return Object.fromEntries(Object.entries(v).filter(([role, id]) =>
      ROLE_ORDER.includes(role) && CHAMPS.some((c) => c.id === id)));
  } catch { return {}; }
}
function saveRoleChamps(next) {
  try { localStorage.setItem(ROLE_CHAMP_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

// ── Themes ──────────────────────────────────────────────────────────────────
// The visual treatment is applied via data-frge-theme on <html>; the CSS in
// index.css does the rest. `vip: true` will gate a theme behind the account
// system later — the Settings picker already renders those as locked.
const THEMES = [
  { id: "forge",   name: "Forge",          desc: "Molten obsidian — Ornn's forge. Russo One + Chakra Petch.", vip: false },
  { id: "classic", name: "Classic",       desc: "The signature charcoal & gold look.", vip: false },
  { id: "depth",   name: "Refined Depth",  desc: "Layered shadows, glow, a living empty-state.", vip: false },
  { id: "hud",     name: "Esports HUD",    desc: "Notched panels, orange accents, HUD feel.", vip: false },
];
const THEME_IDS = new Set(THEMES.map((t) => t.id));
// Settings popout tabs (kept intentionally simple — see the roadmap for the
// deeper vision). Order matches the top tab bar. The Display tab (the theme
// picker) is hidden while Forge is the only active look (the 2026-10-22
// redesign); proper theme switching comes back later, so THEMES and loadTheme
// stay for that.
const SETTINGS_TABS = [
  { id: "general",      label: "General" },
  { id: "integrations", label: "Integrations" },
  { id: "account",      label: "Account" },
];
// eslint-disable-next-line no-unused-vars
const loadTheme = () => {
  try { const t = localStorage.getItem("frge-theme"); if (t && THEME_IDS.has(t)) return t; } catch { /* ignore */ }
  return "forge";
};

// Master switch for the ad zones. Off until a real ad network is wired up —
// the layout, VIP gating and placeholders below are all built and just need
// this flipped to true. (See the monetisation roadmap in CLAUDE.md.)
const ADS_ENABLED = false;

// ── Ad zones ────────────────────────────────────────────────────────────────
// Reserved, non-intrusive placeholders (top banner, two side rails, collapsible
// bottom bar). They render nothing when the user is VIP. Sizes are fixed so
// toggling ads never shifts the layout, and the side rails only appear when
// there is genuinely empty gutter beside the content — they never overlap it.
const adSlot = (label, w, h, extra = {}) => (
  <div style={{
    width: w, height: h, flexShrink: 0,
    display: "flex", alignItems: "center", justifyContent: "center",
    background: "rgba(255,255,255,.02)",
    border: "1px dashed rgba(212,175,55,.22)",
    borderRadius: "8px", color: "rgba(200,204,209,.32)",
    fontSize: "10px", letterSpacing: "2px", textTransform: "uppercase",
    ...extra,
  }}>{label}</div>
);

// Which locked enemy is most likely your lane opponent → returns its DDragon id.
const lanesOf = (champId) => {
  const c = champByKey(champId);
  return c ? (c.lanes || (c.roles ? Object.keys(c.roles) : [])) : [];
};
// Best guess at the enemy laning against `myRole`. Only ever considers locked
// enemies whose champion actually resolves in the roster, so the returned id is
// always displayable (an unresolved id used to blank the whole readout).
function opponentDd(theirTeam, myPos, myRole) {
  const enemies = (theirTeam || []).filter(
    (p) => p.championId > 0 && KEY_TO_DD[p.championId]
  );
  if (!enemies.length) return null;

  // 1. Exact enemy assigned position, when the client provides it (some queues).
  if (myPos) {
    const m = enemies.find((p) => p.assignedPosition && p.assignedPosition === myPos);
    if (m) return KEY_TO_DD[m.championId];
  }

  // 2. Give every locked enemy a role at once, from real role shares
  //    (laneOpponent.js), so a Top-main who is clearly their jungler is not
  //    taken for the Top laner just because he is listed first.
  const assigned = laneOpponent(enemies.map((p) => KEY_TO_DD[p.championId]), myRole,
    (dd) => lanesOf(CHAMP_KEYS[dd]));
  if (assigned) return assigned;

  // 3. Nobody fits my role yet (champ select, few locked): infer from roster
  //    lanes. When several enemies *could* play my role, prefer the one whose
  //    PRIMARY lane is my role (their real main), then any who can play it.
  if (myRole) {
    const canRole = enemies.filter((p) => lanesOf(p.championId).includes(myRole));
    if (canRole.length) {
      const primary = canRole.find((p) => lanesOf(p.championId)[0] === myRole);
      return KEY_TO_DD[(primary || canRole[0]).championId];
    }
  }

  // 4. Fallback: first resolvable locked enemy — a guess beats a blank readout.
  return KEY_TO_DD[enemies[0].championId];
}

// ─────────────────────────────────────────────────────────────────────────────
//  IMAGE HELPERS  (local paths — put PNGs in public/images/)
// ─────────────────────────────────────────────────────────────────────────────
const IMG      = "./images";
// DD_OVERRIDES + toDD/toDDKey now live in ./data/ddOverrides.js (imported above).

// ── Data Dragon base (populated by setup_ddragon.py) ─────────────────────────
const DD = "/ddragon";
// Bundled per-champion skin splashes for the Forge theme (public/skins/*.jpg,
// base skin — the offline fallback). Online, a random skin is pulled from the
// Data Dragon splash CDN for variety.
const DD_SKINS = "/skins";
const SPLASH_CDN = "https://ddragon.leagueoflegends.com/cdn/img/champion/splash";
// Game patch label, derived from the bundled Data Dragon version so it can never
// go stale (the auto-patch pipeline keeps DDRAGON_VERSION fresh). Riot's client
// patch major runs 10 ahead of Data Dragon's (ddragon 16.15.x ⇒ game 26.15).
const GAME_PATCH = (() => {
  const [maj, min] = String(DDRAGON_VERSION).split(".");
  return maj && min ? `${Number(maj) + 10}.${min}` : DDRAGON_VERSION;
})();

// Champion image path — toDDKey (from ddOverrides.js) resolves the DDragon id.
const champImg = (name) => `${DD}/img/champion/${toDDKey(name)}.png`;

// Items — resolved at runtime from item.json (numeric ID)
// itemMap is populated in useEffect below — keys lowercased so champion data
// doesn't break on DD casing quirks ("Blade of The Ruined King")
const itemImg = (name, itemMap) => {
  const id = itemMap?.[name?.toLowerCase()];
  return id ? `${DD}/img/item/${id}.png` : null;
};

// Runes — resolved at runtime from runesReforged.json (icon path)
// runeMap is populated in useEffect below — { "Conqueror": "perk-images/Styles/..." }
const runeImg = (name, runeMap) => {
  const path = runeMap?.[name];
  // all rune/perk images in DD are .png — use the icon path exactly as given
  return path ? `${DD}/img/${path}` : null;
};

// Summoner spells — resolved at runtime from summonerSpells.json (icon path)
// spellMap is { "Flash": "spell/SummonerFlash.png", ... }
const spellImg = (name, spellMap) => {
  const path = spellMap?.[name];
  return path ? `${DD}/img/${path}` : null;
};

// Stat shards — map display names to exact DD filenames
const SHARD_ICONS = {
  "Attack Speed":     "StatMods/StatModsAttackSpeedIcon.png",
  "Adaptive Force":   "StatMods/StatModsAdaptiveForceIcon.png",
  "Ability Haste":    "StatMods/StatModsCDRScalingIcon.png",
  "Move Speed":       "StatMods/StatModsMovementSpeedIcon.png",
  "Health":           "StatMods/StatModsHealthPlusIcon.png",
  "Health (scaling)": "StatMods/StatModsHealthScalingIcon.png",
  "Tenacity":         "StatMods/StatModsTenacityIcon.png",

};
const shardImg = (name) =>
  `${DD}/img/perk-images/${SHARD_ICONS[name] || "StatMods/StatModsAdaptiveForceIcon.png"}`;

// Role icons — not in DD, keep your own files
const ROLE_ICON_NAMES = {
  Top:     "position-top",
  Jungle:  "position-jungle",
  Mid:     "position-middle",
  Bot:     "position-bottom",
  Support: "position-utility",
};
const roleIcon = (role) =>
  `/images/roles/${ROLE_ICON_NAMES[role] || role.toLowerCase()}.svg`;


// ─────────────────────────────────────────────────────────────────────────────
//  ITEM ACCENT COLOURS  (fallback dot colour when image is missing)
// ─────────────────────────────────────────────────────────────────────────────
const IC = {
  "Eclipse":"#ffd700","Black Cleaver":"#e74c3c","Sundered Sky":"#ffe066",
  "Trinity Force":"#ff8c00","Spear of Shojin":"#ff9800",
  "Serylda's Grudge":"#f39c12","Lord Dominik's Regards":"#e67e22",
  "Sterak's Gage":"#1abc9c","Death's Dance":"#e91e63",
  "Plated Steelcaps":"#95a5a6","Mercury's Treads":"#3498db",
  "Maw of Malmortius":"#9b59b6","Banshee's Veil":"#673ab7",
  "Mortal Reminder":"#ff5722","Randuin's Omen":"#2ecc71",
  "Frozen Heart":"#00bcd4","Serpent's Fang":"#4caf50",
  "Youmuu's Ghostblade":"#607d8b","Nashor's Tooth":"#9cba00",
  "Liandry's Torment":"#ff6b35","Malignance":"#a855f7",
  "Shadowflame":"#ff4444","Rabadon's Deathcap":"#ff69b4",
  "Void Staff":"#9400d3","Morellonomicon":"#b22222",
  "Zhonya's Hourglass":"#daa520","Rylai's Crystal Scepter":"#4fc3f7",
  "Wit's End":"#40e0d0","Sorcerer's Shoes":"#7986cb",
  "Boots of Swiftness":"#80cbc4",
};

// ─────────────────────────────────────────────────────────────────────────────
//  ENEMY CLASSES
// ─────────────────────────────────────────────────────────────────────────────
const CLASSES = {
  JUGGERNAUT:  { label:"Juggernaut",  color:"#c0392b", glow:"#e74c3c", desc:"High HP, high damage, low mobility. Walks you down.", champions:["Darius","Garen","Sett","Mordekaiser","Nasus","Urgot","Illaoi","Dr. Mundo","Trundle","Sion","Yorick","Olaf","Warwick","Volibear","Aatrox"] },
  DIVER:       { label:"Diver",        color:"#d35400", glow:"#e67e22", desc:"Mobile fighters who mirror your aggression. Extended fights kill you.", champions:["Irelia","Camille","Renekton","Vi","Lee Sin","Hecarim","Jarvan IV","Briar","Rek'Sai","Diana","Wukong","Xin Zhao","Sylas","Elise","Nocturne","Riven", "Pantheon"] },
  ASSASSIN:    { label:"Assassin",    color:"#7d3c98", glow:"#9b59b6", desc:"One-shot from fog of war. Their burst window is your kill window.", champions:["Zed","Akali","Talon","Katarina","Kha'Zix","Fizz","Evelynn","Kassadin","LeBlanc","Ekko","Qiyana","Rengar","Naafiri","Shaco","Pyke"] },
  SKIRMISHER:  { label:"Skirmisher",  color:"#1a6b3c", glow:"#27ae60", desc:"Win extended fights. Survive your burst and they out-duel you.", champions:["Fiora","Jax","Yasuo","Yone","Tryndamere","Gwen","Master Yi","Kayn","Kled","Viego","Nilah","Lillia"] },
  BURST_MAGE:  { label:"Burst Mage",  color:"#1a5276", glow:"#2980b9", desc:"Single large combo from range. Often CC before you can react.", champions:["Syndra","Veigar","Orianna","Lissandra","Vex","Annie","Zoe","Aurora","Neeko","Ahri","Karma","Lux"] },
  BATTLEMAGE:  { label:"Battlemage",  color:"#0e6655", glow:"#1abc9c", desc:"Sustained AP DPS at medium range, often with significant healing.", champions:["Vladimir","Ryze","Cassiopeia","Swain","Viktor","Karthus","Brand","Malzahar","Azir","Rumble","Taliyah","Aurelion Sol"] },
  ARTILLERY:   { label:"Artillery",   color:"#4a235a", glow:"#8e44ad", desc:"Long-range poke outside your engage range. Whittle you down first.", champions:["Xerath","Vel'Koz","Ziggs","Heimerdinger","Hwei","Mel","Jayce","Lux"] },
  MARKSMAN:    { label:"Marksman",    color:"#7b6d00", glow:"#f1c40f", desc:"Fragile but deal massive sustained DPS if left uncontested.", champions:["Jinx","Caitlyn","Jhin","Kai'Sa","Draven","Aphelios","Ashe","Kalista","Xayah","Lucian","Vayne","Zeri","Tristana","Samira","Miss Fortune","Ezreal","Sivir","Smolder"] },
  ENCHANTER:   { label:"Enchanter",   color:"#145a32", glow:"#2ecc71", desc:"Shields and heals negate your burst. Can knock you away mid-engage.", champions:["Janna","Lulu","Soraka","Yuumi","Nami","Sona","Milio","Karma","Taric","Renata Glasc","Seraphine"] },
  CATCHER:     { label:"Catcher",     color:"#2471a3", glow:"#3498db", desc:"CC chains remove your mobility. Hooks kill your dive pattern.", champions:["Thresh","Blitzcrank","Morgana","Nautilus","Skarner","Zac","Bard","Ivern","Zyra","Maokai","Varus","Lissandra"] },
  VANGUARD:    { label:"Vanguard",    color:"#2e4053", glow:"#5d6d7e", desc:"Engage tanks. Hard CC into team collapse.", champions:["Malphite","Leona","Nautilus","Maokai","Sejuani","Jarvan IV","Gragas","Amumu","Alistar","Ornn","Zac","Rammus","Volibear","Nunu & Willump"] },
  WARDEN:      { label:"Warden",      color:"#4d3319", glow:"#a04000", desc:"Block your damage for their carry. Shield generators and peel machines.", champions:["Braum","Shen","Tahm Kench","Poppy","Galio","K'Sante"] },
  SPECIALIST:  { label:"Specialist",  color:"#5f5f5f", glow:"#95a5a6", desc:"Wildly varied kits. Each plays by their own rules — read the matchup.", champions:["Teemo","Singed","Gangplank","Shyvana","Graves","Kayle","Kennen","Nidalee","Quinn","Twisted Fate","Udyr","Fiddlesticks","Gnar","Zilean"] },
};


// ─────────────────────────────────────────────────────────────────────────────
//  RUNE TREES  — full layout for every path (patch 26.9)
// ─────────────────────────────────────────────────────────────────────────────
// Per-theme accent trio. Keeps the brand roles intact (orange = primary/energy,
// gold = secondary/label) while giving each theme its own hue family, so the
// themes are not four shades of the same orange.
const THEME_ACCENTS = {
  classic: { orange: "#F97316", gold: "#D4AF37", goldDim: "#a1852a", border: "rgba(212,175,55,.20)" },
  depth:   { orange: "#8B7BF5", gold: "#B9AEFF", goldDim: "#6E5FD0", border: "rgba(139,123,245,.22)" },
  hud:     { orange: "#22D3EE", gold: "#A3E635", goldDim: "#7FAE28", border: "rgba(34,211,238,.28)" },
  forge:   { orange: "#FF6B35", gold: "#D4AF37", goldDim: "#a1852a", border: "rgba(255,107,53,.22)" },
};

const RUNE_TREES = {
  Precision: {
    color: "#D4AF37", label: "Precision", abbr: "P",
    keystones: ["Conqueror","Lethal Tempo","Press the Attack","Fleet Footwork"],
    rows: [
      ["Absorb Life","Triumph","Presence of Mind"],          // Overheal → Absorb Life
      ["Legend: Alacrity","Legend: Haste","Legend: Bloodline"], // Tenacity → Bloodline
      ["Coup de Grace","Cut Down","Last Stand"],
    ],
  },
  Domination: {
    color: "#c0392b", label: "Domination", abbr: "D",
    // Predator was removed from the game — it has no entry in runesReforged.json,
    // so listing it here rendered a broken image in the rune picker.
    keystones: ["Electrocute","Dark Harvest","Hail of Blades"],
    rows: [
      ["Cheap Shot","Taste of Blood","Sudden Impact"],
      ["Sixth Sense","Grisly Mementos","Deep Ward"],         // all 3 renamed
      ["Treasure Hunter","Relentless Hunter","Ultimate Hunter"],
    ],
  },
  Sorcery: {
    color: "#9b59b6", label: "Sorcery", abbr: "S",
    keystones: ["Summon Aery","Arcane Comet","Deathfire Touch","Stormraider's Surge"],
    rows: [
      ["Manaflow Band","Nimbus Cloak","Axiom Arcanist"],
      ["Transcendence","Celerity","Absolute Focus"],
      ["Scorch","Waterwalking","Gathering Storm"],
    ],
  },
  Resolve: {
    color: "#27ae60", label: "Resolve", abbr: "R",
    keystones: ["Grasp of the Undying","Aftershock","Guardian"],
    rows: [
      ["Demolish","Font of Life","Shield Bash"],
      ["Conditioning","Second Wind","Bone Plating"],
      ["Overgrowth","Revitalize","Unflinching"],
    ],
  },
  Inspiration: {
    color: "#3498db", label: "Inspiration", abbr: "I",
    keystones: ["Glacial Augment","First Strike","Unsealed Spellbook"],
    rows: [
      ["Hextech Flashtraption","Magical Footwear","Cash Back"],
      ["Triple Tonic","Time Warp Tonic","Biscuit Delivery"],
      ["Cosmic Insight","Approach Velocity","Jack Of All Trades"],
    ],
  },
};

    // ─────────────────────────────────────────────────────────────────────────────
    //  STAT SHARDS
    // ─────────────────────────────────────────────────────────────────────────────
   const STAT_SHARDS = [
  { label:"Offense", options:["Attack Speed","Adaptive Force","Ability Haste"]  },
  { label:"Flex",    options:["Adaptive Force","Move Speed","Health"]           },
  { label:"Defense", options:["Health (scaling)","Tenacity","Health"]           },
];

const RUNE_DESCRIPTIONS = {
  // Keystones
  "Conqueror":           "Gain stacks of Adaptive Force on hitting champions. At 6 stacks, gain bonus Omnivamp (9% melee / 5% ranged).",
  "Press the Attack":    "3 consecutive hits on a champion deal bonus damage and make them take 8% increased damage for 6s.",
  "Lethal Tempo":        "Gain bonus attack speed, stacking up to 6 times. At max stacks, exceed the attack speed cap.",
  "Fleet Footwork":      "Energised attacks heal you and grant a burst of movement speed.",
  "Electrocute":         "Hitting a champion with 3 separate attacks or abilities deals bonus adaptive damage.",
  "Dark Harvest":        "Dealing damage to a champion below 50% HP harvests their soul, increasing Dark Harvest's damage permanently.",
  "Predator":            "Upgrade your boots to grant a powerful dash towards enemies, dealing damage on impact.",
  "Hail of Blades":      "Gain massively increased attack speed on the first 3 attacks against champions.",
  "Summon Aery":         "Your attacks and abilities send Aery to damage enemies or shield allies.",
  "Arcane Comet":        "Damaging a champion calls down Arcane Comet at their location.",
  "Deathfire Touch":     "Abilities deal a burn of 4-12 + 8% bonus AD + 3% AP per second, doubling after 3s.",
  "Stormraider's Surge": "Dealing 25% of a champion's max HP within 3s grants move speed and slow resistance.",
  "Grasp of the Undying":"Every 4s in combat, your next attack on a champion deals bonus damage, heals you, and grows your HP permanently.",
  "Aftershock":          "Immobilising a champion grants you bonus resistances and then detonates for AoE damage.",
  "Guardian":            "Protect nearby allied champions with a damage-absorbing shield when they take damage.",
  "Glacial Augment":     "Slowing enemies with CC creates icy zones that slow and reduce their damage.",
  "First Strike":        "Entering combat before enemies grants bonus gold and damage on first strike.",
  "Unsealed Spellbook":  "Swap Summoner Spells while out of combat. Each unique swap improves your Summoner Spells permanently.",
  // Precision row 1
  "Absorb Life":         "Killing units restores a small amount of HP. Heal amount increases with level.",
  "Triumph":             "Takedowns restore 8% missing HP and grant an additional 20 gold.",
  "Presence of Mind":    "Damaging an enemy champion restores mana/energy. Takedowns fully restore it.",
  // Precision row 2
  "Legend: Alacrity":    "Gain bonus attack speed (up to 18%) as you earn Legend stacks from kills and objectives.",
  "Legend: Haste":       "Gain bonus ability haste (up to 20) as you earn Legend stacks.",
  "Legend: Bloodline":   "Gain bonus omnivamp (up to 8%) as you earn Legend stacks.",
  // Precision row 3
  "Coup de Grace":       "Deal 8% more damage to champions below 40% HP.",
  "Cut Down":            "Deal 5–15% more damage to champions with more max HP than you.",
  "Last Stand":          "Deal 5–11% more damage to champions while you are below 60% HP.",
  // Domination row 1
  "Cheap Shot":          "Damaging champions with impaired movement deals 10–45 bonus true damage (level-scaling). 4s CD.",
  "Taste of Blood":      "Heal when you damage an enemy champion. 20s CD.",
  "Sudden Impact":       "Gain magic penetration and lethality after using a dash, leap, blink, or leaving stealth.",
  // Domination row 2
  "Sixth Sense":         "Gain vision of nearby wards periodically. Earn stacks for warding and vision assists.",
  "Grisly Mementos":     "Collect eyeballs from kills and assists. Each eyeball grants Adaptive Force permanently.",
  "Deep Ward":           "Gain ward-placing charges. Place wards to earn stacks that reduce future ward CDs.",
  // Domination row 3
  "Treasure Hunter":     "Earn bonus gold on the next takedown after purchasing a Bounty Hunter stack (unique champs).",
  "Relentless Hunter":   "Earn unique kills for increasing out-of-combat movement speed (up to +45).",
  "Ultimate Hunter":     "Earn stacks for unique kills, reducing your Ultimate CD by up to 20%.",
  // Sorcery row 1
  "Manaflow Band":       "Hitting a champion with an ability permanently increases your max mana by 25 (up to 250).",
  "Nimbus Cloak":        "Using a Summoner Spell grants a brief burst of move speed based on the spell's CD.",
  "Axiom Arcanist":      "Gain bonus Ability Power. Your Ultimate deals bonus damage on the first target.",
  // Sorcery row 2
  "Transcendence":       "Gain 5 Ability Haste at level 5 and 8. On champion takedown, reduce non-Ultimate CDs by 20%.",
  "Celerity":            "Gain 1% move speed. All move speed bonuses are 7% more effective on you.",
  "Absolute Focus":      "While above 70% HP, gain bonus Adaptive Force.",
  // Sorcery row 3
  "Scorch":              "Your first ability hit on a champion every 10s burns them for 20–39 bonus magic damage.",
  "Waterwalking":        "Gain movement speed and Adaptive Force while in the river.",
  "Gathering Storm":     "Every 10 minutes, gain increasing amounts of Adaptive Force.",
  // Resolve row 1
  "Demolish":            "Charge up a powerful hit against towers while near them. Deals bonus HP-scaling damage.",
  "Font of Life":        "Impairing an enemy champion marks them. Allies who attack marked targets heal.",
  "Shield Bash":         "While shielded, gain bonus Armor and MR. Attacks deal bonus damage equal to a portion of your shield.",
  // Resolve row 2
  "Conditioning":        "After 12 minutes, gain +8 Armor and MR. These are increased by 4% for each other Armor/MR source.",
  "Second Wind":         "After taking damage from a champion, regenerate 6 HP + 4% of your missing HP over 10s.",
  "Bone Plating":        "After taking damage from a champion, the next 3 hits deal 30–60 less damage. 45s CD.",
  // Resolve row 3
  "Overgrowth":          "Gain permanent HP for every 8 nearby enemy units that die. At 120 stacks, gain 3.5% max HP.",
  "Revitalize":          "Outgoing heals and shields are 5% stronger. If the target is below 40% HP, increase to 10%.",
  "Unflinching":         "Gain 10–25 bonus Tenacity and Slow Resistance based on missing HP.",
  // Inspiration row 1
  "Hextech Flashtraption":"While Flash is on cooldown, replace it with Hexflash (20s CD). Hexflash can be used while in CC.",
  "Magical Footwear":    "Receive free Slightly Magical Boots at 12 minutes (−30s per takedown). Cannot buy boots before.",
  "Cash Back":           "Receive a portion of gold back when you purchase a Legendary item.",
  // Inspiration row 2
  "Triple Tonic":        "Potions provide additional benefits. Your first potion restores more HP.",
  "Time Warp Tonic":     "Potions and elixirs take effect instantly for part of their value.",
  "Biscuit Delivery":    "Receive a Total Biscuit of Everlasting Will at 2, 4 and 6 minutes. Grants max mana permanently on use.",
  // Inspiration row 3
  "Cosmic Insight":      "Gain +15 Summoner Spell Haste and +10 Item Haste.",
  "Approach Velocity":   "Gain bonus movement speed toward immobilised enemy champions or allies below 30% HP.",
  "Jack Of All Trades":  "Gain stacks of Adaptive Force for each different stat from items. At 10 stacks, gain bonus Haste.",
  // Stat shards
  "Attack Speed":        "+10% Attack Speed.",
  "Adaptive Force":      "+9 Adaptive Force (5.4 AD or 9 AP).",
  "Ability Haste":       "+8 Ability Haste.",
  "Move Speed":          "+8 Movement Speed (flat).",
  "Health":              "+65 Health (flat).",
  "Health (scaling)":    "+10–180 HP (based on level).",
  "Tenacity":            "+10% Tenacity and Slow Resistance.",
};

    // Helper — merges a champ override with the default page
    const mergeRunePage = (defaults, override = {}) => ({
      ...defaults,
      ...override,
      // these arrays need explicit override if specified, otherwise keep default
      primaryRunes:   override.primaryRunes   || defaults.primaryRunes,
      secondaryRunes: override.secondaryRunes || defaults.secondaryRunes,
      shards:         override.shards         || defaults.shards,
    });
 

// Ensure lanes always reflects reality for role-based champions.
// This means you only need to update `roles` — lanes stays in sync automatically.
CHAMPS.forEach(c => {
  if (c.roles) {
    c.lanes = Object.keys(c.roles);
  }
});


// ─────────────────────────────────────────────────────────────────────────────
//  LANE CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const LANES = [
  { key:"Top",     label:"Top",     emoji:"🏰" },
  { key:"Jungle",  label:"Jungle",  emoji:"🌲" },
  { key:"Mid",     label:"Mid",     emoji:"🔮" },
  { key:"Bot",     label:"Bot",     emoji:"🏹" },
  { key:"Support", label:"Support", emoji:"💚" },
];


// ─────────────────────────────────────────────────────────────────────────────
//  APP
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  // Favourite champion — the app boots straight to it so your main is ready.
  const loadFav = () => { try { return localStorage.getItem("frge-fav") || null; } catch { return null; } };
  const [favId, setFavId] = useState(loadFav);
  const [champ,        setChamp]        = useState(
    () => CHAMPS.find((c) => c.id === loadFav()) || CHAMPS[0]);
  const toggleFav = (c) => {
    setFavId((prev) => {
      const next = prev === c.id ? null : c.id;
      try { next ? localStorage.setItem("frge-fav", next) : localStorage.removeItem("frge-fav"); }
      catch { /* ignore */ }
      return next;
    });
  };
  // The champion last locked in for each assigned role (the owner, 2026-11-30):
  // champ select opens on it, so a Jungle game hovers last game's jungler instead
  // of whatever the app happened to be showing. Saved only on a real lock-in,
  // never from browsing, so looking something up can't overwrite it.
  const [roleChamps, setRoleChamps] = useState(loadRoleChamps);
  // Stable, so the mount-once champ-select listener can list it as a dependency.
  const rememberRoleChamp = useCallback((role, id) => setRoleChamps((prev) =>
    prev[role] === id ? prev : saveRoleChamps({ ...prev, [role]: id })), []);
  const forgetRoleChamp = (role) => setRoleChamps((prev) => {
    if (!(role in prev)) return prev;
    const next = { ...prev };
    delete next[role];
    return saveRoleChamps(next);
  });
  const [activeRole,   setActiveRole]   = useState(null);
  // The enemy class follows the lane opponent (the 13 class tiles left the build
  // page in the 2026-10-22 redesign; browsing a class lives in How to Play).
  // classPick only carries the class of a decoded build code.
  const [classPick,    setClassPick]    = useState(null);
  const [mode,         setMode]         = useState("behind");
  const [imgErr,       setImgErr]       = useState({});
  const [altBuildIdx,  setAltBuildIdx]  = useState(-1); // -1 = primary build; 0+ = ALT_BUILDS index
  // Display name of the lane opponent, for per-enemy rune pages. Set from the
  // champ-select opponent, or the header's "vs" picker outside champ select,
  // further down (see foeDisplayNow); declared here because the rune
  // recommendation below is computed before that state exists.
  const [matchupFoe,   setMatchupFoe]   = useState(null);
  const foeChamp = matchupFoe ? CHAMPS.find((c) => c.display === matchupFoe) || null : null;
  // Matchup data (this PC's matchups folder, the selected champion's file; null = today's
  // static pages) and the player's rank bracket from the League client (high without it).
  const [matchupData, setMatchupData] = useState(null);
  // The enemy team's locked picks (DDragon ids) for the game plan in the export
  // (a ref, read by the auto-import) and the FRGE-Optimal build (state, read in
  // render); both refreshed on every champ-select update below.
  const enemiesRef = useRef([]);
  const [csEnemyDds, setCsEnemyDds] = useState([]);
  // Declared up here because the FRGE-Optimal build below reads them.
  const [csState, setCsState]   = useState(null);   // last session summary from main
  const [csFrozen, setCsFrozen] = useState(null);   // last locked matchup, kept on screen in-game
  const [rankBracket, setRankBracket] = useState("high");
  useEffect(() => { let live = true; loadMatchupData(champ.dd).then((d) => { if (live) setMatchupData(d); }); return () => { live = false; }; }, [champ.dd]);
  // Lane win rates (public/data/matchup-rates.json): the Counters tab, the rate beside
  // the opponent and the bans. null = the hand-picked bans and no Counters tab.
  const [matchupRates, setMatchupRates] = useState(null);
  useEffect(() => { let live = true; loadMatchupRates().then((d) => { if (live) setMatchupRates(d); }); return () => { live = false; }; }, []);
  const [pageTab, setPageTab] = useState("build");   // "build" | "counters", on the champion page
  const openClass = (foeChamp && classOf(foeChamp.dd)) || classPick;
  // The header's "vs" picker (outside champ select only; in champ select the
  // Enemy team panel is the one place the opponent is chosen). DDragon id.
  const [vsPick, setVsPick] = useState(null);
  const [vsOpen, setVsOpen] = useState(false);
  const [vsQuery, setVsQuery] = useState("");
  const [runeEditorOpen, setRuneEditorOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);       // section links, docked
  // Track window width: the build page lays out wide (>= 1200), docked beside
  // League (641-1199) or as one column.
  const [winW, setWinW] = useState(typeof window !== "undefined" ? window.innerWidth : 1440);
  useEffect(() => {
    const onResize = () => setWinW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const L = layoutOf(winW);
  const wideL = L === "wide";
  const gutter = wideL ? 32 : 16;

  // ── Ads / VIP ───────────────────────────────────────────────────────────
  // isVip will come from the account system later (see CLAUDE.md roadmap);
  // for now it's a local preview toggle. Every ad zone is gated on it.
  const [isVip, setIsVip] = useState(false);
  const [adBottomOpen, setAdBottomOpen] = useState(true);

  // ── Theme + Settings ────────────────────────────────────────────────────
  // Forge is the only active look for now (the owner, 2026-10-22). The theme
  // code stays (THEMES, loadTheme, the CSS per theme) for when switching
  // returns; a saved choice in localStorage is left untouched for that day.
  const frgeTheme = "forge";
  // Forge skin backdrop: pick a random splash-bearing skin per champion, re-rolled
  // whenever the selected champion changes.
  const [skinRoll, setSkinRoll] = useState(() => randomSkinNum(champ.dd));
  useEffect(() => { setSkinRoll(randomSkinNum(champ.dd)); }, [champ.dd]);
  const [view, setView] = useState("build");                 // "build" | "tiers"
  const [jungleOpen, setJungleOpen] = useState(false);        // right-side Jungle Coach drawer
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [acctInfo, setAcctInfo] = useState(false); // account "coming soon" note
  const [startupOn, setStartupOn] = useState(false); // launch-on-startup (desktop)
  useEffect(() => {
    document.documentElement.setAttribute("data-frge-theme", frgeTheme);
  }, [frgeTheme]);
  // Reflect the actual OS login-item state (desktop only).
  useEffect(() => {
    if (typeof window === "undefined" || !window.frge?.getStartup) return;
    window.frge.getStartup().then((v) => setStartupOn(!!v)).catch(() => {});
  }, []);
  const [settingsTab, setSettingsTab] = useState("general");
  // ── Auto-update status (desktop) ──
  const [update, setUpdate] = useState(null); // { state, version, percent, message }
  const [appVersion, setAppVersion] = useState(null);
  useEffect(() => {
    if (typeof window === "undefined" || !window.frge?.onUpdate) return;
    window.frge.getVersion?.().then((v) => v && setAppVersion(shownVersion(v))).catch(() => {});
    window.frge.getUpdateState?.().then((s) => { if (s) setUpdate(s); }).catch(() => {});
    return window.frge.onUpdate((d) => setUpdate(d));
  }, []);
  const onUpdateAction = () => {
    if (!window.frge) return;
    if (update?.state === "available") window.frge.downloadUpdate();
    else if (update?.state === "downloaded") window.frge.installUpdate();
    else window.frge.checkUpdate();
  };
  const updateStatusText =
    update?.state === "checking"    ? "Checking for updates…"
    : update?.state === "available"  ? `Update available — v${shownVersion(update.version) || "?"}`
    : update?.state === "downloading" ? `Downloading… ${update.percent ?? 0}%`
    : update?.state === "downloaded" ? "Downloaded — restart to apply"
    : update?.state === "error"      ? "Update check failed"
    : "Up to date";
  // (The champ-select readout's portraits are drawn in the champ-select strip.)
  const toggleStartup = async () => {
    if (!window.frge?.setStartup) return;
    const next = !startupOn;
    setStartupOn(next); // optimistic
    try { setStartupOn(!!(await window.frge.setStartup(next))); }
    catch { setStartupOn(!next); }
  };
  // Reusable on/off row for the Settings tabs.
  const settingToggle = ({ label, desc, on, onClick }) => (
    <button onClick={onClick} aria-pressed={on} className="frge-pill"
      style={{ width:"100%", textAlign:"left", cursor:"pointer", borderRadius:"9px",
        padding:"9px 11px", display:"flex", alignItems:"center", gap:"10px", marginBottom:"8px",
        border:`1px solid ${on ? S.gold : "rgba(255,255,255,.1)"}`,
        background: on ? "rgba(212,175,55,.14)" : "rgba(255,255,255,.03)" }}>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:"12.5px", fontWeight:"bold", color: on ? S.gold : "#e7e2d4" }}>{label}</div>
        <div style={{ fontSize:"10.5px", color:"#8a9096", marginTop:"2px", lineHeight:1.4 }}>{desc}</div>
      </div>
      <span style={{ flexShrink:0, width:"34px", height:"19px", borderRadius:"10px",
        background: on ? S.gold : "rgba(255,255,255,.16)", position:"relative", transition:"background .15s" }}>
        <span style={{ position:"absolute", top:"2px", left: on ? "17px" : "2px",
          width:"15px", height:"15px", borderRadius:"50%", background:"#1a1a1d", transition:"left .15s" }} />
      </span>
    </button>
  );
  // Ctrl+K (Cmd+K on a Mac) opens the command menu from anywhere, even while typing.
  const [cmdOpen, setCmdOpen] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Close the settings popout on Escape.
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setSettingsOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen]);
  const showAds = ADS_ENABLED && !isVip;
  // Only show the side rails when the empty gutter beside the centred content
  // is genuinely wide enough — otherwise they'd cover the app.
  const contentW = Math.min(winW * 0.96, 1900);
  const adGutter = (winW - contentW) / 2;
  const showSideAds = showAds && adGutter >= 176;
  // Lane selector state: null = show lane buttons, string = show champs for that lane
  const [showPicker,      setShowPicker]      = useState(false);
  const [champSearch,     setChampSearch]     = useState("");
  const [champRoleFilter, setChampRoleFilter] = useState("All");
  // Resolve which role/lane is currently active for this champion
  const currentRole = (activeRole && champ.roles?.[activeRole])
    ? activeRole
    : champ.lanes?.[0];

    const [itemMap, setItemMap] = useState({});   // displayName → numeric id string
    const [itemNames, setItemNames] = useState({}); // numeric id string → display name (in-game view)
    const [itemList, setItemList] = useState([]); // [{name,id}] for the Build Forge picker
    const [runeMap, setRuneMap] = useState({});   // runeName    → icon path string
    const [spellMap, setSpellMap] = useState({}); // spellName   → icon path string
    const [abilityMap, setAbilityMap] = useState({}); // ddKey → {passive, spells:[Q,W,E,R]}
    // ONE tooltip for the whole app. It MUST live at App level: RunePage is
    // defined inside App and rendered as JSX, so every App re-render gives it a
    // new component identity and React remounts its whole subtree. The
    // champ-select poll fires every 1.5s, so a tooltip whose state lived inside
    // RunePage was wiped about a second after it appeared — the "hovers for a
    // split second then disappears" bug. App state survives that remount.
    const [tip, setTip] = useState(null);   // { title, body, x, y }
    const showTip = (title, body, e) => setTip({ title, body, x: e.clientX, y: e.clientY });
    const trackTip = (e) => { const { clientX: x, clientY: y } = e; setTip(t => t ? { ...t, x, y } : null); };
    const hideTip = () => setTip(null);

useEffect(() => {
  // Full item.json → name→ID map. This must stay complete so ANY corePath item
  // (incl. support items) resolves to an icon. item.image is "3071.png" — strip
  // the extension; keep the first (lowest-id = base) item when Ornn Masterwork
  // upgrades share a name.
  fetch("/ddragon/data/item.json")
    .then(r => r.json())
    .then(json => {
      const map = {};
      const names = {};
      Object.values(json.data).forEach(item => {
        const key = item.name.toLowerCase();
        const id = item.image.replace(".png", "");
        if (!(key in map)) map[key] = id;
        names[id] = item.name;
      });
      // The lowest id per name is not always the Rift item ("Stealth Ward" 2056
      // is another mode's green-eye ward; the Rift trinket is 3340). For every
      // name the export knows, show exactly the item the client is sent.
      for (const [name, id] of Object.entries(ITEM_IDS)) map[name] = String(id);
      setItemMap(map);
      setItemNames(names);
      // Build Forge picker: only offer items actually purchasable on Summoner's
      // Rift (sr-items.json allowlist, generated by helpers/gen-sr-items.mjs) so
      // Arena-only / champion-locked / non-Rift items never show. Fall back to
      // the full item set if the allowlist isn't present.
      fetch("/ddragon/data/sr-items.json")
        .then(r => (r.ok ? r.json() : Promise.reject()))
        .then(sr => setItemList(sr.items))
        .catch(() => setItemList(
          Object.entries(map)
            .map(([key, id]) => ({ name: Object.values(json.data).find(i => i.name.toLowerCase() === key)?.name || key, id }))
            .sort((a, b) => a.name.localeCompare(b.name))
        ));
    })
    .catch(e => console.warn("item.json failed to load", e));

  // Load rune name → icon path map
  fetch("/ddragon/data/runesReforged.json")
    .then(r => r.json())
    .then(json => {
      // runesReforged.json is already a flat { name: iconPath } object
      // from our setup script — just use it directly
      setRuneMap(json);
    })
    .catch(e => console.warn("runesReforged.json failed to load", e));

  // Load summoner-spell name → icon path map (flat { name: iconPath })
  fetch("/ddragon/data/summonerSpells.json")
    .then(r => r.json())
    .then(setSpellMap)
    .catch(e => console.warn("summonerSpells.json failed to load", e));

  // Champion ability data (Q/W/E/R + passive names, descriptions, icons)
  fetch("/ddragon/data/abilities.json")
    .then(r => r.json())
    .then(setAbilityMap)
    .catch(e => console.warn("abilities.json failed to load", e));
}, []);

  // If the champion has a roles object (Pantheon), read from that.
  // Otherwise (Teemo, Renekton) fall back to the champion object itself.
  const activeChampRole = champ.roles
    ? (champ.roles[currentRole] || champ.roles[champ.lanes[0]])
    : champ;

  // This champion and role into every common lane opponent, at the player's rank.
  const laneRates = ratesFor(matchupRates, champ.dd, currentRole, rankBracket);
  const banNames = banList(laneRates, (dd) => CHAMPS.find((c) => c.dd === dd)?.display, activeChampRole?.bans || champ.bans);

  // ── Alternate / off-meta build overlay ──────────────────────────────────────
  const altList = champ.altBuilds?.[currentRole] || [];
  useEffect(() => { setAltBuildIdx(-1); }, [champ.id, currentRole]);
  useEffect(() => { if (currentRole !== "Jungle") setJungleOpen(false); }, [currentRole]);
  // "FRGE-Optimal" (src/data/laneTeamBuild.js): selected as altBuildIdx -2, offered
  // once the lane opponent is known; shaped like an alternate for everything below.
  const LANE_TEAM_IDX = Number(LANE_TEAM_KEY);
  const laneTeam = laneTeamBuild({ champ, role: currentRole, foe: foeChamp, enemies: liveEnemyDds({ csState, csFrozen, enemies: csEnemyDds }), mode,
    bracket: rankBracket, data: matchupData, enemyClass: openClass });
  // Without a lane opponent the FRGE-Optimal tab is gone, so the main build shows.
  const buildIdx = altBuildIdx === LANE_TEAM_IDX && !laneTeam ? -1 : altBuildIdx;
  const activeAlt = buildIdx === LANE_TEAM_IDX ? laneTeam : buildIdx >= 0 ? altList[buildIdx] : null;
  // The FRGE-Optimal build orders itself by who outscales whom (its own mode);
  // every other build follows the Ahead / Even-Behind switch.
  const buildMode = activeAlt?.tag === "laneTeam" ? activeAlt.mode : mode;
  // Who outscales whom in this lane, at the player's rank (matchup data).
  const laneScaling = matchupFor(matchupData, champ.dd, currentRole, foeChamp?.dd, rankBracket)?.scaling || null;

  // Recommended summoner spells: an alternate can name its own pair (a level 1
  // Exhaust all-in, a Ghost skirmisher); otherwise the champion/role default.
  const buildSpells = activeAlt?.spells || spellsFor(champ.dd, currentRole);
  const buildCorePath  = corePathFor(activeAlt || activeChampRole, buildMode); // corePathAhead when Ahead
  const buildCoreNote  = activeAlt ? activeAlt.coreNote  : activeChampRole.coreNote;
  const buildSideItems = activeAlt ? activeAlt.sideItems : activeChampRole.sideItems;
  // Ability max-priority order (R implied at 6/11/16). null → hide the row.
  const buildSkillOrder = skillOrderOf(champ.dd, activeChampRole, activeAlt);
  const buildNoUlt = NO_ULT.has(champ.dd); // Udyr — 4 stances, no 6/11/16 ult
  const buildSkillSeq = skillSequenceOf(champ.dd, activeChampRole, activeAlt); // 18-level grid/strip, or null
  // Ability icons + hover descriptions for the skill-order pills (spells ordered Q,W,E,R)
  const champAbil = abilityMap[champ.dd] || null;
  const spellFor = (letter) => champAbil?.spells?.[{ Q: 0, W: 1, E: 2, R: 3 }[letter]] || null;
  const abilEnter = (letter, e) => {
    const s = spellFor(letter);
    if (s) showTip(`${letter} · ${s.name}`, s.description, e);
  };
  // Hover handlers for the skill keys and item icons on the build page cards.
  const keyHover = (k) => ({ onMouseEnter: (e) => abilEnter(k, e), onMouseMove: trackTip, onMouseLeave: hideTip });
  const itemHover = (name) => ({ onMouseEnter: (e) => showTip(name, ITEM_RATIONALE[name] || "", e), onMouseMove: trackTip, onMouseLeave: hideTip });

  // ── Live rune page (lifted out of RunePage so it's the single source of truth
  //    for BOTH the always-visible editable page AND what gets imported) ────────
  // The recommended page for the current champ/role/class (or alt build); falls
  // back to the role's first-class page when no enemy class is picked yet.
  const baseRunes = activeAlt
    ? activeAlt.runes
    : (activeChampRole.data?.[openClass]?.runes
       ?? Object.values(activeChampRole.data || {})[0]?.runes
       ?? null);
  // Per-enemy rune pages (champOverrides) are PARTIAL: each names only the
  // fields it changes, written against the class page it sits inside. So they
  // apply to the primary build only — alts are authored as whole pages, and
  // merging a fragment over a page from a different tree would be illegal.
  // helpers/check-rune-rows.mjs validates every one of these merged pages.
  const matchupRunes = !activeAlt && matchupFoe
    ? baseRunes?.champOverrides?.[matchupFoe] || null
    : null;
  // Only set when an override actually applied, so an opponent with no
  // matchup page never resets the rune page the user may have edited.
  const appliedMatchup = matchupRunes ? matchupFoe : null;
  // Without a curated page, the matchup data's page for the player's bracket
  // (src/data/matchupData.js); alternates keep their own page.
  const dynRunes = dynamicRunesFor({ dd: champ.dd, role: currentRole, foeDd: foeChamp?.dd, bracket: rankBracket,
    data: matchupData, staticPage: baseRunes, override: matchupRunes, isAlt: !!activeAlt });
  const recommendedRunes = dynRunes.page;
  const dynRunesKey = runeResetKey({ laneTeam: activeAlt?.tag === "laneTeam", source: dynRunes.source,
    foeDd: foeChamp?.dd, bracket: rankBracket, hasData: !!matchupData });
  const EMPTY_RUNES = { primary: "Precision", keystone: "", primaryRunes: [null, null, null],
    secondary: "", secondaryRunes: [], shards: [null, null, null] };
  const [runeSel, setRuneSel] = useState(EMPTY_RUNES);
  // Holds runes from an imported build code so they survive the reset effect
  // that fires when importBuild() switches champ/role/class.
  const pendingRunesRef = useRef(null);
  // The recommended page as an editable selection (also the editor's "Reset").
  const pageFrom = (r) => (r ? {
    primary:        r.primary || "Precision",
    keystone:       r.keystone || "",
    primaryRunes:   r.primaryRunes   ? [...r.primaryRunes]   : [null, null, null],
    secondary:      r.secondary || "",
    secondaryRunes: r.secondaryRunes ? [...r.secondaryRunes] : [],
    shards:         r.shards         ? [...r.shards]         : [null, null, null],
  } : EMPTY_RUNES);
  // Reset the editable page to the recommendation whenever the matchup changes.
  useEffect(() => {
    if (pendingRunesRef.current) {           // an import just navigated us here
      setRuneSel(pendingRunesRef.current);
      pendingRunesRef.current = null;
      return;
    }
    setRuneSel(pageFrom(recommendedRunes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [champ.id, currentRole, openClass, buildIdx, appliedMatchup, dynRunesKey]);

  // The game plan (gamePlan.js) is computed further down, next to the enemy
  // team it needs; vsApplied tracks its one-click rune swap.
  const [vsApplied, setVsApplied] = useState(false);
  useEffect(() => { setVsApplied(false); }, [champ.id, currentRole, openClass, altBuildIdx, matchupFoe]);

  // ── Shareable build codes (export / import) ──────────────────────────────
  const [importCode, setImportCode] = useState("");
  const [shareMsg,   setShareMsg]   = useState(null);
  const [importMsg,  setImportMsg]  = useState(null);

  // ── Build Forge — author a custom item set (starter / core / situational) ───
  // Boots is a MANDATORY slot — every planned build needs boots. Its picker shows
  // the boots directly rather than the free-text search the other slots use.
  const BOOTS_OPTIONS = ["Boots","Plated Steelcaps","Mercury's Treads","Sorcerer's Shoes",
    "Berserker's Greaves","Ionian Boots of Lucidity","Boots of Swiftness","Gluttonous Greaves","Symbiotic Soles"];
  const BOOTS_SET = new Set(BOOTS_OPTIONS.map(b => b.toLowerCase()));
  const FORGE_SLOTS = [
    { key: "starter",     label: "Starter" },
    { key: "core",        label: "Core" },
    { key: "boots",       label: "Boots", required: true },
    { key: "situational", label: "Situational" },
  ];
  const EMPTY_FORGE = { starter: [], core: [], boots: [], situational: [] };
  const [forgeOpen,  setForgeOpen]  = useState(false);
  const [forgeItems, setForgeItems] = useState(EMPTY_FORGE);
  const [forgeSlot,  setForgeSlot]  = useState(null);   // which slot's item picker is open
  const [forgeQuery, setForgeQuery] = useState("");
  const [forgeRole,  setForgeRole]  = useState(null);   // custom role for the forged build (falls back to the active role)
  useEffect(() => { setForgeRole(null); }, [champ.id]);  // reset the custom role when the champion changes
  useEffect(() => {                                      // Esc closes the Build Forge modal
    if (!forgeOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setForgeOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forgeOpen]);
  const forgeCount = forgeItems.starter.length + forgeItems.core.length + forgeItems.boots.length + forgeItems.situational.length;
  const forgeHasItems = forgeCount > 0;
  const forgeBootsMissing = forgeHasItems && forgeItems.boots.length === 0; // mandatory slot unfilled
  // The role a forged build is saved / shared / exported under — the custom role
  // when one is picked, otherwise the active role.
  const forgeRoleEff = forgeRole || currentRole;
  const addForgeItem = (slot, name) => {
    setForgeItems(f => {
      // Boots is a single-choice slot — picking a pair replaces any previous one.
      if (slot === "boots") return { ...f, boots: [name] };
      return f[slot].includes(name) ? f : { ...f, [slot]: [...f[slot], name] };
    });
    setForgeQuery(""); setForgeSlot(null);
  };
  const removeForgeItem = (slot, name) =>
    setForgeItems(f => ({ ...f, [slot]: f[slot].filter(n => n !== name) }));
  const clearForge = () => { setForgeItems(EMPTY_FORGE); setForgeSlot(null); };
  // Prefill the forge from the current role's recommended build (a starting point
  // to tweak) — split the boots out of the core into the mandatory Boots slot.
  const seedForgeFromBuild = () => {
    const all = (buildCorePath || "").split("›").map(s => s.trim()).filter(Boolean);
    setForgeItems({ starter: [], boots: all.filter(n => BOOTS_SET.has(n.toLowerCase())).slice(0, 1),
      core: all.filter(n => !BOOTS_SET.has(n.toLowerCase())), situational: [...(buildSideItems || [])] });
    setForgeOpen(true);
  };
  // Boots slot shows the boots list directly; other slots free-text search (2+ letters).
  const forgePickerResults = (key, query) => {
    const q = query.trim().toLowerCase();
    if (key === "boots") {
      const boots = BOOTS_OPTIONS.map(n => itemList.find(it => it.name === n)).filter(Boolean);
      return q ? boots.filter(it => it.name.toLowerCase().includes(q)) : boots;
    }
    return q.length >= 2 ? itemList.filter(it => it.name.toLowerCase().includes(q)).slice(0, 40) : [];
  };

  const codeForCurrent = () =>
    encodeBuild({ champ: champ.id, role: forgeHasItems ? forgeRoleEff : currentRole, enemyClass: openClass, runes: runeSel,
      items: forgeHasItems ? forgeItems : null });
  const shareBuild = async () => {
    const code = codeForCurrent();
    if (!code) return;
    try { await navigator.clipboard.writeText(code); setShareMsg("✓ Copied to clipboard"); }
    catch { setShareMsg(code); }              // fallback: surface it to copy manually
    setTimeout(() => setShareMsg(null), 2500);
  };
  // Navigate the app to a decoded build (champ/role/class + runes). Returns the
  // champ object or null. Shared by code-import and saved-build loading.
  const applyBuild = (b) => {
    const target = CHAMPS.find(c => c.id === b.champ || c.dd === b.champ);
    if (!target) return null;
    if (b.runes) pendingRunesRef.current = b.runes;  // applied by the reset effect after the switch
    pickChamp(target);
    setActiveRole((b.role && target.roles?.[b.role]) ? b.role
      : (target.roles ? Object.keys(target.roles)[0] : null));
    setClassPick(b.enemyClass || null);
    if (b.items && typeof b.items === "object") {
      setForgeItems({ starter: b.items.starter || [], core: b.items.core || [], boots: (b.items.boots || []).slice(0, 1), situational: b.items.situational || [] });
      setForgeOpen(true);
    }
    return target;
  };
  const importBuild = (raw) => {
    const b = decodeBuild(raw);
    if (!b) { setImportMsg("✕ Invalid code"); setTimeout(() => setImportMsg(null), 2500); return; }
    const target = applyBuild(b);
    if (!target) { setImportMsg("✕ Unknown champion"); setTimeout(() => setImportMsg(null), 2500); return; }
    setImportCode("");
    setImportMsg(`✓ Loaded ${target.display}${b.role ? " · " + b.role : ""}`);
    setTimeout(() => setImportMsg(null), 3000);
  };

  // ── Saved builds (local, per-browser; the Build Studio's first storage tier) ─
  const loadSavedBuilds = () => {
    try { const v = JSON.parse(localStorage.getItem("frge-builds") || "[]"); return Array.isArray(v) ? v : []; }
    catch { return []; }
  };
  const [savedBuilds, setSavedBuilds] = useState(loadSavedBuilds);
  const [nameDraft, setNameDraft] = useState(null);   // null = not naming; "" = naming, empty
  useEffect(() => {
    try { localStorage.setItem("frge-builds", JSON.stringify(savedBuilds)); } catch { /* ignore */ }
  }, [savedBuilds]);
  // User names their build; we prefix "FRGED <Champ>-" so saved builds read like
  // "FRGED Kai'Sa-Crit Lethality". Falls back to the role when left blank.
  const saveCurrentBuild = (customName) => {
    const code = codeForCurrent();
    if (!code) return;
    const roleForBuild = forgeHasItems ? forgeRoleEff : currentRole;
    const suffix = (customName && customName.trim()) || roleForBuild || "Build";
    const entry = {
      id: Date.now().toString(36),
      name: `FRGED ${champ.display}-${suffix}`,
      code, champ: champ.id, role: roleForBuild || null, savedAt: Date.now(),
    };
    setSavedBuilds(prev => [entry, ...prev].slice(0, 60));  // newest first, capped
    setNameDraft(null);
    setShareMsg("✓ Saved to your builds"); setTimeout(() => setShareMsg(null), 2000);
  };
  const deleteSavedBuild = (id) => setSavedBuilds(prev => prev.filter(b => b.id !== id));
  const loadSavedBuild = (sb) => { const b = decodeBuild(sb.code); if (b) applyBuild(b); };
  const copySavedCode = async (sb) => {
    try { await navigator.clipboard.writeText(sb.code); setShareMsg("✓ Code copied"); }
    catch { setShareMsg(sb.code); }
    setTimeout(() => setShareMsg(null), 2000);
  };

  // ── Desktop-only: apply the current rune page + item set to a running client ─
  const isDesktop = typeof window !== "undefined" && window.frge?.isDesktop;
  const [applyState, setApplyState] = useState(null); // null | "sending" | {ok,msg}
  // The last build that reached the client this champ select, so the in-game
  // view shows exactly that and never a build that was not imported.
  // { champDd, role, alt, foe, runes, exp, at }; cleared when a new champ
  // select starts.
  const [lastImport, setLastImport] = useState(null);
  // runesOverride: a page to send instead of the live one. The matchup strip uses
  // it to apply and import in one click, before the setRuneSel state update lands.
  // enemies: the enemy team's locked picks, for the game plan in the item set
  // (passed by the caller: planEnemies is computed further down this render).
  const sendToLeague = async (runesOverride = null, enemies = []) => {
    if (!isDesktop || applyState === "sending") return;
    setApplyState("sending");
    try {
      // If the user forged a custom item set, apply that instead of the recommended one.
      const payload = buildExport(champ, forgeHasItems ? forgeRoleEff : currentRole, openClass, activeAlt,
        runesOverride || runeSel, forgeHasItems ? forgeItems : null, foeChamp,
        { mode: buildMode, enemies });
      // Pre-flight: the client rejects an incomplete or cross-tree page with an
      // opaque 400, so say what's actually wrong instead of sending it anyway.
      if (!payload.runeValid) {
        const why = payload.runeWrongTree?.length
          ? payload.runeWrongTree[0]
          : payload.runeMissing?.length
            ? `missing ${payload.runeMissing.filter(Boolean).join(", ")}`
            : "the rune page is incomplete — pick a keystone, one rune per primary row, two secondary runes and three shards";
        setApplyState({ ok: false, msg: `Can't import — ${why}` });
        setTimeout(() => setApplyState((s) => (s === "sending" ? s : null)), 5000);
        return;
      }
      const res = await window.frge.applyBuild({
        runePage: payload.runePage,
        itemSet: payload.itemSet,
      });
      if (res?.ok) {
        const items = res.itemStatus != null && res.itemStatus < 300;
        setApplyState({ ok: true, msg: items ? "Runes + items imported" : "Runes imported" });
        setLastImport({ champDd: champ.dd, role: forgeHasItems ? forgeRoleEff : currentRole,
          alt: activeAlt, foe: foeChamp?.display || null,
          runes: runesOverride || runeSel, exp: payload, at: Date.now() });
      } else {
        setApplyState({ ok: false, msg: res?.error || `Failed (rune ${res?.runeStatus ?? "?"})` });
      }
    } catch (e) {
      setApplyState({ ok: false, msg: e.message });
    }
    setTimeout(() => setApplyState((s) => (s === "sending" ? s : null)), 4000);
  };
  // A new opponent means a new build to import: "imported" must not carry over.
  useEffect(() => { setApplyState(null); }, [champ.id, currentRole, openClass, altBuildIdx, matchupFoe]);

  // ── Live champ-select sync (desktop) ────────────────────────────────────────
  const [csSync,  setCsSync]    = useState(true);    // auto-follow hovered/locked champ
  const [preHoverOn, setPreHoverOn] = useState(true); // auto-hover the selected champ, ON by default
  const [csMsg,   setCsMsg]     = useState(null);    // transient hover/status message
  const [enemyPanelOpen, setEnemyPanelOpen] = useState(true); // versus-team panel
  // Manual "playing vs" pick. opponentDd() guesses, and its last resort is
  // literally "first locked enemy", so it is wrong often enough that the user
  // needs to be able to correct it. null = follow the guess.
  // Set from the Enemy team panel, or in game from the in-game view's "vs"
  // button (the user, 2026-10-26). Lasts the game; a new champ select clears it.
  const [oppOverride, setOppOverride] = useState(null);      // DDragon id
  // Refs so the mount-once champ-select subscription always sees current values.
  const csSyncRef = useRef(csSync);
  const oppOverrideRef = useRef(oppOverride);
  const preHoverOnRef = useRef(preHoverOn);
  const preHoverSentRef = useRef(false);   // hovered once this session
  const autoImportedRef = useRef(false);   // imported once this session
  const sessionLiveRef = useRef(false);    // inside a champ select session
  const roleMemoryUsedRef = useRef(false); // switched to the role's last pick this session
  const roleChampsRef = useRef(roleChamps);
  const champRef = useRef(champ);
  const roleRef  = useRef(currentRole);
  const classRef = useRef(openClass);
  const altRef   = useRef(activeAlt);
  const foeRef   = useRef(foeChamp);
  const runeSelRef = useRef(runeSel);
  const modeRef = useRef(mode);
  useEffect(() => { modeRef.current = buildMode; }, [buildMode]);
  useEffect(() => { csSyncRef.current = csSync; }, [csSync]);
  useEffect(() => { oppOverrideRef.current = oppOverride; }, [oppOverride]);
  useEffect(() => { preHoverOnRef.current = preHoverOn; }, [preHoverOn]);
  useEffect(() => { champRef.current = champ; }, [champ]);
  useEffect(() => { roleChampsRef.current = roleChamps; }, [roleChamps]);
  useEffect(() => { roleRef.current = currentRole; }, [currentRole]);
  useEffect(() => { classRef.current = openClass; }, [openClass]);
  useEffect(() => { altRef.current = activeAlt; }, [activeAlt]);
  useEffect(() => { foeRef.current = foeChamp; }, [foeChamp]);
  useEffect(() => { runeSelRef.current = runeSel; }, [runeSel]);
  useEffect(() => { if (!csMsg) return; const t = setTimeout(() => setCsMsg(null), 5000); return () => clearTimeout(t); }, [csMsg]);

  useEffect(() => {
    if (!isDesktop || !window.frge?.onChampSelect) return;
    // Import the build for the role that matches the client's ASSIGNED position,
    // not just whatever role the app is currently showing (which defaulted to the
    // champ's first role — e.g. importing Pantheon/Wukong TOP while assigned JG).
    const importCurrent = (assignedPosition) => {
      const champObj = champRef.current;
      const role = roleForPosition(champObj, assignedPosition, roleRef.current);
      const p = buildExport(champObj, role, classRef.current, altRef.current, runeSelRef.current,
        null, foeRef.current, { mode: modeRef.current, enemies: enemiesRef.current });
      return window.frge.applyBuild({ runePage: p.runePage, itemSet: p.itemSet }).then((r) => {
        if (r?.ok) setLastImport({ champDd: champObj.dd, role, alt: altRef.current,
          foe: foeRef.current?.display || null, runes: runeSelRef.current, exp: p, at: Date.now() });
        return r;
      });
    };
    const unsub = window.frge.onChampSelect((data) => {
      setCsState(data);
      // Same picks the Enemy team panel reads (locked only).
      if (data?.active) {
        enemiesRef.current = (data.theirTeam || [])
          .map((p) => (p.championId > 0 ? KEY_TO_DD[p.championId] : null)).filter(Boolean);
        const next = enemiesRef.current;
        setCsEnemyDds((prev) => (prev.join() === next.join() ? prev : next));
      }
      if (!data || !data.active) {           // reset per-session guards
        preHoverSentRef.current = false;
        autoImportedRef.current = false;
        roleMemoryUsedRef.current = false;
        // A one-off failed poll mid-select is not the end of the session.
        if (data?.reason !== "unavailable") sessionLiveRef.current = false;
        return;
      }
      // A new champ select: forget the last game's import, so the in-game view
      // can never show a build from a previous game, and the opponent picked by
      // hand last game (it lasts the whole game, in-game view included).
      if (!sessionLiveRef.current) { sessionLiveRef.current = true; setLastImport(null); setOppOverride(null); }

      // Once the assigned role is known, and before anything is hovered, switch to
      // the champion last locked in for that role. champRef is set directly because
      // pre-hover below reads it in this same callback, before React re-renders.
      // No assigned role (blind pick, ARAM, customs) or no saved pick: unchanged.
      if (!roleMemoryUsedRef.current && data.assignedPosition) {
        roleMemoryUsedRef.current = true;
        const role = POS_ROLE[data.assignedPosition];
        const saved = role ? CHAMPS.find((c) => c.id === roleChampsRef.current[role]) : null;
        if (saved && !data.championId && !data.championPickIntent) {
          champRef.current = saved;
          roleRef.current = role;
          setChamp(saved);
          setActiveRole(role);
        }
      }

      // Pre-hover the selected champ once, while your pick is still empty,
      // then auto-import its build — unless the champ is banned.
      if (preHoverOnRef.current && !preHoverSentRef.current &&
          data.pickActionId != null && !data.pickCompleted &&
          !data.championId && !data.championPickIntent) {
        const key = CHAMP_KEYS[champRef.current.dd];
        if (key) {
          preHoverSentRef.current = true;
          if ((data.bannedChampionIds || []).includes(key)) {
            setCsMsg(`${champRef.current.display} is banned — pre-hover skipped`);
          } else {
            window.frge.hoverChampion({ championId: key, actionId: data.pickActionId })
              .then((r) => {
                if (!r?.ok) { setCsMsg(`Hover failed: ${r?.error || "?"}`); return; }
                setCsMsg("Pre-hovered — importing build…");
                if (!autoImportedRef.current) {
                  autoImportedRef.current = true;
                  importCurrent(data.assignedPosition)
                    .then((ir) => setCsMsg(ir?.ok ? "Pre-hovered + build imported" : `Import failed: ${ir?.error || "?"}`))
                    .catch((e) => setCsMsg(`Import failed: ${e.message}`));
                }
              })
              .catch((e) => setCsMsg(`Hover failed: ${e.message}`));
          }
        }
      }

      // Remember a lock-in for its role, but only when this champion has a build
      // for that role (an off-role pick shouldn't become the role's default).
      if (data.pickCompleted && data.championId && data.assignedPosition) {
        const locked = champByKey(data.championId);
        const role = POS_ROLE[data.assignedPosition];
        if (locked && role && roleForPosition(locked, data.assignedPosition) === role) {
          rememberRoleChamp(role, locked.id);
        }
      }

      if (!csSyncRef.current) return;

      // Follow the champion you're hovering / have locked
      const myKey = data.championId || data.championPickIntent;
      const target = myKey ? champByKey(myKey) : null;
      if (target) {
        setChamp((prev) => (prev.id === target.id ? prev : target));
        const resolvedRole = roleForPosition(target, data.assignedPosition);
        setActiveRole(resolvedRole);
        // The enemy class follows the lane opponent on its own (openClass is
        // derived from it), and a manual pick in the Enemy team panel wins
        // over the guess there (csOppDd), so nothing is set here.
      }
    });
    return unsub;
  }, [isDesktop, rememberRoleChamp]);

  const onErr   = (k) => setImgErr(p => ({ ...p, [k]: true }));
  const imgFail = (k) => imgErr[k];
 
  const pickChamp = (c) => {
    setChamp(c);
    setActiveRole(c.roles ? Object.keys(c.roles)[0] : null);
    setClassPick(null);
    setShowPicker(false);       // close the floating picker
    setChampSearch("");         // reset search
    setChampRoleFilter("All");  // reset filter
    // In champ select, picking a champ in FRGE also hovers it in the client
    // (main resolves your open pick action; a no-op once you've locked in).
    if (isDesktop && csState?.active && window.frge?.hoverChampion) {
      const key = CHAMP_KEYS[c.dd];
      if (!key) return;
      if ((csState.bannedChampionIds || []).includes(key)) {
        setCsMsg(`${c.display} is banned — can't hover`);
        return;
      }
      window.frge.hoverChampion({ championId: key })
        .then((r) => {
          if (r?.ok) setCsMsg(`Hovering ${c.display} in the client`);
          else if (r?.error && r.error !== "no-open-pick") setCsMsg(`Hover failed: ${r.error}`);
        })
        .catch(() => {});
    }
  };

  // Click a Recommended-Ban champion → pre-select it in the client's ban phase.
  const banHover = async (name) => {
    if (!isDesktop || !window.frge?.hoverBan) return;
    const key = CHAMP_KEYS[toDDKey(name)];
    if (!key) { setCsMsg(`Couldn't resolve ${name}`); return; }
    try {
      const res = await window.frge.hoverBan({ championId: key, actionId: csState?.banActionId ?? undefined });
      setCsMsg(res?.ok ? `Ban pre-selected: ${name}`
        : res?.error === "no-open-ban" ? "Not your ban yet — wait for the ban phase"
        : `Ban failed: ${res?.error || "?"}`);
    } catch (e) { setCsMsg(`Ban failed: ${e.message}`); }
  };

  // Once the Build Forge holds core/boots items it IS the item set — the export
  // replaces the recommended blocks with it, so the Ahead / Even-Behind switch
  // (which only reorders the recommended plan) is disabled while it does.
  const buildLocked = (forgeItems.core?.length || 0) + (forgeItems.boots?.length || 0) > 0;

  // ── Colour helpers ────────────────────────────────────────────────────────
  // Shared style tokens. The accent trio is THEME-DEPENDENT: ~120 inline styles
  // read S.gold / S.orange / S.goldDim, so re-pointing them here is what makes a
  // theme change the whole interface rather than only the panels. Roles stay
  // constant across themes — `orange` is always the primary/energy accent and
  // `gold` always the secondary/label accent; only the hues move.
  const S = {
    border:       THEME_ACCENTS[frgeTheme]?.border ?? "rgba(212,175,55,.2)",
    panelBg:      "rgba(27,27,30,.95)",
    textDim:      "#7a8288",
    gold:         THEME_ACCENTS[frgeTheme]?.gold ?? "#D4AF37",
    goldDim:      THEME_ACCENTS[frgeTheme]?.goldDim ?? "#a1852a",
    orange:       THEME_ACCENTS[frgeTheme]?.orange ?? "#F97316",
  };




 // Controlled: the selection (`sel`) and its setter live in App, so this page is
 // always the single source of truth for what gets imported (WYSIWYG), and its
 // state survives App re-renders (e.g. the 1.5s champ-select poll) instead of
 // resetting. `recommended` drives the gold "recommended" dots.
 const RunePage = ({ sel, setSel, recommended, enemyChamp }) => {
  const primTree = sel.primary;
  const keystone = sel.keystone;
  const primRows = sel.primaryRunes;
  const secTree  = sel.secondary;
  const secRunes = sel.secondaryRunes;
  const shards   = sel.shards;
  const override = recommended?.champOverrides?.[enemyChamp] || null;

  const ALL_TREES = Object.keys(RUNE_TREES);

  // Recommended picks stay marked (gold dot) even after the user deviates —
  // rune names are unique across trees so one flat set covers both columns.
  const recSet = new Set(recommended
    ? [recommended.keystone,
       ...(recommended.primaryRunes   || []),
       ...(recommended.secondaryRunes || [])]
    : []);
  const recDotStyle = {
    position: "absolute", top: -2, right: -2, width: 9, height: 9,
    borderRadius: "50%", background: "#D4AF37",
    border: "1.5px solid #161618",
    boxShadow: "0 0 6px rgba(212,175,55,.9)", zIndex: 3,
    pointerEvents: "none",
  };

  // ── Handlers (all operate on the lifted `sel` via setSel) ──────────────────
  // In-game behavior: clicking the other page's tree swaps primary ↔ secondary.
  // Old secondary picks slot into the new primary rows; the first two old
  // primary picks carry over as the new secondary pair. Keystone must be
  // re-picked, like the client.
  const swap = (s) => {
    if (!s.secondary) return s;
    const newPrim = s.secondary;
    return {
      ...s,
      primary: newPrim,
      secondary: s.primary,
      primaryRunes: RUNE_TREES[newPrim].rows.map(row => s.secondaryRunes.find(r => row.includes(r)) || null),
      secondaryRunes: s.primaryRunes.filter(Boolean).slice(0, 2),
      keystone: "",
    };
  };
  const swapTrees = () => setSel(swap);

  const pickPrimTree = (name) => setSel(s =>
    name === s.primary ? s
    : name === s.secondary ? swap(s)
    : { ...s, primary: name, keystone: "", primaryRunes: [null, null, null] });

  const pickSecTree = (name) => setSel(s =>
    name === s.primary ? swap(s)
    : name === s.secondary ? { ...s, secondary: "", secondaryRunes: [] }
    : { ...s, secondary: name, secondaryRunes: [] });

  const pickKeystone = (name) => setSel(s => ({ ...s, keystone: s.keystone === name ? "" : name }));

  const pickPrimRune = (rowIdx, name) => setSel(s => {
    const next = [...s.primaryRunes];
    next[rowIdx] = next[rowIdx] === name ? null : name;
    return { ...s, primaryRunes: next };
  });

  const pickSecRune = (name, rowIdx) => setSel(s => {
    if (s.secondaryRunes.includes(name)) return { ...s, secondaryRunes: s.secondaryRunes.filter(r => r !== name) };
    const rowRunes   = RUNE_TREES[s.secondary]?.rows[rowIdx] || [];
    const withoutRow = s.secondaryRunes.filter(r => !rowRunes.includes(r));
    // page full → deselect the last-picked rune and take the new one
    const nextSec = withoutRow.length >= 2 ? [withoutRow[0], name] : [...withoutRow, name];
    return { ...s, secondaryRunes: nextSec };
  });

  const pickShard = (rowIdx, name) => setSel(s => {
    const n = [...s.shards]; n[rowIdx] = name; return { ...s, shards: n };
  });

  // Rune tooltips route through the shared App-level tooltip (see showTip).
  const runeTip = (name, e) => showTip(name, RUNE_DESCRIPTIONS[name] || "", e);

  // ── Rune circle ───────────────────────────────────────────────────────────
  const Rune = ({ name, size = 42, isKeystone = false, selected, treeColor,
                  locked = false, onClick }) => {
    const ek    = `rune-${name.replace(/[^a-zA-Z0-9]/g, "")}`;
    const src   = runeImg(name, runeMap);
    const dim   = !selected || locked;
    const isRec = recSet.has(name);
    return (
      <div
        key={name}
        onClick={!locked ? onClick : undefined}
        onMouseEnter={e  => runeTip(name, e)}
        onMouseMove={trackTip}
        onMouseLeave={hideTip}
        style={{
          width: size, height: size, borderRadius: "50%",
          position: "relative", flexShrink: 0,
          cursor: locked ? "not-allowed" : "pointer",
          transition: "all .18s ease",
          transform: tip?.title === name && selected ? "scale(1.12)" : "scale(1)",
        }}
      >
        {/* Glow ring */}
        <div style={{
          position: "absolute", inset: selected && !locked ? -3 : -1,
          borderRadius: "50%",
          border: selected && !locked
            ? `2px solid ${treeColor}`
            : "1px solid rgba(255,255,255,.10)",
          boxShadow: selected && !locked
            ? `0 0 12px ${treeColor}80, 0 0 24px ${treeColor}30`
            : "none",
          transition: "all .18s", zIndex: 1,
        }} />
        {/* Image */}
        <div style={{
          width: "100%", height: "100%", borderRadius: "50%",
          overflow: "hidden", background: "rgba(0,0,0,.5)",
          opacity: dim ? (locked ? 0.08 : 0.22) : 1,
          transition: "opacity .18s",
          display: "flex", alignItems: "center", justifyContent: "center",
          filter: dim ? "grayscale(100%)" : "none",
        }}>
          {src && !imgFail(ek)
            ? <img src={src} alt={name} onError={() => onErr(ek)}
                style={{ width: "78%", height: "78%", objectFit: "contain", display: "block" }} />
            : <span style={{
                fontSize: isKeystone ? 11 : 9, fontWeight: "bold",
                textAlign: "center", padding: "2px", lineHeight: 1.1,
                color: selected && !locked ? treeColor : "#444",
              }}>
                {name.replace(/['\u2019]/g, "").split(" ").map(w => w[0]).join("").slice(0, 3).toUpperCase()}
              </span>
          }
        </div>
        {/* Recommended marker \u2014 visible regardless of selection state */}
        {isRec && <div style={recDotStyle} />}
      </div>
    );
  };

  // ── Tree icon row ─────────────────────────────────────────────────────────
  // "blocked" is the tree held by the other page — clicking it swaps the pages,
  // so it stays clickable, just visually parked.
  const TreeSelector = ({ active, blocked, onPick, label, recTree }) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: "8px", letterSpacing: "2px",
        color: "rgba(255,255,255,.22)", textTransform: "uppercase", marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        {ALL_TREES.map(t => {
          const isActive  = t === active;
          const isBlocked = t === blocked;
          const isRec     = t === recTree;
          const meta      = RUNE_TREES[t];
          const src       = runeImg(t, runeMap);
          const ek        = `tree-${t}`;
          return (
            <div key={t} style={{ position: "relative", flexShrink: 0 }}
              title={isBlocked ? "Click to swap primary ↔ secondary" : t}>
              <div
                onClick={() => onPick(t)}
                onMouseEnter={e  => runeTip(t, e)}
                onMouseMove={trackTip}
                onMouseLeave={hideTip}
                style={{
                  width: 36, height: 36, borderRadius: "50%", overflow: "hidden",
                  border: isActive
                    ? `2px solid ${meta.color}`
                    : "1.5px solid rgba(255,255,255,.12)",
                  background: isActive ? `${meta.color}20` : "rgba(0,0,0,.4)",
                  boxShadow: isActive ? `0 0 14px ${meta.color}70` : "none",
                  opacity: isBlocked ? 0.35 : 1,
                  cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "all .15s",
                  filter: !isActive && !isBlocked
                    ? "grayscale(60%) brightness(0.65)" : "none",
                }}
              >
                {src && !imgFail(ek)
                  ? <img src={src} alt={t} onError={() => onErr(ek)}
                      style={{ width: "80%", height: "80%", objectFit: "contain" }} />
                  : <span style={{ fontSize: 9, fontWeight: "bold",
                      color: isActive ? meta.color : "#555" }}>{meta.abbr}</span>
                }
              </div>
              {isRec && <div style={recDotStyle} />}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── Primary column ────────────────────────────────────────────────────────
  const primMeta = RUNE_TREES[primTree];

  const PrimaryColumn = () => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <TreeSelector active={primTree} blocked={secTree}
        onPick={pickPrimTree} label="Primary Path" recTree={recommended?.primary} />

      <div style={{ display: "flex", alignItems: "center", gap: 8,
        marginBottom: 10, paddingBottom: 8,
        borderBottom: `1px solid ${primMeta.color}40` }}>
        <span style={{ fontSize: 13, fontWeight: "bold",
          color: primMeta.color, letterSpacing: ".5px" }}>{primTree}</span>
        <span style={{ marginLeft: "auto", fontSize: 9, letterSpacing: "2px",
          color: "rgba(255,255,255,.35)", fontWeight: 600 }}>PRIMARY</span>
      </div>

      {/* Keystones */}
      <div style={{ fontSize: "8px", letterSpacing: "2px",
        color: "rgba(255,255,255,.22)", textTransform: "uppercase",
        textAlign: "center", marginBottom: 6 }}>Keystone</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 14 }}>
        {primMeta.keystones.map(k => Rune({
          name: k, size: 54, isKeystone: true,
          selected: keystone === k, treeColor: primMeta.color,
          onClick: () => pickKeystone(k),
        }))}
      </div>
      <div style={{ height: 1, background: "rgba(255,255,255,.07)", margin: "0 0 12px" }} />

      {/* Minor rows */}
      {primMeta.rows.map((row, ri) => (
        <div key={ri} style={{ marginBottom: 10 }}>
          <div style={{ fontSize: "7px", letterSpacing: "1.5px",
            color: "rgba(255,255,255,.16)", textTransform: "uppercase",
            textAlign: "center", marginBottom: 4 }}>Row {ri + 1}</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
            {row.map(r => Rune({
              name: r, size: 40,
              selected: primRows[ri] === r, treeColor: primMeta.color,
              onClick: () => pickPrimRune(ri, r),
            }))}
          </div>
        </div>
      ))}
    </div>
  );

  // ── Secondary column ──────────────────────────────────────────────────────
  const secMeta = secTree ? RUNE_TREES[secTree] : null;

  const SecondaryColumn = () => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <TreeSelector active={secTree} blocked={primTree}
        onPick={pickSecTree} label="Secondary Path" recTree={recommended?.secondary} />

      {secMeta ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 8,
            marginBottom: 10, paddingBottom: 8,
            borderBottom: `1px solid ${secMeta.color}40` }}>
            <span style={{ fontSize: 13, fontWeight: "bold",
              color: secMeta.color, letterSpacing: ".5px" }}>{secTree}</span>
            <span style={{ marginLeft: "auto", fontSize: 9, letterSpacing: "2px",
              color: "rgba(255,255,255,.35)", fontWeight: 600 }}>SECONDARY</span>
            <span style={{
              fontSize: "8px", padding: "2px 6px", borderRadius: 10,
              background: "rgba(255,255,255,.05)",
              border: "1px solid rgba(255,255,255,.10)",
              color: secRunes.length >= 2 ? secMeta.color : "rgba(255,255,255,.25)",
              letterSpacing: ".5px",
            }}>{secRunes.length}/2</span>
          </div>

          {secMeta.rows.map((row, ri) => {
            return (
              <div key={ri} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: "7px", letterSpacing: "1.5px",
                  color: "rgba(255,255,255,.16)", textTransform: "uppercase",
                  textAlign: "center", marginBottom: 4 }}>Row {ri + 1}</div>
                <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
                  {row.map(r => Rune({
                    name: r, size: 40,
                    selected: secRunes.includes(r), treeColor: secMeta.color,
                    onClick: () => pickSecRune(r, ri),
                  }))}
                </div>
              </div>
            );
          })}
        </>
      ) : (
        /* No secondary selected */
        <div style={{ display: "flex", flexDirection: "column", gap: 20,
          padding: "30px 20px", alignItems: "center" }}>
          {[0, 1].map(i => (
            <div key={i} style={{ textAlign: "center" }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                border: "1.5px solid rgba(255,255,255,.22)",
                margin: "0 auto 6px",
              }} />
              <div style={{ fontSize: 10, color: "rgba(255,255,255,.25)",
                letterSpacing: ".5px", textTransform: "uppercase" }}>Secondary</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,.18)", marginTop: 2 }}>
                Select your secondary path above
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stat shards — always visible */}
      <div style={{ marginTop: 16, paddingTop: 12,
        borderTop: "1px solid rgba(255,255,255,.06)" }}>
        <div style={{ fontSize: "9px", letterSpacing: "3px", color: S.goldDim,
          textTransform: "uppercase", marginBottom: 8 }}>Stat Shards</div>
        {STAT_SHARDS.map((row, ri) => (
          <div key={ri} style={{ display: "flex", alignItems: "center",
            gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 9, color: S.textDim,
              width: 50, flexShrink: 0 }}>{row.label}</span>
            <div style={{ display: "flex", gap: 6 }}>
              {row.options.map(opt => {
                const isSel    = shards[ri] === opt;
                const isRec    = recommended?.shards?.[ri] === opt;
                const shardSrc = shardImg(opt);
                const ek       = `shard-${opt.replace(/[^a-zA-Z0-9]/g, "")}`;
                return (
                  <div key={opt} style={{ position: "relative" }}>
                  <div
                    onClick={() => pickShard(ri, opt)}
                    onMouseEnter={e  => runeTip(opt, e)}
                    onMouseMove={trackTip}
                    onMouseLeave={hideTip}
                    style={{
                      width: 24, height: 24, borderRadius: "50%", cursor: "pointer",
                      background: isSel ? "rgba(212,175,55,.2)" : "rgba(255,255,255,.04)",
                      border: isSel ? "1.5px solid rgba(212,175,55,.7)"
                        : "1px solid rgba(255,255,255,.12)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      boxShadow: isSel ? "0 0 8px rgba(212,175,55,.5)" : "none",
                      opacity: isSel ? 1 : 0.28,
                      overflow: "hidden", transition: "all .15s",
                    }}>
                    {shardSrc && !imgFail(ek)
                      ? <img src={shardSrc} alt={opt} onError={() => onErr(ek)}
                          style={{ width: "80%", height: "80%", objectFit: "contain" }} />
                      : <div style={{
                          width: 8, height: 8,
                          clipPath: "polygon(50% 0%,100% 50%,50% 100%,0% 50%)",
                          background: isSel ? "#D4AF37" : "rgba(255,255,255,.3)",
                        }} />
                    }
                  </div>
                  {isRec && <div style={{ ...recDotStyle, width: 7, height: 7 }} />}
                  </div>
                );
              })}
            </div>
            <span style={{ fontSize: 10, color: shards[ri] ? S.gold : S.textDim }}>
              {shards[ri] || "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ position: "relative" }}>
      {/* Override badge */}
      {override && (
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          marginBottom: 12, padding: "4px 10px",
          background: `${S.gold}1f`,
          border: `1px solid ${S.gold}4d`,
          borderRadius: 20, fontSize: 10, color: S.gold, letterSpacing: "1px",
        }}>
          MATCHUP PAGE — VS {enemyChamp.toUpperCase()}
        </div>
      )}

      {/* Legend */}
      <div style={{ display: "flex", alignItems: "center", gap: 6,
        marginBottom: 10, fontSize: 9, letterSpacing: "1px",
        color: "rgba(255,255,255,.35)", textTransform: "uppercase" }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
          background: "#D4AF37", boxShadow: "0 0 5px rgba(212,175,55,.8)",
          display: "inline-block" }} />
        Recommended · click the other path's icon to swap primary ↔ secondary
      </div>

      {/* Two columns */}
      <div style={{ display: "flex", gap: 24 }}>
        {PrimaryColumn()}
        {SecondaryColumn()}
      </div>

      {/* Why this page */}
      {recommended?.reason && (
        <div style={{
          marginTop: 14, padding: "10px 14px",
          background: "rgba(255,255,255,.03)",
          border: "1px solid rgba(255,255,255,.06)",
          borderRadius: 8, borderLeft: `3px solid ${primMeta.color}`,
        }}>
          <div style={{ fontSize: 9, letterSpacing: "2px", color: primMeta.color,
            textTransform: "uppercase", marginBottom: 4 }}>Recommended page — why</div>
          <p style={{ margin: 0, fontSize: 11, color: "#c7ccd1", lineHeight: 1.6 }}>
            {recommended.reason}
          </p>
        </div>
      )}

    </div>
  );
};

  // Freeze the last live champ-select snapshot (with a real champion) so the
  // matchup + build stay on screen once the game starts. Cleared when the game
  // is over (the client reports a post-game or lobby phase), so the app goes
  // back to the full guide after a game (the owner, 2026-11-01), or when League
  // closes; a new champ select overwrites it. A client that reports no phase
  // keeps the old behaviour.
  useEffect(() => {
    if (!csState) return;
    if (csState.active) {
      const k = csState.championId || csState.championPickIntent;
      if (k && champByKey(k)) setCsFrozen(csState);
    } else if (csState.reason === "no-client" || GAME_OVER_PHASES.has(csState.phase)) {
      setCsFrozen(null);
    }
  }, [csState]);

  // ── Derived champ-select display values ─────────────────────────────────
  // Enemy champions revealed in champ select — locked picks first, falling back
  // to hover intent so the coach reacts while they are still deciding.
  const liveEnemies = (csState?.theirTeam || [])
    .map((p) => champByKey(p.championId || p.championPickIntent))
    .filter(Boolean);

  const csActive = !!csState?.active;   // LIVE — gates hover / auto-import actions
  // We keep showing the frozen matchup after champ select ends (game in
  // progress), until League closes.
  const csInGame = !csActive && !!csFrozen && csState?.reason !== "no-client";
  const dispCs = csActive ? csState : (csInGame ? csFrozen : null); // what we display
  const detectedKey = dispCs ? (dispCs.championId || dispCs.championPickIntent) : 0;
  const detectedChamp = detectedKey ? champByKey(detectedKey) : null;
  const detectedRole = dispCs ? POS_ROLE[dispCs.assignedPosition] : null;
  // Prefer the client's assigned position; fall back to the role the app is
  // currently showing (what you're playing) so off-role / no-position games
  // still predict against the right lane.
  const csMyRole = detectedRole || currentRole
    || (detectedChamp?.roles ? Object.keys(detectedChamp.roles)[0] : null);
  const csAutoOppDd = dispCs
    ? opponentDd(dispCs.theirTeam, dispCs.assignedPosition, csMyRole)
    : null;
  // A manual pick overrides the guess everywhere the opponent is consumed:
  // the readout, the counter panel, and the enemy-team analysis below.
  const csOppDd = oppOverride || csAutoOppDd;
  // Bridge the opponent up to matchupFoe. Keyed on the display-name STRING, so
  // the 1.5s champ-select poll — which rebuilds dispCs every tick — does not
  // re-fire it. A manual pick from the opponent picker flows through here too.
  const csOppDisplay = csOppDd ? DD_TO_CHAMP[csOppDd]?.display || null : null;
  const inChampSelect = !!dispCs;
  // Outside champ select the header's "vs" picker names the opponent; inside
  // it, the Enemy team panel does (csOppDd), and the picker is a readout.
  const vsPickDisplay = vsPick ? DD_TO_CHAMP[vsPick]?.display || null : null;
  const foeDisplayNow = inChampSelect ? csOppDisplay : vsPickDisplay;
  useEffect(() => { setMatchupFoe(foeDisplayNow); }, [foeDisplayNow]);
  // The player's rank: read as soon as the League client is up (retried while it logs
  // in), and again at each champ select. A failed read keeps the last bracket.
  const leagueUp = clientUp(csState);
  useEffect(() => {
    if (!leagueUp || !window.frge?.getRank) return;
    let live = true;
    readRank(() => window.frge.getRank(), { isLive: () => live })
      .then((tiers) => { if (live && tiers) setRankBracket(bracketForTiers(tiers).bracket); });
    return () => { live = false; };
  }, [leagueUp, inChampSelect]);
  useEffect(() => {
    if (!inChampSelect) setOppOverride(null);
    // Browsing a matchup must not decide what champ select shows or imports.
    else { setVsPick(null); setPageTab("build"); }
  }, [inChampSelect]);
  // A known opponent opens the matchup's own build, picked while browsing or read from
  // champ select; without one it goes back to the main build. Another build picked by hand
  // stays until the opponent changes. Runs after the reset on a champion or role change (above).
  const hasOptimal = !!laneTeam;
  useEffect(() => {
    setAltBuildIdx((i) => (foeDisplayNow && hasOptimal ? LANE_TEAM_IDX : !foeDisplayNow && i === LANE_TEAM_IDX ? -1 : i));
  }, [foeDisplayNow, hasOptimal, champ.id, currentRole, LANE_TEAM_IDX]);
  // In game the app shows only the imported build (InGameView); "Full guide"
  // opts out until the next game.
  const [inGameGuide, setInGameGuide] = useState(false);
  useEffect(() => { if (!csInGame) setInGameGuide(false); }, [csInGame]);
  const inGameViewOn = isDesktop && csInGame && !inGameGuide && view === "build";
  // The long guide page under the overlay keeps its own scrollbar, which steals
  // width from the docked view; lock it while the in-game view is up.
  useEffect(() => {
    if (!inGameViewOn) return;
    const el = document.documentElement, prev = el.style.overflow;
    el.style.overflow = "hidden";
    return () => { el.style.overflow = prev; };
  }, [inGameViewOn]);
  // Are any enemies locked in yet? (distinguishes "no data" from "broke")
  const csEnemiesLocked = !!dispCs
    && (dispCs.theirTeam || []).some((p) => p.championId > 0);
  const csOppChamp = csOppDd ? DD_TO_CHAMP[csOppDd] : null;
  // Champions you can't pick now: banned, locked by another player, or hovered by a teammate
  // (your own hover stays available). Your pool, Counters and Best vs their comp skip them
  // (2026-11-23: the pool suggested Volibear after a teammate took him and Mordekaiser was banned).
  const csUnavailable = new Set();
  if (dispCs) {
    for (const id of dispCs.bannedChampionIds || []) if (KEY_TO_DD[id]) csUnavailable.add(KEY_TO_DD[id]);
    const mine = new Set((dispCs.myTeam || []).map((p) => p.cellId));
    for (const p of [...(dispCs.myTeam || []), ...(dispCs.theirTeam || [])]) {
      if (p.cellId === dispCs.localCellId) continue;
      const id = p.championId || (mine.has(p.cellId) ? p.championPickIntent : 0);
      if (id && KEY_TO_DD[id]) csUnavailable.add(KEY_TO_DD[id]);
    }
  }
  const csOppClass = csOppDd ? classOf(csOppDd) : null;
  // Full enemy-team readout: damage split, threat flags, the lane opponent highlighted
  // (the one hovered/locked in client, else the one selected in the app).
  const csEnemyAnalysis = dispCs && csEnemiesLocked
    ? analyzeEnemyTeam(dispCs.theirTeam, KEY_TO_DD, POS_ROLE,
        detectedChamp?.dd || champ.dd, csOppDd)
    : null;
  // ── The game plan (gamePlan.js) ─────────────────────────────────────────
  // ONE recommendation ordered by phase: the lane answers to the opponent
  // first, the team's answers as the mid and late layer, shaped by the
  // Ahead / Even-Behind switch. It replaces the old matchup strip and the
  // Enemy team panel's "Consider" chips, and the export builds the same plan.
  // Rune swaps are computed against the live page, so once applied they no
  // longer match and the strip shows a confirmation instead.
  const planEnemies = csEnemyAnalysis ? csEnemyAnalysis.members.map((m) => m.dd) : [];
  const plan = (foeChamp || planEnemies.length >= 2) ? gamePlan({
    champ, roleName: currentRole,
    roleData: withAlt(activeChampRole, activeAlt),
    enemyClass: openClass, mode: buildMode, foe: foeChamp, enemies: planEnemies, page: runeSel,
    curated: !!appliedMatchup,          // a hand-written matchup page already applied
  }) : null;
  const planLane = plan?.lane || null;  // the lane opponent's chips and rune swaps
  // Champ select imports the FRGE-Optimal build by itself (data/champSelectImport.js). The
  // pause lets the opponent's rune page settle and a burst of locks count once.
  const autoImportKey = matchupImportKey({ live: isDesktop && csActive, follow: csSync, busy: applyState === "sending",
    forged: forgeHasItems, optimal: activeAlt?.tag === "laneTeam", champDd: champ.dd, myDd: detectedChamp?.dd || null,
    role: currentRole, foeDd: foeChamp?.dd || null, bracket: rankBracket, enemies: planEnemies });
  const sendNowRef = useRef(null);
  const autoKeyRef = useRef(null);
  useEffect(() => { sendNowRef.current = () => sendToLeague(null, planEnemies); });
  useEffect(() => { if (!csActive) autoKeyRef.current = null; }, [csActive]);
  useEffect(() => {
    if (!autoImportKey || autoImportKey === autoKeyRef.current) return;
    const t = setTimeout(() => { autoKeyRef.current = autoImportKey; sendNowRef.current(); }, 800);
    return () => clearTimeout(t);
  }, [autoImportKey]);
  const csStatus = !csState ? "Connecting to client…"
    : csState.active ? "In champ select"
    : csInGame ? "In game"
    : csState.reason === "no-client" ? "League client not detected"
    : csState.reason === "not-in-select" ? "Waiting for champ select"
    : "Client idle";
  // The build page shows exactly what the Import button sends: the same
  // buildExport() call with the same arguments as sendToLeague().
  const shownExp = buildExport(champ, forgeHasItems ? forgeRoleEff : currentRole, openClass, activeAlt,
    runeSel, forgeHasItems ? forgeItems : null, foeChamp, { mode: buildMode, enemies: planEnemies });
  const itemNameOf = (id) => itemNames[id] || "";

  // ── Forge per-champion skin theme (palette sampled from the skin splash) ──
  // skinThemeOf() is one FIXED palette per champion, but the Forge theme rolls a
  // random skin for the splash — so the accents used to belong to a different
  // skin than the art on screen. The bundled palette is now only the instant
  // fallback: the real one is sampled from the splash actually displayed.
  const activeSkin = frgeTheme === "forge" ? skinThemeOf(champ.dd) : null;
  const splashUrl = activeSkin ? `${SPLASH_CDN}/${champ.dd}_${skinRoll}.jpg` : null;
  const [sampled, setSampled] = useState(null);
  useEffect(() => {
    if (!splashUrl) { setSampled(null); return; }
    let cancelled = false;
    setSampled(null);                       // fall back while the sample is in flight
    samplePaletteFromUrl(splashUrl).then((p) => { if (!cancelled) setSampled(p); });
    return () => { cancelled = true; };
  }, [splashUrl]);

  const skinP = sampled?.m || activeSkin?.m || "#FF6B35";   // primary
  const skinH = sampled?.h || activeSkin?.h || "#FFB347";   // highlight
  const skinA = sampled?.a || activeSkin?.a || "#D4AF37";   // accent
  // Colour option C: the champion's colour, made readable on the dark cards.
  const colours = champColours(skinP);
  // Escape closes the build page's popovers (the vs picker, the rune editor, the menu).
  useEffect(() => {
    if (!vsOpen && !runeEditorOpen && !menuOpen) return;
    const onKey = (e) => { if (e.key === "Escape") { setVsOpen(false); setRuneEditorOpen(false); setMenuOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [vsOpen, runeEditorOpen, menuOpen]);
  const clientLive = isDesktop && !!csState && (csState.active || csInGame); // League client connected
  // Fixed skin-splash backdrop for the champion-specific full-page tabs (How to
  // Play / Counter Picker), so the champion's art shows behind them too. Stays
  // put while the tab scrolls; scrimmed for readability. Forge theme only.
  const skinFixedLayer = (opacity = 0.28) => activeSkin ? (
    <div aria-hidden="true" style={{ position:"fixed", inset:0, zIndex:0, pointerEvents:"none", overflow:"hidden" }}>
      <img key={`${champ.dd}-${skinRoll}`} src={`${SPLASH_CDN}/${champ.dd}_${skinRoll}.jpg`}
        onError={(e) => { const fb = `${DD_SKINS}/${activeSkin.splash}.jpg`; if (!e.currentTarget.src.endsWith(`${activeSkin.splash}.jpg`)) e.currentTarget.src = fb; }}
        alt="" style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover", objectPosition:"center 18%", opacity, filter:"saturate(1.12)" }}/>
      <div style={{ position:"absolute", inset:0, background:"linear-gradient(180deg, rgba(16,15,17,.6) 0%, rgba(16,15,17,.76) 55%, rgba(16,15,17,.88) 100%)" }}/>
      <div style={{ position:"absolute", inset:0, background:`radial-gradient(1200px 700px at 50% 0%, ${skinP}22 0%, transparent 60%)` }}/>
    </div>
  ) : null;

  // ── Top bar pieces ───────────────────────────────────────────────────────
  const navLinks = [
    { id:"forge",   label:"Build Forge",    on:forgeOpen,          act:() => setForgeOpen(true) },
    { id:"howto",   label:"How to play",    on:view === "howto",   act:() => setView("howto") },
    ...(laneRates.length ? [{ id:"counter", label:"Counters", on:view === "build" && pageTab === "counters",
      act:() => { setView("build"); setPageTab("counters"); } }] : []),
    { id:"draft",   label:"Draft coach",    on:view === "draft",   act:() => setView("draft") },
    { id:"tiers",   label:"Tier list",      on:view === "tiers",   act:() => setView("tiers") },
    { id:"jungle",  label:"Jungle coach",   on:jungleOpen,         act:() => { setView("build"); setJungleOpen(true); } },
  ];
  // Ctrl+K command menu: every champion per lane, plus the pages above and Settings
  const commandPages = [
    ...navLinks.map((n) => ({ ...n, words: { forge: "items custom edit", howto: "guide tips combos",
      counter: "counters matchups bans", draft: "champ select picks bans", tiers: "tiers meta", jungle: "clear pathing" }[n.id] })),
    { id:"settings", label:"Settings", words:"options preferences startup updates", act:() => setSettingsOpen(true) },
  ];
  // A search starts over: the champion's own build, no opponent.
  const pickFromMenu = (c, lane) => {
    pickChamp(c);
    if (lane && c.roles?.[lane]) setActiveRole(lane);
    setVsPick(null);
    setPageTab("build");
    setView("build");
  };
  const barBtn = (on = false) => ({ border:0, background:"transparent", color: on ? T.text : T.muted,
    font:`500 13px ${T.font}`, cursor:"pointer", padding:"6px 2px", whiteSpace:"nowrap" });

  // ────────────────────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight:"100vh",
      position:"relative",
      isolation:"isolate",
      "--skin-primary": skinP,
      "--skin-hi": skinH,
      "--skin-accent": skinA,
      background: T.ground,
      fontFamily: T.font,
      color: T.text,
      }}>

      {/* Per-champion skin splash — a FIXED, full-screen backdrop that stays put
          as the app scrolls. A random splash-bearing skin is pulled from the CDN
          for variety; on error it falls back to the bundled base splash
          (offline-safe). Under a flat neutral scrim, as in the redesign mock, so
          it never obscures the build. */}
      {activeSkin && (
        <div aria-hidden="true" style={{
          position:"fixed", inset:0, zIndex:-1, pointerEvents:"none", overflow:"hidden" }}>
          <img
            key={`${champ.dd}-${skinRoll}`}
            src={`${SPLASH_CDN}/${champ.dd}_${skinRoll}.jpg`}
            onError={(e) => {
              const fb = `${DD_SKINS}/${activeSkin.splash}.jpg`;
              if (!e.currentTarget.src.endsWith(`${activeSkin.splash}.jpg`)) e.currentTarget.src = fb;
            }}
            alt=""
            style={{ position:"absolute", inset:0, width:"100%", height:"100%",
              objectFit:"cover", objectPosition:"70% 20%" }}/>
          <div style={{ position:"absolute", inset:0, background:"rgba(27,27,30,.84)" }}/>
        </div>
      )}

      {/* ── TOP BAR — wordmark · sections · search · client status · settings ── */}
      <header style={{ height:"48px", display:"flex", alignItems:"center", gap: wideL ? "28px" : "16px",
        maxWidth:"1920px", margin:"0 auto", padding:`0 ${gutter}px`, position:"relative", zIndex:70,
        boxSizing:"border-box" }}>
        <span style={{ fontFamily:T.display, fontWeight:800, fontSize:"18px", letterSpacing:"-.01em",
          color:T.text, whiteSpace:"nowrap" }}>FRGE<span style={{ color:T.gold }}>.GG</span></span>
        {wideL && (
          <nav aria-label="Main" style={{ display:"flex", gap:"22px" }}>
            {navLinks.map((n) => (
              <button key={n.id} type="button" onClick={n.act} aria-current={n.on ? "page" : undefined}
                style={{ border:0, background:"none", padding:0, font:`500 14px ${T.font}`, cursor:"pointer",
                  whiteSpace:"nowrap", color: n.on ? T.text : T.muted }}>{n.label}</button>
            ))}
          </nav>
        )}
        <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap: L === "narrow" ? "12px" : "16px",
          color:T.muted, fontSize:"13px", minWidth:0 }}>
          <button type="button" onClick={() => setCmdOpen(true)} title="Find a champion, a matchup or a page"
            style={{ ...barBtn(), display:"flex", alignItems:"center", justifyContent:"space-between", gap:"12px",
              ...(L === "narrow" ? {} : { width: wideL ? "260px" : "180px", height:"34px", padding:"0 10px 0 14px",
                background:T.surface, border:`1px solid ${T.rule}`, borderRadius:"10px", boxSizing:"border-box" }) }}>
            {wideL ? "Search champion" : "Search"}
            {L !== "narrow" && <span style={{ display:"flex", gap:"3px" }}><Kbd>Ctrl</Kbd><Kbd>K</Kbd></span>}
          </button>
          {isDesktop && (
            <span title={csStatus} style={{ display:"flex", alignItems:"center", gap:"8px", whiteSpace:"nowrap" }}>
              <i style={{ width:"8px", height:"8px", borderRadius:"50%", flex:"none",
                background: clientLive ? T.live : T.faint }} />
              {(wideL || (clientLive && L === "docked")) && <span>{csStatus}</span>}
            </span>
          )}
          {/* update pill (desktop, only when an update exists) */}
          {isDesktop && update && ["available","downloading","downloaded"].includes(update.state) && (
            <button type="button" onClick={onUpdateAction} disabled={update.state === "downloading"}
              title={update.state === "available" ? "Download the update" : update.state === "downloading" ? "Downloading" : "Restart to finish updating"}
              style={{ height:"32px", borderRadius:"999px", padding:"0 14px", border:0, whiteSpace:"nowrap",
                cursor: update.state === "downloading" ? "default" : "pointer", font:`600 13px ${T.font}`,
                background: update.state === "downloaded" ? colours.primary : T.raised,
                color: update.state === "downloaded" ? colours.ink : T.text }}>
              {update.state === "available" && <>Update{update.version ? ` v${shownVersion(update.version)}` : ""}</>}
              {update.state === "downloading" && <>Downloading {update.percent ?? 0}%</>}
              {update.state === "downloaded" && <>Restart to update</>}
            </button>
          )}
          <button type="button" onClick={() => setSettingsOpen(v => !v)} aria-expanded={settingsOpen}
            style={barBtn(settingsOpen)}>Settings</button>
          {view === "build" && !inGameViewOn && (
            <FeedbackBubble S={S} appVersion={appVersion} patch={GAME_PATCH} champ={champ?.display} role={currentRole}
              inline buttonStyle={barBtn()} />
          )}
          {!wideL && (
            <button type="button" onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen}
              style={barBtn(menuOpen)}>Menu</button>
          )}
        </div>
        {menuOpen && !wideL && (
          <>
            <div onClick={() => setMenuOpen(false)} style={{ position:"fixed", inset:0, zIndex:69 }} />
            <nav aria-label="Main" style={{ position:"absolute", top:"44px", right:`${gutter}px`, zIndex:71,
              background:T.raised, borderRadius:"12px", padding:"6px", display:"flex", flexDirection:"column",
              minWidth:"200px", boxShadow:"0 12px 32px rgba(0,0,0,.5)" }}>
              {navLinks.map((n) => (
                <button key={n.id} type="button" onClick={() => { setMenuOpen(false); n.act(); }}
                  style={{ border:0, background:"none", textAlign:"left", padding:"9px 12px", borderRadius:"8px",
                    font:`500 14px ${T.font}`, cursor:"pointer", color: n.on ? T.text : T.muted }}>{n.label}</button>
              ))}
            </nav>
          </>
        )}
      </header>

      {cmdOpen && (
        <CommandMenu entries={commandEntries(CHAMPS, commandPages)} current={champ.id} champImg={champImg}
          onChamp={pickFromMenu} onClose={() => setCmdOpen(false)} />
      )}

      {/* ── TIER LIST — full-page overlay ── */}
      {view === "tiers" && (
        <div style={{ position:"fixed", inset:0, zIndex:120, overflowY:"auto",
          background:"radial-gradient(ellipse at 15% 5%,#2A2F38 0%,#1B1B1E 55%,#161618 100%)" }}>
          <TierList S={S} champImg={champImg} onClose={() => setView("build")}
            onPick={(name) => {
              const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
              const c = CHAMPS.find(x => x.display === name || x.dd === toDDKey(name) || norm(x.display) === norm(name));
              if (c) pickChamp(c);
              setView("build");
            }} />
        </div>
      )}

      {/* ── DRAFT COACH — the enemy comp as a whole ── */}
      {view === "draft" && (
        <div style={{ position:"fixed", inset:0, zIndex:120, overflowY:"auto",
          background: frgeTheme === "forge" ? "#121013" : "radial-gradient(ellipse at 15% 5%,#2A2F38 0%,#1B1B1E 55%,#161618 100%)" }}>
          {frgeTheme === "forge" && skinFixedLayer(0.24)}
          <div style={{ position:"relative", zIndex:1 }}>
            <DraftCoach champ={champ} role={currentRole} champImg={champImg} S={S}
              liveEnemies={liveEnemies} isLive={csActive && liveEnemies.length > 0}
              laneFoe={csOppChamp || foeChamp}
              bans={banNames}
              replacements={activeChampRole?.replacements || champ.replacements || []}
              synergies={activeChampRole?.synergies || champ.synergies || synergiesFor(champ.dd, champ.display, currentRole) || []}
              onBan={isDesktop ? banHover : null}
              onClose={() => setView("build")}
              onPick={(c) => { pickChamp(c); setView("build"); }} />
          </div>
        </div>
      )}

      {/* ── HOW TO PLAY — deep champion guide ── */}
      {view === "howto" && (
        <div style={{ position:"fixed", inset:0, zIndex:120, overflowY:"auto",
          background: frgeTheme === "forge" ? "#121013" : "radial-gradient(ellipse at 15% 5%,#2A2F38 0%,#1B1B1E 55%,#161618 100%)" }}>
          {frgeTheme === "forge" && skinFixedLayer(0.24)}
          <div style={{ position:"relative", zIndex:1 }}>
            <HowToPlay champ={champ} role={currentRole} activeChampRole={activeChampRole} bans={banNames}
              buildCorePath={buildCorePath} buildCoreNote={buildCoreNote} buildSideItems={buildSideItems}
              activeAlt={activeAlt} classes={CLASSES} startClass={openClass}
              runeInfo={recommendedRunes} champImg={champImg} itemImg={itemImg} itemMap={itemMap} S={S}
              onClose={() => setView("build")} />
          </div>
        </div>
      )}

      {/* ── IN GAME — only the build that went into the client ── */}
      {inGameViewOn && (() => {
        // The import must be for the champion actually in this game; anything
        // else falls back to the app's current build, and the view says so.
        const imp = lastImport && detectedChamp && lastImport.champDd === detectedChamp.dd ? lastImport : null;
        const igChamp = imp ? (CHAMPS.find((c) => c.dd === imp.champDd) || champ) : champ;
        const igRole = imp ? imp.role : currentRole;
        const igRoleData = igChamp.roles ? (igChamp.roles[igRole] || Object.values(igChamp.roles)[0]) : igChamp;
        // A changed opponent brings that matchup's items and skills; the runes are locked in.
        const follows = followsOpponentInGame({ imp, champDd: champ.dd, role: currentRole, opponent: csOppChamp?.display || null,
          buildFoe: foeChamp?.display || null, optimal: activeAlt?.tag === "laneTeam" });
        const igAlt = imp && !follows ? imp.alt : activeAlt;
        const igExp = imp && !follows ? imp.exp : buildExport(champ, currentRole, openClass, activeAlt, imp ? imp.runes : runeSel, null, foeChamp,
          { mode: buildMode, enemies: planEnemies });
        const staleFoe = imp && csOppChamp && imp.foe !== csOppChamp.display ? csOppChamp.display : null;
        // Colour option C for the champion in this game (the app's champion
        // almost always; the bundled palette when the import was another one).
        const igColours = igChamp.dd === champ.dd ? colours : champColours(skinThemeOf(igChamp.dd)?.m);
        return (
          <div style={{ position:"fixed", inset:0, zIndex:110, overflowY:"auto", background:T.ground }}>
            {activeSkin && igChamp.dd === champ.dd && (
              <div aria-hidden="true" style={{ position:"fixed", inset:0, zIndex:0, pointerEvents:"none", overflow:"hidden" }}>
                <img key={`${champ.dd}-${skinRoll}`} src={`${SPLASH_CDN}/${champ.dd}_${skinRoll}.jpg`}
                  onError={(e) => { const fb = `${DD_SKINS}/${activeSkin.splash}.jpg`; if (!e.currentTarget.src.endsWith(`${activeSkin.splash}.jpg`)) e.currentTarget.src = fb; }}
                  alt="" style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover", objectPosition:"70% 20%" }}/>
                <div style={{ position:"absolute", inset:0, background:"rgba(27,27,30,.84)" }}/>
              </div>
            )}
            <div style={{ position:"relative", zIndex:1 }}>
              <InGameView champ={igChamp} roleName={igRole} alt={igAlt}
                foe={csOppChamp} foeClass={csOppClass}
                enemies={(csEnemyAnalysis?.members || []).map((m) => DD_TO_CHAMP[m.dd]).filter(Boolean)}
                foeManual={!!oppOverride} onFoe={setOppOverride}
                exp={igExp} runes={imp ? imp.runes : runeSel}
                imported={!!imp} follows={follows} staleFoe={staleFoe} importedFoe={imp?.foe || null}
                itemName={(id) => itemNames[id] || ""}
                runeSrc={(n) => runeImg(n, runeMap)} spellSrc={(n) => spellImg(n, spellMap)}
                champImg={champImg} colours={igColours}
                skills={{ max: skillOrderOf(igChamp.dd, igRoleData, igAlt),
                  seq: skillSequenceOf(igChamp.dd, igRoleData, igAlt), noUlt: NO_ULT.has(igChamp.dd) }}
                spells={(imp ? imp.alt : activeAlt)?.spells || spellsFor(igChamp.dd, igRole)}
                width={winW}
                feedback={
                  <FeedbackBubble S={S} appVersion={appVersion} patch={GAME_PATCH} champ={igChamp.display} role={igRole}
                    inline buttonStyle={{ border:0, background:"transparent", color:T.muted, font:`500 13px ${T.font}`,
                      cursor:"pointer", padding:"6px 2px", whiteSpace:"nowrap" }} />
                }
                onShowGuide={() => setInGameGuide(true)} />
            </div>
          </div>
        );
      })()}

      {/* ── JUNGLE COACH — right-edge tab that slides out a drawer ── */}
      {view === "build" && currentRole === "Jungle" && !jungleOpen && (
        <button onClick={() => setJungleOpen(true)} title="Open the jungle coach: clear route and macro tips"
          style={{ position:"fixed", right:0, top:"50%", transform:"translateY(-50%)", zIndex:60,
            padding:"14px 8px", borderRadius:"11px 0 0 11px", cursor:"pointer",
            display:"flex", flexDirection:"column", alignItems:"center", gap:"8px",
            color:colours.ink, background:colours.primary, border:0 }}>
          <img src={roleIcon("Jungle")} alt="" draggable={false}
            style={{ width:"22px", height:"22px", filter: colours.ink === T.ground ? "brightness(0)" : "brightness(0) invert(1)", opacity:.85 }} />
          <span style={{ writingMode:"vertical-rl", textOrientation:"mixed",
            fontSize:"13px", fontWeight:600 }}>Jungle</span>
        </button>
      )}
      {/* Mounted for the Jungle role (so it keeps its slide-in) or when opened
          from the top bar; off-canvas it was still in every page's DOM. */}
      {view === "build" && (currentRole === "Jungle" || jungleOpen) && (
        <JunglePanel S={S} champDd={champ.dd} champName={champ.display}
          open={jungleOpen} onClose={() => setJungleOpen(false)} />
      )}

      {/* ── SETTINGS popout (the gear + update pill now live in the top nav) ── */}
      {settingsOpen && (
        <>
          <div onClick={() => setSettingsOpen(false)}
            style={{ position:"fixed", inset:0, zIndex:59, background:"rgba(0,0,0,.35)" }} />
          <div role="dialog" aria-label="Settings" style={{
            position:"fixed", top:"54px", right:"14px", zIndex:61, width:"324px",
            maxHeight:"min(82vh, 660px)", display:"flex", flexDirection:"column",
            background:"rgba(24,24,28,.98)", border:`1px solid rgba(212,175,55,.3)`,
            borderRadius:"12px", boxShadow:"0 18px 50px rgba(0,0,0,.6)", overflow:"hidden",
          }}>
            {/* header */}
            <div style={{ display:"flex", alignItems:"center", padding:"14px 16px 10px" }}>
              <span style={{ fontSize:"11px", letterSpacing:"3px", color:S.goldDim,
                textTransform:"uppercase" }}>Settings</span>
              <button onClick={() => setSettingsOpen(false)} aria-label="Close"
                style={{ marginLeft:"auto", background:"none", border:"none", cursor:"pointer",
                  color:"#9aa0a6", fontSize:"15px", lineHeight:1 }}>✕</button>
            </div>

            {/* tab bar */}
            <div style={{ display:"flex", gap:"2px", padding:"0 10px",
              borderBottom:"1px solid rgba(255,255,255,.07)" }}>
              {SETTINGS_TABS.map(t => {
                const on = settingsTab === t.id;
                return (
                  <button key={t.id} onClick={() => setSettingsTab(t.id)} aria-pressed={on}
                    className="frge-pill"
                    style={{ flex:1, cursor:"pointer", background:"none", border:"none",
                      borderBottom:`2px solid ${on ? S.orange : "transparent"}`,
                      color: on ? "#e7e2d4" : "#8a9096", fontSize:"10.5px",
                      fontWeight: on ? "bold" : "normal", padding:"7px 2px 8px",
                      letterSpacing:".2px" }}>
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* tab content */}
            <div style={{ padding:"14px 16px 16px", overflowY:"auto" }}>

              {/* The Display tab (theme picker) is hidden while Forge is the only look. */}

              {/* ── GENERAL ── */}
              {/* The startup champion (it was a star beside the name; the
                  redesign's header has no room for an unapproved icon). */}
              {settingsTab === "general" && settingToggle({
                label:`Open on ${champ.display}`, on: favId === champ.id, onClick: () => toggleFav(champ),
                desc: favId && favId !== champ.id
                  ? `Opens on ${CHAMPS.find((c) => c.id === favId)?.display || favId} now.`
                  : "The app starts on this champion." })}
              {settingsTab === "general" && (
                isDesktop ? (
                  <>
                    {settingToggle({ label:"Launch on startup", on:startupOn, onClick:toggleStartup,
                      desc:"Start with Windows, minimised to the tray. Opens beside League when it launches." })}
                    <div style={{ fontSize:"9px", letterSpacing:"2px", color:S.goldDim,
                      textTransform:"uppercase", margin:"14px 0 8px" }}>Champ select</div>
                    {settingToggle({ label:"Auto-sync", on:csSync, onClick:() => setCsSync(v => !v),
                      desc:"Follow the champion you hover / lock and auto-match the enemy laner." })}
                    {settingToggle({ label:"Pre-hover", on:preHoverOn, onClick:() => setPreHoverOn(v => !v),
                      desc:"Hover your last pick for your role (or the selected champion) when champ select opens, then import its build." })}
                    {ROLE_ORDER.some((r) => roleChamps[r]) && (
                      <>
                        <div style={{ fontSize:"9px", letterSpacing:"2px", color:S.goldDim,
                          textTransform:"uppercase", margin:"14px 0 8px" }}>Last pick per role</div>
                        {ROLE_ORDER.filter((r) => roleChamps[r]).map((r) => (
                          <div key={r} style={{ display:"flex", alignItems:"center", gap:"10px",
                            padding:"5px 2px", fontSize:"12px", color:"#e7e2d4" }}>
                            <span style={{ width:"58px", color:"#8a9096" }}>{r}</span>
                            <span style={{ flex:1, minWidth:0 }}>
                              {CHAMPS.find((c) => c.id === roleChamps[r])?.display}
                            </span>
                            <button type="button" onClick={() => forgetRoleChamp(r)} className="frge-pill"
                              aria-label={`Clear ${r}`}
                              style={{ cursor:"pointer", borderRadius:"20px", padding:"3px 10px",
                                fontSize:"10.5px", background:"none", color:"#c9c3b3",
                                border:"1px solid rgba(255,255,255,.15)" }}>Clear</button>
                          </div>
                        ))}
                      </>
                    )}

                    <div style={{ fontSize:"9px", letterSpacing:"2px", color:S.goldDim,
                      textTransform:"uppercase", margin:"14px 0 8px" }}>Updates</div>
                    <div style={{ display:"flex", alignItems:"center", gap:"10px",
                      background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.08)",
                      borderRadius:"9px", padding:"9px 11px" }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:"12px", fontWeight:"bold", color:"#e7e2d4" }}>
                          FRGE.GG{appVersion ? ` v${appVersion}` : ""}
                        </div>
                        <div style={{ fontSize:"10px", color:"#8a9096" }}>{updateStatusText}</div>
                      </div>
                      {update?.state === "downloaded" ? (
                        <button onClick={() => window.frge?.installUpdate?.()} className="frge-pill"
                          style={{ cursor:"pointer", whiteSpace:"nowrap", borderRadius:"20px",
                            padding:"5px 12px", fontSize:"11px", fontWeight:"bold",
                            border:`1px solid ${S.orange}`, background:S.orange, color:"#151517" }}>
                          Restart
                        </button>
                      ) : (
                        <button
                          onClick={() => update?.state === "available" ? window.frge?.downloadUpdate?.() : window.frge?.checkUpdate?.()}
                          disabled={update?.state === "checking" || update?.state === "downloading"}
                          className="frge-pill"
                          style={{ cursor:"pointer", whiteSpace:"nowrap", borderRadius:"20px",
                            padding:"5px 12px", fontSize:"11px", fontWeight:"bold",
                            border:`1px solid ${update?.state === "available" ? S.orange : "rgba(255,255,255,.18)"}`,
                            background: update?.state === "available" ? "rgba(249,115,22,.16)" : "rgba(255,255,255,.04)",
                            color: update?.state === "available" ? S.orange : "#c7ccd1",
                            opacity: (update?.state === "checking" || update?.state === "downloading") ? 0.6 : 1 }}>
                          {update?.state === "available" ? "Download" : "Check"}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize:"11px", color:"#8a9096", lineHeight:1.6, padding:"6px 2px" }}>
                    Startup, tray and champ-select options live in the{" "}
                    <b style={{ color:"#c7ccd1" }}>desktop app</b> — it syncs builds straight into the
                    League client.
                  </div>
                )
              )}

              {/* ── INTEGRATIONS ── */}
              {settingsTab === "integrations" && (
                <>
                  {/* League Client — live connection status */}
                  <div style={{ display:"flex", alignItems:"center", gap:"10px",
                    background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.08)",
                    borderRadius:"9px", padding:"9px 11px", marginBottom:"8px" }}>
                    <span style={{ width:"9px", height:"9px", borderRadius:"50%", flexShrink:0,
                      background: csActive ? "#4caf7d" : isDesktop ? "#D4AF37" : "#5c6a7a" }} />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:"12px", fontWeight:"bold", color:"#e7e2d4" }}>League Client</div>
                      <div style={{ fontSize:"10px", color:"#8a9096" }}>
                        {isDesktop ? csStatus : "Desktop app only"}
                      </div>
                    </div>
                  </div>
                  {/* Discord — planned */}
                  <div style={{ background:"rgba(88,101,242,.06)", border:"1px solid rgba(88,101,242,.25)",
                    borderRadius:"9px", padding:"9px 11px" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                      <span style={{ fontSize:"12px", fontWeight:"bold", color:"#c7ccd1" }}>Discord</span>
                      <span style={{ marginLeft:"auto", fontSize:"9px", color:"#8a9096",
                        letterSpacing:".5px" }}>PLANNED</span>
                    </div>
                    <div style={{ fontSize:"10.5px", color:"#8a9096", marginTop:"5px", lineHeight:1.5 }}>
                      Rich-presence status while you play, party-invite tools, and custom LoL quotes as your
                      status — under design.
                    </div>
                  </div>
                  <div style={{ fontSize:"9.5px", color:"rgba(200,204,209,.32)", marginTop:"12px",
                    lineHeight:1.5 }}>
                    Riot-account linking lives in the{" "}
                    <b style={{ color:"rgba(200,204,209,.5)" }}>Account</b> tab.
                  </div>
                </>
              )}

              {/* ── ACCOUNT ── */}
              {settingsTab === "account" && (
                <>
                  <div style={{ display:"flex", alignItems:"center", gap:"10px",
                    background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.08)",
                    borderRadius:"9px", padding:"9px 11px" }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:"12px", fontWeight:"bold", color:"#e7e2d4" }}>Guest</div>
                      <div style={{ fontSize:"10px", color:"#8a9096" }}>Not signed in</div>
                    </div>
                    <button onClick={() => setAcctInfo(v => !v)}
                      className="frge-pill" aria-expanded={acctInfo}
                      style={{ cursor:"pointer", whiteSpace:"nowrap", borderRadius:"20px",
                        padding:"5px 12px", fontSize:"11px", fontWeight:"bold",
                        border:`1px solid ${S.orange}aa`, background:`${S.orange}22`, color:S.orange }}>
                      Sign in / Sign up
                    </button>
                  </div>
                  {acctInfo && (
                    <div style={{ marginTop:"8px", padding:"9px 11px", borderRadius:"8px",
                      background:"rgba(249,115,22,.07)", border:"1px solid rgba(249,115,22,.2)",
                      fontSize:"11px", color:"#c7ccd1", lineHeight:1.55 }}>
                      <b style={{ color:S.gold }}>Coming soon.</b> You'll be able to <b>link your Riot
                      account</b>, sync your builds across devices, and opt into update emails — nothing
                      to sign into just yet. This is where it'll live.
                    </div>
                  )}
                  <div style={{ fontSize:"9.5px", color:"rgba(200,204,209,.32)", marginTop:"12px",
                    lineHeight:1.5 }}>
                    Real sign-in needs the FRGE backend + Riot Sign-On — see the roadmap.
                  </div>
                </>
              )}

            </div>
          </div>
        </>
      )}

      {/* ── AD: top banner (leaderboard) ── */}
      {showAds && (
        <div style={{ display:"flex", justifyContent:"center", padding:"8px 24px 0" }}>
          {adSlot("Advertisement", "min(970px, 92vw)", "90px")}
        </div>
      )}

      {/* ── CHAMP SELECT (desktop) ──────────────────────────────────────────
          The You-vs readout (display-only: the opponent is chosen in the Enemy
          team panel underneath, the one place it is set), "Import matchup
          build", the ban / replacement / synergy tiles while your pick is still
          open, and the Enemy team panel. The plan strip that used to sit here
          is gone: the item set card holds the same plan, so every item shows
          once on screen. The lane-counter picks moved to Draft Coach. The status
          sits in the top bar. */}
      {isDesktop && inChampSelect && (() => {
        const row = { display:"inline-flex", alignItems:"center", gap:"8px" };
        const portrait = (dd, size, ek, round = false) => {
          const src = champImg(dd);
          return (
            <span style={{ width:size, height:size, borderRadius: round ? "50%" : "6px", overflow:"hidden",
              background:T.raised, flex:"none", display:"block" }}>
              {src && !imgFail(ek)
                ? <img src={src} alt="" onError={() => onErr(ek)}
                    style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                : null}
            </span>
          );
        };
        const pillBtn = (on) => ({ border:0, borderRadius:"999px", padding:"6px 12px", cursor:"pointer",
          whiteSpace:"nowrap", font:`500 13px ${T.font}`, background: on ? colours.active : T.raised,
          color: on ? T.text : T.muted });
        // Draft tiles only while your pick is open: after you lock in they no
        // longer decide anything.
        const draftOpen = csActive && !dispCs.pickCompleted;
        const tiles = draftOpen ? [
          { label:"Ban", kind:"ban", names: banNames },
          { label:"If banned", kind:"pick", names: activeChampRole?.replacements || champ.replacements },
          { label:"Synergy", kind:"none", names: activeChampRole?.synergies || champ.synergies
            || synergiesFor(champ.dd, champ.display, currentRole) },
        ].filter((t) => t.names?.length) : [];
        return (
          <div style={{ maxWidth:"1920px", margin:"0 auto", padding:`0 ${gutter}px`, boxSizing:"border-box" }}>
            <div style={{ background:T.surface, borderRadius:T.radiusCard, padding:"8px 14px", display:"flex",
              flexWrap:"wrap", alignItems:"center", gap:"8px 16px", fontSize:"13px", lineHeight:"20px", color:T.muted }}>
              {/* Back from the full guide to the in-game view. */}
              {csInGame && inGameGuide && (
                <button type="button" onClick={() => setInGameGuide(false)}
                  title="Show only the build you imported for this game" style={pillBtn(false)}>
                  In-game view
                </button>
              )}
              {/* live matchup readout (persists in-game). Read-only: the opponent
                  is a guess (opponentDd() falls back to "first locked enemy"),
                  so it must be correctable: here in the Enemy team panel (the
                  user's call, 2026-10-21) and, once the game is running, in the
                  in-game view (2026-10-26). */}
              {detectedChamp ? (
                <span title="Change it in the Enemy team panel" style={{ ...row, flexWrap:"wrap", color:T.text }}>
                  {portrait(detectedChamp.dd, 24, `csme-${detectedChamp.dd}`)}
                  <b style={{ fontWeight:600 }}>{detectedChamp.display}</b>
                  {detectedRole && <span style={{ color:T.muted }}>{detectedRole}</span>}
                  <span style={{ color:T.muted }}>vs</span>
                  {csOppChamp ? (
                    <>
                      {portrait(csOppChamp.dd, 24, `csopp-${csOppChamp.dd}`)}
                      <b style={{ fontWeight:600 }}>{csOppChamp.display}</b>
                      <span style={{ color:T.muted }}>{oppOverride ? "Set by you" : "Auto"}</span>
                    </>
                  ) : (
                    <span style={{ color:T.muted }}>
                      {csEnemiesLocked ? "no clear opponent: pick one under Enemy team" : "waiting for enemy picks"}
                    </span>
                  )}
                </span>
              ) : csActive ? <span>Hover or lock a champion</span> : null}
              {/* One click to push the build for THIS opponent. Auto-import
                  fires once, at pre-hover, before the opponent has usually
                  locked, so without this the client keeps the generic build.
                  A button, not a second automatic import, so client-side edits
                  are never overwritten unprompted. */}
              {foeChamp && csActive && (
                <button type="button" onClick={() => sendToLeague(null, planEnemies)} disabled={applyState === "sending"}
                  title={`Import the rune page and item set for ${foeChamp.display} into the League client`}
                  style={{ ...pillBtn(!!applyState?.ok), color:T.text, cursor: applyState === "sending" ? "wait" : "pointer" }}>
                  {applyState === "sending" ? "Importing…"
                    : applyState?.ok ? "Matchup build imported"
                    : applyState && applyState.ok === false ? "Retry matchup import"
                    : "Import matchup build"}
                </button>
              )}
              {/* Recommended ban (worst matchup first), replacement and synergy. */}
              {tiles.map((tile) => (
                <span key={tile.kind} style={row}>
                  <span>{tile.label}</span>
                  {tile.names.map((name, idx) => {
                    const roster = CHAMPS.find((c) => c.display === name);
                    const clickable = tile.kind === "ban" || (tile.kind === "pick" && roster && roster !== champ);
                    const onClick = tile.kind === "ban" ? () => banHover(name)
                      : tile.kind === "pick" ? () => pickChamp(roster) : undefined;
                    const title = tile.kind === "ban"
                      ? `${name}: ${idx === 0 ? "priority ban, " : ""}click to pre-select in the ban phase`
                      : tile.kind === "pick" ? (roster ? `Play ${name}` : name) : name;
                    const ek = `cs-${tile.kind}-${name}`;
                    return clickable ? (
                      <button key={name} type="button" onClick={onClick} title={title}
                        style={{ border:0, padding:0, background:"none", cursor:"pointer", borderRadius:"6px", display:"block" }}>
                        {portrait(toDDKey(name), 28, ek)}
                      </button>
                    ) : <span key={name} title={title}>{portrait(toDDKey(name), 28, ek)}</span>;
                  })}
                </span>
              ))}
              {/* Your pool (the owner's personal pick check, 2026-11-23): which of his own
                  champions to play into this lane opponent, ranked by win rate in his
                  bracket (poolPick.js, data from helpers/gen-pool-matchups.mjs). Text, not a hover. */}
              {draftOpen && csOppDd && (() => {
                const pick = poolPick(csMyRole, csOppDd, csUnavailable);
                if (!pick) return null;
                const [best, ...others] = pick.ranked;
                const pct = (r) => `${r[pick.key]}%`;
                const nm = (r) => DD_TO_CHAMP[r.dd]?.display || r.dd;
                // Who to play (poolLead): none when the whole pool loses this lane, and then the
                // strip points at the Counters row below instead of naming a losing pick.
                const leadDds = poolLead(pick);
                const lead = leadDds.map((dd) => nm({ dd })).join(" or ");
                const hasCounters = laneCountersOf(csOppDd, csMyRole).some((r) => DD_TO_CHAMP[r.dd] && !csUnavailable.has(r.dd));
                // Champions with too few games in the bracket come last, marked (poolPick.js).
                const listed = leadDds.length ? others : pick.ranked;
                const rest = [...listed.map((r) => `${nm(r)} ${pct(r)}`), ...pick.thin.map((r) => !("rate" in r) ? `${nm(r)} ${pct(r)}, few games`
                  : r.rate == null ? `${nm(r)}, few games`
                  : `${nm(r)} ${r.rate}%${r.rateKey === pick.key ? "" : r.rateKey === "hwr" ? " Emerald+" : " Iron–Bronze"}, few games`)];
                return (
                  <div style={{ flexBasis:"100%", display:"flex", flexWrap:"wrap", alignItems:"center", gap:"6px 10px" }}>
                    <span>Your pool</span>
                    {[...pick.ranked, ...pick.thin].map((r) => DD_TO_CHAMP[r.dd] && (
                      <button key={r.dd} type="button" onClick={() => { const c = DD_TO_CHAMP[r.dd]; pickChamp(c); if (c.roles?.[csMyRole]) setActiveRole(csMyRole); }}
                        title={`Play ${nm(r)}`} aria-label={`Play ${nm(r)}`}
                        style={{ border:0, padding:0, background:"none", cursor:"pointer", borderRadius:"6px", display:"block",
                          opacity: leadDds.includes(r.dd) ? 1 : 0.55 }}>
                        {portrait(r.dd, 28, `cs-pool-${r.dd}`)}
                      </button>
                    ))}
                    <span style={{ color:T.text }}>
                      {leadDds.length ? (
                        <><b style={{ fontWeight:600 }}>Play {lead}</b>{`: ${pct(best)} vs ${csOppDisplay}`}</>
                      ) : (
                        <b style={{ fontWeight:600 }}>{`All lose vs ${csOppDisplay}`}</b>
                      )}
                      {rest.length ? ` (${rest.join("; ")})` : ""}
                      {leadDds.length > 1 ? ". Close: play your comfort pick" : ""}
                      {pick.fewGames ? `. Few games${pick.key === "hwr" ? " at your rank: Emerald+ rates" : ""}` : ""}
                      {!leadDds.length && hasCounters ? ". Pick a counter" : ""}
                    </span>
                  </div>
                );
              })()}
              {/* Counter picks into the lane opponent, from lolalytics' lane matchup
                  table (laneCounters.js, `npm run gen:counters`): the champions that
                  beat them most, measured against both champions' normal win rate.
                  Restored 2026-11-23: the 22 Oct redesign dropped the old "Lane
                  counter" row, which ranked by kit traits instead of real games. */}
              {draftOpen && csOppDd && (() => {
                const recs = laneCountersOf(csOppDd, csMyRole)
                  .filter((r) => DD_TO_CHAMP[r.dd] && !csUnavailable.has(r.dd)).slice(0, 5);
                if (!recs.length) return null;
                return (
                  <span style={row}>
                    <span>Counters</span>
                    {recs.map((r) => {
                      const rc = DD_TO_CHAMP[r.dd];
                      return (
                        <button key={r.dd} type="button" onClick={() => pickChamp(rc)}
                          title={`${rc.display}: ${r.wr}% vs ${csOppDisplay}`}
                          style={{ border:0, padding:0, background:"none", cursor:"pointer", borderRadius:"6px", display:"block" }}>
                          {portrait(r.dd, 28, `cs-ctr-${r.dd}`)}
                        </button>
                      );
                    })}
                  </span>
                );
              })()}
              {/* controls */}
              <span style={{ ...row, marginLeft:"auto", flexWrap:"wrap" }}>
                {csMsg && <span style={{ color:T.text }}>{csMsg}</span>}
                <button type="button" aria-pressed={preHoverOn} onClick={() => setPreHoverOn((v) => !v)}
                  title={`Hover ${champ.display} as soon as champ select opens, then import its build (skipped if banned)`}
                  style={pillBtn(preHoverOn)}>
                  {preHoverOn ? "Pre-hover on" : "Pre-hover off"}
                </button>
                <button type="button" aria-pressed={csSync} onClick={() => setCsSync((v) => !v)}
                  title="Follow the champion you hover or lock, and your lane opponent"
                  style={pillBtn(csSync)}>
                  {csSync ? "Auto-sync on" : "Auto-sync off"}
                </button>
              </span>
              {/* ── ENEMY TEAM — the one place the lane opponent is set ── */}
              {csEnemyAnalysis && (() => {
                const { members, split, flags } = csEnemyAnalysis;
                const dmg = [split.ad > 0 && `${split.ad} AD`, split.ap > 0 && `${split.ap} AP`,
                  split.mixed > 0 && `${split.mixed} hybrid`, split.tank > 0 && `${split.tank} tank`].filter(Boolean);
                // The threat flags read in line on a wide window; docked, they
                // ride on the damage split's tooltip so the panel stays one row.
                const flagText = flags.map((f) => f.label).join(" · ");
                return (
                  <div style={{ flexBasis:"100%", display:"flex", flexWrap:"wrap", alignItems:"center", gap:"8px 12px" }}>
                    <button type="button" aria-expanded={enemyPanelOpen} onClick={() => setEnemyPanelOpen((v) => !v)}
                      style={{ border:0, background:"none", padding:0, cursor:"pointer", color:T.text,
                        font:`600 13px ${T.font}`, whiteSpace:"nowrap" }}>
                      Enemy team {enemyPanelOpen ? "▾" : "▸"}
                    </button>
                    {dmg.length > 0 && (
                      <span title={wideL ? undefined : flagText || undefined} style={{ whiteSpace:"nowrap" }}>
                        {dmg.join(" · ")}{wideL && flagText ? ` · ${flagText}` : ""}
                      </span>
                    )}
                    {/* The team build: the game plan's answers to the whole enemy team
                        (gamePlan.js "team" items, plus boots changed for the team).
                        They also sit in the item timeline as blue rings, which read as
                        "gone" after the redesign, so they are named here too. */}
                    {(() => {
                      const teamItems = (plan?.phases || []).flatMap((p) => p.items)
                        .filter((e) => e.tag === "team" || e.by === "team" || e.teamNote);
                      if (!teamItems.length) return null;
                      // Each answer with its reason as text, not a hover (the owner, 2026-11-23).
                      return (
                        <div style={{ flexBasis:"100%", display:"flex", flexWrap:"wrap", alignItems:"center", gap:"6px 16px" }}>
                          <span>Vs their team</span>
                          {teamItems.map((e) => {
                            const src = itemImg(e.name, itemMap);
                            return (
                              <span key={e.name} style={{ ...row, gap:"6px" }}>
                                {/* Architecture rule 3: never <img src={null}>. */}
                                {src && <img src={src} alt="" style={{ width:"24px", height:"24px", borderRadius:"4px" }} />}
                                <span><b style={{ fontWeight:600, color:T.text }}>{e.name}</b>{e.why ? `: ${e.why}` : ""}</span>
                              </span>
                            );
                          })}
                        </div>
                      );
                    })()}
                    {/* Best pick into the whole enemy comp (kit traits, counterPicker.js),
                        while your pick is open. Restored 2026-11-23 with the counters. */}
                    {draftOpen && members.length >= 2 && (() => {
                      const cand = CHAMPS.filter((c) => Object.keys(c.roles || {}).includes(csMyRole) && !csUnavailable.has(c.dd))
                        .map((c) => c.dd);
                      const recs = bestCountersVsComp(members.map((m) => m.dd), cand).filter((r) => r.score > 0).slice(0, 5);
                      if (!recs.length) return null;
                      const fmt = (h) => Object.entries(h || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
                        .map(([t, n]) => `${n}× ${THREAT_LABEL[t]}`).join(", ");
                      return (
                        <span style={row}>
                          <span>Best vs their comp</span>
                          {recs.map((r) => {
                            const rc = DD_TO_CHAMP[r.dd];
                            if (!rc) return null;
                            return (
                              <button key={r.dd} type="button" onClick={() => pickChamp(rc)}
                                title={`${rc.display}: handles ${fmt(r.handles) || "their kit"}`}
                                style={{ border:0, padding:0, background:"none", cursor:"pointer", borderRadius:"6px", display:"block" }}>
                                {portrait(r.dd, 24, `cs-comp-${r.dd}`)}
                              </button>
                            );
                          })}
                        </span>
                      );
                    })()}
                    {enemyPanelOpen && members.map((m, i) => {
                      const name = DD_TO_CHAMP[m.dd]?.display || m.dd;
                      const ek = `enemy-${m.dd}-${i}`;
                      return (
                        <EnemyChip key={ek} name={name} face={portrait(m.dd, 24, ek, true)} on={m.isOpp}
                          onPick={() => setOppOverride(m.dd)} colours={colours} />
                      );
                    })}
                    {oppOverride && (
                      <button type="button" onClick={() => setOppOverride(null)} style={pillBtn(false)}>
                        Back to auto-detect
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })()}


      {/* ── FLOATING CHAMPION PICKER MODAL ── */}
      {showPicker && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setShowPicker(false)}
            style={{
              position:"fixed", inset:0, zIndex:999,
              background:"rgba(0,0,0,.72)",
              backdropFilter:"blur(4px)",
            }}
          />

          {/* Modal */}
          <div style={{
            position:"fixed", top:"50%", left:"50%",
            transform:"translate(-50%,-50%)",
            zIndex:1000,
            width:"min(680px, 92vw)",
            maxHeight:"78vh",
            background:"rgba(27,27,30,.98)",
            border:`1px solid rgba(212,175,55,.35)`,
            borderRadius:"16px",
            boxShadow:"0 24px 80px rgba(0,0,0,.8), 0 0 0 1px rgba(212,175,55,.1)",
            display:"flex", flexDirection:"column",
            overflow:"hidden",
          }}>

            {/* Modal header */}
            <div style={{
              padding:"18px 20px 14px",
              borderBottom:"1px solid rgba(255,255,255,.06)",
              display:"flex", alignItems:"center", gap:"14px",
            }}>
              <span style={{ fontSize:"11px", letterSpacing:"3px", color:S.goldDim,
                textTransform:"uppercase", flex:1 }}>Select Champion</span>

              {/* Search */}
              <input
                autoFocus
                value={champSearch}
                onChange={e => setChampSearch(e.target.value)}
                placeholder="Search..."
                style={{
                  background:"rgba(255,255,255,.06)",
                  border:"1px solid rgba(255,255,255,.12)",
                  borderRadius:"7px", padding:"7px 12px",
                  color:"#F5F5F5", fontSize:"13px",
                  outline:"none", width:"180px",
                  fontFamily:"inherit",
                }}
              />

              {/* Close */}
              <button onClick={() => setShowPicker(false)} style={{
                background:"none", border:"none", cursor:"pointer",
                color:"rgba(255,255,255,.35)", fontSize:"20px",
                lineHeight:1, padding:"0 2px",
                transition:"color .15s",
              }}
              onMouseEnter={e => e.target.style.color = "rgba(255,255,255,.8)"}
              onMouseLeave={e => e.target.style.color = "rgba(255,255,255,.35)"}
              >✕</button>
            </div>

            {/* Role filter pills */}
            <div style={{
              display:"flex", gap:"6px", padding:"12px 20px 10px",
              borderBottom:"1px solid rgba(255,255,255,.05)",
              flexWrap:"wrap",
            }}>
              {["All", "Top", "Jungle", "Mid", "Bot", "Support"].map(role => {
                const isActive = champRoleFilter === role;
                const ek = `rf-${role}`;
                return (
                  <button key={role} onClick={() => setChampRoleFilter(role)} style={{
                    display:"flex", alignItems:"center", gap:"5px",
                    padding:"5px 12px", borderRadius:"20px", cursor:"pointer",
                    border: isActive ? `1px solid ${S.goldDim}` : "1px solid rgba(255,255,255,.1)",
                    background: isActive ? `rgba(212,175,55,.2)` : "rgba(255,255,255,.04)",
                    color: isActive ? S.gold : "#7a8288",
                    fontSize:"11px", fontWeight: isActive ? "bold" : "normal",
                    letterSpacing:".5px", transition:"all .15s",
                  }}>
                    {role !== "All" && (
                      <img src={roleIcon(role)} alt={role} style={{
                        width:"14px", height:"14px", objectFit:"contain",
                        filter: isActive ? "brightness(1.4)" : "grayscale(80%) brightness(0.6)",
                      }} />
                    )}
                    {role}
                  </button>
                );
              })}
            </div>

            {/* Champion grid — scrollable */}
            <div style={{
              overflowY:"auto", padding:"16px 20px 20px",
              display:"grid",
              gridTemplateColumns:"repeat(auto-fill, minmax(78px, 1fr))",
              gap:"10px",
              flex:1,
            }}>
              {CHAMPS
                .filter(c => {
                  const matchSearch = champSearch === ""
                    || c.display.toLowerCase().includes(champSearch.toLowerCase());
                  const matchRole = champRoleFilter === "All"
                    || c.lanes.includes(champRoleFilter);
                  return matchSearch && matchRole;
                })
                .map(c => {
                  const isCurrent = c.id === champ.id;
                  const ek = `pk-${c.dd}`;
                  return (
                    <div key={c.id} onClick={() => !isCurrent && pickChamp(c)}
                      style={{
                        cursor: isCurrent ? "default" : "pointer",
                        textAlign:"center",
                        opacity: isCurrent ? 0.4 : 1,
                        transition:"all .15s",
                      }}>
                      <div style={{
                        width:"60px", height:"60px", borderRadius:"9px", overflow:"hidden",
                        border: isCurrent
                          ? `2px solid ${c.glow}`
                          : "1.5px solid rgba(255,255,255,.1)",
                        background:"#1B1B1E", margin:"0 auto 6px",
                        transition:"all .15s",
                      }}
                      onMouseEnter={e => {
                        if (!isCurrent) {
                          e.currentTarget.style.border = `2px solid ${c.glow}`;
                          e.currentTarget.style.boxShadow = `0 0 14px ${c.glow}55`;
                          e.currentTarget.style.transform = "scale(1.08)";
                        }
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.border = isCurrent
                          ? `2px solid ${c.glow}`
                          : "1.5px solid rgba(255,255,255,.1)";
                        e.currentTarget.style.boxShadow = "none";
                        e.currentTarget.style.transform = "scale(1)";
                      }}>
                        {!imgFail(ek)
                          ? <img src={champImg(c.dd)} alt={c.display} onError={() => onErr(ek)}
                              style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                          : <div style={{ width:"100%", height:"100%", display:"flex",
                              alignItems:"center", justifyContent:"center",
                              fontSize:"20px", color:c.glow, background:`${c.color}20` }}>
                              {c.display[0]}
                            </div>
                        }
                      </div>
                      <div style={{
                        fontSize:"10px", color: isCurrent ? c.glow : "#9aa0a6",
                        whiteSpace:"nowrap", overflow:"hidden",
                        textOverflow:"ellipsis", maxWidth:"78px", margin:"0 auto",
                      }}>{c.display}</div>

                      {/* Role icons under each champion in picker */}
                      <div style={{ display:"flex", justifyContent:"center", gap:"2px", marginTop:"3px" }}>
                        {c.lanes.map(lane => (
                          <img key={lane} src={roleIcon(lane)} alt={lane} title={lane}
                            style={{ width:"10px", height:"10px", objectFit:"contain",
                              opacity:0.5, filter:"grayscale(40%)" }} />
                        ))}
                      </div>
                    </div>
                  );
                })}

              {/* Empty state */}
              {CHAMPS.filter(c => {
                const matchSearch = champSearch === ""
                  || c.display.toLowerCase().includes(champSearch.toLowerCase());
                const matchRole = champRoleFilter === "All"
                  || c.lanes.includes(champRoleFilter);
                return matchSearch && matchRole;
              }).length === 0 && (
                <div style={{
                  gridColumn:"1/-1", textAlign:"center",
                  padding:"32px 0", color:S.textDim,
                  fontSize:"13px", fontStyle:"italic",
                }}>
                  No champions match "{champSearch}" in {champRoleFilter}.
                </div>
              )}
            </div>

          </div>
        </>
      )}

      {/* ── BUILD PAGE (the 2026-10-22 redesign, .taste-skill/mock/forge.html) ──
          Who, against whom, the game state and the one action on one row; the
          finding (what this opponent and their team change) once, in one
          sentence; the build tabs; then the item set as the hero, with the rune
          page, skills and spells, and the situational items beside or below it.
          The 13 class tiles moved to How to Play ("Vs each class"), the ban /
          replacement / synergy tiles to Draft Coach and the champ-select bar,
          and the long "why" text to How to Play. Not rendered under the
          in-game view, which covers it completely. */}
      {!inGameViewOn && (() => {
        const notes = shownExp.notes || {};
        const blocks = shownExp.itemSet?.blocks || [];
        const sitBlock = blocks.find((b) => b.type === "Situational");
        const roles = champ.roles ? Object.keys(champ.roles) : [currentRole].filter(Boolean);
        const vsChamp = inChampSelect ? csOppChamp : foeChamp;
        const vsClass = vsChamp ? classOf(vsChamp.dd) : null;
        const clsLabel = (c) => (c ? c.charAt(0) + c.slice(1).toLowerCase().replace(/_/g, " ") : "");
        const buildOpts = buildOptions(altList, !!laneTeam, activeChampRole.buildLabel || "Standard");
        // The verdict shown: the FRGE-Optimal build's own, else the lane's.
        const verdict = activeAlt?.tag === "laneTeam" ? activeAlt : laneScaling;
        const importLabel = applyState === "sending" ? "Importing…"
          : applyState?.ok ? "Imported"
          : applyState && applyState.ok === false ? "Retry import"
          : "Import to client";
        const runeSwaps = planLane?.runes || [];
        const pill = { display:"inline-flex", alignItems:"center", gap:"10px", height:"40px", padding:"0 14px 0 6px",
          borderRadius:"999px", background:T.surface, border:0, color:T.text, font:`500 14px ${T.font}`, whiteSpace:"nowrap" };
        const foeFace = (c) => (
          <span style={{ width:28, height:28, borderRadius:"50%", overflow:"hidden", background:T.raised, flex:"none", display:"block" }}>
            {c && <img src={champImg(c.dd)} alt="" draggable={false} style={{ width:28, height:28, display:"block" }} />}
          </span>
        );
        const vsBody = (
          <>
            {foeFace(vsChamp)}
            <span>{vsChamp ? `vs ${vsChamp.display}` : inChampSelect ? (csEnemiesLocked ? "Pick your opponent" : "Waiting for picks") : "Choose opponent"}</span>
            {vsClass && L !== "docked" && <span style={{ color:T.muted }}>{clsLabel(vsClass)}</span>}
          </>
        );
        // The likely lane opponents first (champions who play this role); a
        // search reaches the whole roster.
        const q = vsQuery.trim().toLowerCase();
        const vsCands = (q
          ? CHAMPS.filter((c) => c.display.toLowerCase().includes(q))
          : CHAMPS.filter((c) => (c.lanes || []).includes(currentRole) || !!matchupFor(matchupData, champ.dd, currentRole, c.dd, rankBracket)))
          .filter((c) => c.id !== champ.id)
          .sort((a, b) => a.display.localeCompare(b.display));
        const vsRate = rateVs(laneRates, vsChamp?.dd);
        const showCounters = pageTab === "counters" && laneRates.length > 0;
        const hasBuildRow = buildOpts.tabs.length > 1 || buildOpts.groups.length > 0 || !!verdict?.verdict;
        const vsPill = inChampSelect ? (
          // In champ select the opponent is set in the Enemy team panel only.
          <span title="Change it in the Enemy team panel" style={pill}>{vsBody}</span>
        ) : (
          <span style={{ position:"relative", display:"inline-flex" }}>
            <button type="button" aria-haspopup="dialog" aria-expanded={vsOpen}
              onClick={() => { setVsOpen((v) => !v); setVsQuery(""); }}
              title="Choose who you are laning against" style={{ ...pill, cursor:"pointer" }}>{vsBody}</button>
            {vsOpen && (
              <>
                <div onClick={() => setVsOpen(false)} style={{ position:"fixed", inset:0, zIndex:80 }} />
                <div role="dialog" aria-label="Choose opponent"
                  style={{ position:"absolute", top:"46px", left:0, zIndex:81, width:"min(360px, calc(100vw - 32px))",
                    background:T.raised, borderRadius:"12px", padding:"10px", boxSizing:"border-box",
                    boxShadow:"0 12px 32px rgba(0,0,0,.5)" }}>
                  <input autoFocus value={vsQuery} onChange={(e) => setVsQuery(e.target.value)}
                    placeholder="Search champion" aria-label="Search champion"
                    style={{ width:"100%", boxSizing:"border-box", padding:"8px 12px", borderRadius:"8px", border:0,
                      background:T.surface, color:T.text, font:`500 14px ${T.font}`, outline:"none" }} />
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(68px, 1fr))", gap:"6px",
                    marginTop:"10px", maxHeight:"264px", overflowY:"auto" }}>
                    {vsCands.map((c) => (
                      <button key={c.id} type="button" title={c.display}
                        onClick={() => { setVsPick(c.dd); setVsOpen(false); }}
                        style={{ border:0, borderRadius:"8px", padding:"6px 2px", cursor:"pointer", minWidth:0,
                          background: vsPick === c.dd ? colours.active : "transparent", color:T.text,
                          font:`500 12px ${T.font}`, display:"flex", flexDirection:"column", alignItems:"center", gap:"4px" }}>
                        <img src={champImg(c.dd)} alt="" loading="lazy" draggable={false}
                          style={{ width:40, height:40, borderRadius:"8px", display:"block" }} />
                        <span style={{ maxWidth:"100%", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.display}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </span>
        );

        // The opponent slot: who, a way to clear it, and the win rate. Beside the champion's
        // name when there is room (the owner, 2026-12-07), else on the row below.
        const vsSlot = (
          <>
            {vsPill}
            {vsChamp && !inChampSelect && (
              <button type="button" onClick={() => setVsPick(null)} aria-label="Clear opponent" title="Clear opponent"
                style={{ width:"32px", height:"32px", marginLeft:"-8px", border:0, borderRadius:"50%", cursor:"pointer",
                  background:T.raised, color:T.muted, font:`500 16px/1 ${T.font}` }}>×</button>
            )}
            {vsRate && (
              <span style={{ whiteSpace:"nowrap", color:T.muted, fontVariantNumeric:"tabular-nums" }}>
                <b style={{ color:T.text, fontWeight:600 }}>{vsRate.wr.toFixed(1)}%</b> · {vsRate.games.toLocaleString("en-US")} games
              </span>
            )}
          </>
        );

        // The matchup's same-row rune swaps, one click to apply (and import in
        // champ select). Never applied unprompted.
        const runeSwapLine = runeSwaps.length > 0 ? (
          <div style={{ marginTop:"12px", display:"flex", flexWrap:"wrap", alignItems:"center", gap:"6px 12px",
            fontSize:"13px", color:T.muted }}>
            <span>vs {planLane.foe}:</span>
            {runeSwaps.map((r) => (
              <span key={`${r.from}-${r.to}`} title={r.why} style={{ color:T.text }}>
                {r.from} <span aria-hidden="true">→</span> <b style={{ color:LANE, fontWeight:600 }}>{r.to}</b>
              </span>
            ))}
            <button type="button" disabled={applyState === "sending"}
              onClick={() => {
                setRuneSel(planLane.page);
                setVsApplied(true);
                if (csActive && isDesktop) sendToLeague(planLane.page, planEnemies);
              }}
              title={csActive && isDesktop ? "Apply these swaps and import the page and item set" : "Apply these swaps to the rune page"}
              style={{ ...textBtn, marginLeft:"auto" }}>
              {csActive && isDesktop ? "Apply and import" : "Apply"}
            </button>
          </div>
        ) : vsApplied ? (
          <p style={{ margin:"12px 0 0", fontSize:"13px", color: applyState?.ok === false ? LANE : T.muted }}>
            {applyState === "sending" ? "Importing…"
              : applyState?.ok === false ? applyState.msg
              : applyState?.ok ? "Matchup runes applied and imported"
              : "Matchup runes applied"}
          </p>
        ) : null;

        const area = (a) => (wideL ? { gridArea:a } : undefined);
        const setCard = (
          <ItemSetCard blocks={blocks} notes={notes} itemName={itemNameOf} colours={colours} layout={L}
            itemHover={itemHover} sub={forgeHasItems ? "From Build Forge" : null} style={area("set")} />
        );
        const runesCard = (
          <RunesCard runes={runeSel} runeSrc={(n) => runeImg(n, runeMap)} layout={L} style={area("runes")}
            action={<button type="button" style={textBtn} onClick={() => setRuneEditorOpen(true)}>Edit runes</button>}>
            {runeSwapLine}
          </RunesCard>
        );
        const skillsCard = (
          <SkillsCard skills={{ max: buildSkillOrder, seq: buildSkillSeq, noUlt: buildNoUlt }} spells={buildSpells}
            spellSrc={(n) => spellImg(n, spellMap)} colours={colours} layout={L} keyHover={keyHover} style={area("skills")} />
        );
        const sitCard = (
          <SituationalCard block={sitBlock} itemName={itemNameOf} layout={L} itemHover={itemHover} style={area("sit")} />
        );

        return (
          <main style={{ maxWidth:"1920px", margin:"0 auto", padding:`${wideL ? 12 : 10}px ${gutter}px 8px`, boxSizing:"border-box",
            fontSize:"14px", lineHeight:"20px", color:T.text, WebkitFontSmoothing:"antialiased" }}>
            {/* who, against whom, the game state and the one action */}
            <div style={{ display:"flex", alignItems:"center", gap: wideL ? "16px" : "8px 16px", flexWrap:"wrap" }}>
              <button type="button" onClick={() => setShowPicker(true)} title="Change champion"
                style={{ border:0, padding:0, background:"none", cursor:"pointer", flex:"none", borderRadius:"12px" }}>
                {!imgFail(`me-${champ.dd}`)
                  ? <img src={champImg(champ.dd)} alt="" onError={() => onErr(`me-${champ.dd}`)} draggable={false}
                      style={{ width:52, height:52, borderRadius:"12px", objectFit:"cover", display:"block" }} />
                  : <span style={{ width:52, height:52, borderRadius:"12px", background:T.raised, display:"block" }} />}
              </button>
              <h1 style={{ margin:0, fontFamily:T.display, fontSize:"28px", lineHeight:"32px", letterSpacing:"-.02em",
                fontWeight:800, color:T.text }}>{champ.display}</h1>
              {wideL && vsSlot}
              {/* Favourite: the champion FRGE opens on. Back beside the name at the
                  owner's request (2026-11-23): tucked into Settings, a stray toggle
                  left him opening on Sett every launch. A text pill, not a star (no
                  unapproved icons). The Settings toggle stays as a second way in. */}
              <button type="button" aria-pressed={favId === champ.id} onClick={() => toggleFav(champ)}
                title={favId === champ.id ? "Stop opening FRGE on this champion" : "Open FRGE on this champion"}
                style={{ border:0, borderRadius:"999px", padding:"4px 12px", cursor:"pointer", whiteSpace:"nowrap", flex:"none",
                  font:`500 13px ${T.font}`, background: favId === champ.id ? colours.active : T.raised,
                  color: favId === champ.id ? T.text : T.muted }}>
                {favId === champ.id ? "Favourite" : "Set favourite"}
              </button>
              <Seg label="Role" items={roles.map((r) => ({ key:r, label:r }))} value={currentRole}
                onPick={(r) => setActiveRole(r)} colours={colours} />
              <div style={{ display:"flex", alignItems:"center", gap:"14px", flexWrap:"wrap", minWidth:0,
                ...(wideL ? { marginLeft:"auto" } : { order:1, flexBasis:"100%" }) }}>
                {!wideL && vsSlot}
                {/* docked, the build row is full: the verdict sits with the opponent */}
                {L === "docked" && !showCounters && <VerdictChip verdict={verdict?.verdict} turnMinute={verdict?.turnMinute} />}
                <div style={L === "docked" ? { marginLeft:"auto" } : undefined}>
                  <Seg label="Game state" value={mode} onPick={setMode} colours={colours} disabled={buildLocked}
                    title={buildLocked ? "Clear the Build Forge set to switch game state" : undefined}
                    items={[{ key:"ahead", label:"Ahead" }, { key:"behind", label:"Even / Behind" }]} />
                </div>
              </div>
              {isDesktop && (
                <button type="button" onClick={() => sendToLeague(null, planEnemies)} disabled={applyState === "sending"}
                  title="Import the rune page and item set below into the League client"
                  style={{ height:"40px", padding:"0 22px", border:0, borderRadius:"999px", whiteSpace:"nowrap",
                    background:colours.primary, color:colours.ink, font:`600 14px ${T.font}`,
                    cursor: applyState === "sending" ? "wait" : "pointer",
                    ...(wideL ? {} : L === "docked" ? { marginLeft:"auto" } : { width:"100%", order:2 }) }}>
                  {importLabel}
                </button>
              )}
            </div>
            {applyState && applyState !== "sending" && applyState.ok === false && (
              <p style={{ margin:"8px 0 0", fontSize:"13px", color:LANE }}>{applyState.msg}</p>
            )}

            {/* one row: the page's tabs, then the builds (main, FRGE-Optimal, the alternates behind "More builds") */}
            {(laneRates.length > 0 || hasBuildRow) && (
              <div style={{ display:"flex", alignItems:"center", gap:"12px", marginTop: wideL ? "12px" : "10px", minWidth:0, flexWrap:"wrap" }}>
                {laneRates.length > 0
                  ? <Seg label="Page" value={showCounters ? "counters" : "build"} onPick={setPageTab} colours={colours}
                      items={[{ key:"build", label:"Build" }, { key:"counters", label:"Counters" }]} />
                  : <span style={{ color:T.faint, fontSize:"13px", flex:"none" }}>Build</span>}
                {hasBuildRow && !showCounters && (<>
                  {laneRates.length > 0 && L !== "narrow" && <span aria-hidden="true" style={{ width:"1px", height:"20px", background:T.rule, flex:"none" }} />}
                  <Seg label="Build" items={buildOpts.tabs} value={buildIdx >= 0 ? "" : String(buildIdx)} colours={colours}
                    onPick={(k) => setAltBuildIdx(Number(k))} />
                  <MoreBuilds key={`${champ.id}|${currentRole}`} groups={buildOpts.groups} value={String(buildIdx)} colours={colours}
                    onPick={(k) => setAltBuildIdx(Number(k))} />
                  {L !== "docked" && (
                    <VerdictChip verdict={verdict?.verdict} turnMinute={verdict?.turnMinute}
                      line={activeAlt?.tag === "laneTeam" ? activeAlt.planLine : null} />
                  )}
                </>)}
              </div>
            )}

            {showCounters ? (
              <CountersTab key={`${champ.id}|${currentRole}`} champ={champ} rows={laneRates} bans={banNames} foe={vsChamp}
                champByDd={DD_TO_CHAMP} champImg={champImg} layout={L}
                onPick={inChampSelect ? null : (foe) => { setVsPick(foe.dd); setPageTab("build"); }} />
            ) : (<>
            <Finding notes={notes} style={wideL ? undefined : { marginTop:"10px", fontSize:"14px", lineHeight:"20px" }} />

            {wideL ? (
              <div style={{ display:"grid", gap:"24px", marginTop:"12px", alignItems:"start",
                gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gridTemplateAreas:"'set set set' 'runes skills sit'" }}>
                {setCard}{runesCard}{skillsCard}{sitCard}
              </div>
            ) : (
              <div style={{ display:"grid", gap:"12px", marginTop:"10px", alignItems:"start",
                gridTemplateColumns: L === "docked" ? "minmax(0, 1.25fr) minmax(0, 1fr)" : "minmax(0, 1fr)" }}>
                {setCard}
                <div style={{ display:"flex", flexDirection:"column", gap:"12px", minWidth:0 }}>
                  {runesCard}{skillsCard}{sitCard}
                </div>
              </div>
            )}
            </>)}
          </main>
        );
      })()}

      {/* ── RUNE EDITOR — the full page, behind "Edit runes" ── The compact card
          above shows the same selection (runeSel), and the import path is
          unchanged: whatever is selected here is what gets imported. */}
      {runeEditorOpen && typeof document !== "undefined" && createPortal(
        <div onClick={() => setRuneEditorOpen(false)}
          style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-start", justifyContent:"center",
            padding:"40px 16px", background:"rgba(10,10,12,.72)", overflowY:"auto", boxSizing:"border-box" }}>
          <div role="dialog" aria-label="Edit runes" onClick={(e) => e.stopPropagation()}
            style={{ ...cardStyle(20), width:"min(760px, 100%)", fontFamily:T.font, color:T.text }}>
            <div style={{ ...headStyle, alignItems:"center", marginBottom:"14px" }}>
              <h2 style={h2Style}>Edit runes</h2>
              <span style={{ display:"inline-flex", gap:"16px", alignItems:"center" }}>
                <button type="button" style={{ ...textBtn, color:T.muted }} onClick={() => setRuneSel(pageFrom(recommendedRunes))}>Reset</button>
                <button type="button" onClick={() => setRuneEditorOpen(false)}
                  style={{ height:"36px", padding:"0 18px", border:0, borderRadius:"999px", cursor:"pointer",
                    background:colours.primary, color:colours.ink, font:`600 14px ${T.font}` }}>Done</button>
              </span>
            </div>
            <RunePage
              sel={runeSel} setSel={setRuneSel}
              recommended={recommendedRunes}
              enemyChamp={appliedMatchup || ""}
            />
          </div>
        </div>,
        document.body
      )}

      {/* ── BUILD FORGE — author a custom item set (opens from the top bar) ── */}
          {forgeOpen && typeof document !== "undefined" && createPortal(
            <div onClick={() => setForgeOpen(false)}
              style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"center",
                justifyContent:"center", padding:"20px", background:"rgba(6,6,8,.5)", backdropFilter:"blur(3px)" }}>
              {frgeTheme === "forge" && skinFixedLayer(0.2)}
              <div onClick={(e) => e.stopPropagation()}
                style={{ width:"min(600px,95vw)", maxHeight:"88vh", overflowY:"auto", position:"relative",
                  background:"rgba(20,19,22,.98)", border:`1px solid ${S.gold}55`, borderRadius:"16px",
                  boxShadow:"0 24px 80px rgba(0,0,0,.8), 0 0 0 1px rgba(212,175,55,.08)", padding:"22px 24px" }}>
                <div style={{ display:"flex", alignItems:"center", gap:"10px", marginBottom:"3px" }}>
                  <div className="frge-display" style={{ fontSize:"19px", fontWeight:"800", color:S.gold, letterSpacing:".5px" }}>Build Forge</div>
                  <div style={{ flex:1 }} />
                  <button onClick={() => setForgeOpen(false)} title="Close"
                    style={{ background:"none", border:"none", color:"rgba(255,255,255,.5)", cursor:"pointer", fontSize:"22px", lineHeight:1 }}>×</button>
                </div>
                <div style={{ fontSize:"11px", color:"rgba(255,255,255,.45)", marginBottom:"16px" }}>
                  Craft your own item set for {champ.display}. Runes are edited on the page; save or share it from the bar below.
                </div>

                {/* Custom role for the forged build */}
                <div style={{ marginBottom:"16px" }}>
                  <div style={{ fontSize:"9.5px", letterSpacing:"1px", color:S.goldDim, textTransform:"uppercase", marginBottom:"7px" }}>Build role</div>
                  <div style={{ display:"flex", gap:"7px", flexWrap:"wrap" }}>
                    {["Top","Jungle","Mid","Bot","Support"].map((r) => {
                      const on = forgeRoleEff === r;
                      return (
                        <button key={r} onClick={() => setForgeRole(r)}
                          style={{ display:"flex", alignItems:"center", gap:"6px", padding:"6px 12px", borderRadius:"8px",
                            cursor:"pointer", fontSize:"11.5px", fontWeight:"700", letterSpacing:".3px",
                            border:`1px solid ${on ? S.gold : "rgba(255,255,255,.14)"}`,
                            background: on ? `${S.gold}20` : "rgba(255,255,255,.04)",
                            color: on ? S.gold : "rgba(255,255,255,.6)" }}>
                          <img src={roleIcon(r)} alt="" draggable={false} style={{ width:"15px", height:"15px", opacity: on ? 1 : .5 }} />
                          {r}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ fontSize:"10.5px", color:"rgba(255,255,255,.5)", marginBottom:"14px" }}>
                  <button onClick={seedForgeFromBuild} style={{ background:"none", border:"none", color:S.gold,
                    cursor:"pointer", padding:0, fontSize:"10.5px", textDecoration:"underline" }}>Start from the recommended build</button>
                  {forgeHasItems && <>{" · "}<button onClick={clearForge} style={{ background:"none", border:"none",
                    color:"rgba(255,255,255,.45)", cursor:"pointer", padding:0, fontSize:"10.5px", textDecoration:"underline" }}>Clear all</button></>}
                </div>

                {FORGE_SLOTS.map(({ key, label, required }) => (
                  <div key={key} style={{ marginBottom:"10px" }}>
                    <div style={{ fontSize:"9.5px", letterSpacing:"1px",
                      color: (required && forgeItems[key].length === 0 && forgeHasItems) ? "#e8934a" : S.goldDim,
                      textTransform:"uppercase", marginBottom:"5px" }}>
                      {label}{required && <span style={{ color: forgeItems[key].length ? "#4fd18a" : "#e8934a", marginLeft:"5px", fontSize:"8.5px" }}>
                        {forgeItems[key].length ? "✓" : "• required"}</span>}</div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:"6px", alignItems:"center" }}>
                      {forgeItems[key].map((name) => {
                        const src = itemImg(name, itemMap);
                        return (
                          <span key={name} style={{ display:"inline-flex", alignItems:"center", gap:"5px",
                            padding:"2px 5px 2px 3px", borderRadius:"7px", border:"1px solid rgba(255,255,255,.12)",
                            background:"rgba(255,255,255,.05)" }}>
                            {src && <img src={src} alt="" draggable={false} style={{ width:"22px", height:"22px", borderRadius:"4px" }} />}
                            <span style={{ fontSize:"10.5px", color:"#e8e8ea" }}>{name}</span>
                            <button onClick={() => removeForgeItem(key, name)} title="Remove"
                              style={{ background:"none", border:"none", color:"rgba(255,255,255,.4)", cursor:"pointer", fontSize:"13px", padding:"0 2px", lineHeight:1 }}>×</button>
                          </span>
                        );
                      })}
                      {/* Boots is single-choice: once one is picked, offer "change"
                          (which replaces it) instead of "+ add". */}
                      {!(key === "boots" && forgeItems.boots.length > 0 && forgeSlot !== key) ? (
                        <button onClick={() => { setForgeSlot(forgeSlot === key ? null : key); setForgeQuery(""); }}
                          style={{ padding:"3px 9px", fontSize:"10.5px", fontWeight:"700", cursor:"pointer", borderRadius:"7px",
                            border:`1px dashed ${forgeSlot === key ? S.gold : "rgba(255,255,255,.2)"}`,
                            background:"transparent", color: forgeSlot === key ? S.gold : "rgba(255,255,255,.55)" }}>
                          {forgeSlot === key ? "× close" : "+ add"}
                        </button>
                      ) : (
                        <button onClick={() => { setForgeSlot(key); setForgeQuery(""); }}
                          style={{ padding:"3px 9px", fontSize:"10.5px", fontWeight:"700", cursor:"pointer", borderRadius:"7px",
                            border:"1px dashed rgba(255,255,255,.2)", background:"transparent", color:"rgba(255,255,255,.55)" }}>
                          Change
                        </button>
                      )}
                    </div>
                    {forgeSlot === key && (
                      <div style={{ marginTop:"6px" }}>
                        <input autoFocus value={forgeQuery} onChange={(e) => setForgeQuery(e.target.value)}
                          placeholder={key === "boots" ? "Filter boots…" : "Search items… (type 2+ letters)"}
                          style={{ width:"100%", maxWidth:"280px", padding:"5px 10px", fontSize:"11px", borderRadius:"7px",
                            border:"1px solid rgba(255,255,255,.15)", background:"rgba(255,255,255,.04)", color:"#e8e8ea", outline:"none" }} />
                        {forgePickerResults(key, forgeQuery).length > 0 && (
                          <div style={{ maxWidth:"280px", maxHeight:"180px", overflowY:"auto", marginTop:"4px",
                            border:"1px solid rgba(255,255,255,.12)", borderRadius:"7px", background:"rgba(18,18,22,.98)" }}>
                            {forgePickerResults(key, forgeQuery).map((it) => (
                              <div key={it.id} onClick={() => addForgeItem(key, it.name)}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,.07)")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                                style={{ display:"flex", alignItems:"center", gap:"8px", padding:"4px 8px", cursor:"pointer" }}>
                                <img src={itemImg(it.name, itemMap)} alt="" draggable={false} style={{ width:"22px", height:"22px", borderRadius:"4px" }} />
                                <span style={{ fontSize:"11px", color:"#e8e8ea" }}>{it.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {/* Share / Save / Import — moved here from the Core Build Path */}
                <div style={{ height:"1px", background:"rgba(255,255,255,.08)", margin:"18px 0 14px" }} />
                <div style={{ fontSize:"9.5px", letterSpacing:"1px", color:S.goldDim, textTransform:"uppercase", marginBottom:"10px" }}>Share · Save · Import</div>
                <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap" }}>
                  <button onClick={shareBuild} title="Copy a shareable code for this champ, role and rune page"
                    style={{ padding:"5px 12px", fontSize:"11px", fontWeight:"700", cursor:"pointer", whiteSpace:"nowrap",
                      borderRadius:"7px", border:`1px solid ${S.gold}55`, background:`${S.gold}18`, color:S.gold }}>
                    Share build
                  </button>
                  {nameDraft === null ? (
                    <button onClick={() => setNameDraft("")} title="Name and save this build to your local builds"
                      style={{ padding:"5px 12px", fontSize:"11px", fontWeight:"700", cursor:"pointer", whiteSpace:"nowrap",
                        borderRadius:"7px", border:"1px solid rgba(255,255,255,.15)", background:"rgba(255,255,255,.06)", color:"#e8e8ea" }}>
                      Save
                    </button>
                  ) : (
                    <span style={{ display:"inline-flex", alignItems:"center", gap:"0", borderRadius:"7px",
                      border:`1px solid ${S.gold}55`, overflow:"hidden", background:"rgba(255,255,255,.04)" }}>
                      <span style={{ fontSize:"11px", fontWeight:"700", color:S.goldDim, padding:"5px 4px 5px 9px", whiteSpace:"nowrap" }}>
                        FRGED {champ.display}-</span>
                      <input autoFocus value={nameDraft} onChange={e => setNameDraft(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") saveCurrentBuild(nameDraft); if (e.key === "Escape") setNameDraft(null); }}
                        placeholder={currentRole || "name"}
                        style={{ width:"110px", padding:"5px 4px", fontSize:"11px", border:"none", outline:"none",
                          background:"transparent", color:"#e8e8ea" }} />
                      <button onClick={() => saveCurrentBuild(nameDraft)} title="Save"
                        style={{ padding:"5px 8px", fontSize:"11px", border:"none", cursor:"pointer",
                          background:`${S.gold}22`, color:S.gold, fontWeight:"800" }}>✓</button>
                      <button onClick={() => setNameDraft(null)} title="Cancel"
                        style={{ padding:"5px 8px", fontSize:"12px", border:"none", cursor:"pointer",
                          background:"transparent", color:"rgba(255,255,255,.4)" }}>×</button>
                    </span>
                  )}
                  <input value={importCode} onChange={e => setImportCode(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") importBuild(importCode); }}
                    placeholder="Paste a FRGE1-… code"
                    style={{ flex:"1 1 150px", minWidth:"130px", padding:"5px 10px", fontSize:"11px",
                      borderRadius:"7px", border:"1px solid rgba(255,255,255,.15)", background:"rgba(255,255,255,.04)",
                      color:"#e8e8ea", outline:"none" }} />
                  <button onClick={() => importBuild(importCode)} disabled={!importCode.trim()}
                    style={{ padding:"5px 12px", fontSize:"11px", fontWeight:"700", borderRadius:"7px",
                      cursor: importCode.trim() ? "pointer" : "default",
                      border:"1px solid rgba(255,255,255,.15)", background:"rgba(255,255,255,.06)",
                      color: importCode.trim() ? "#e8e8ea" : "rgba(255,255,255,.3)" }}>
                    Import
                  </button>
                  {(shareMsg || importMsg) && (
                    <span style={{ fontSize:"10.5px", fontWeight:"600",
                      color: (importMsg && importMsg.startsWith("✕")) ? "#f08a84" : "#6bd6a0" }}>
                      {shareMsg || importMsg}
                    </span>
                  )}
                </div>

                {savedBuilds.length > 0 && (
                  <div style={{ marginTop:"12px" }}>
                    <div style={{ fontSize:"9.5px", letterSpacing:"1.5px", color:S.goldDim,
                      textTransform:"uppercase", marginBottom:"6px" }}>Saved builds ({savedBuilds.length})</div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:"6px" }}>
                      {savedBuilds.map((sb) => (
                        <span key={sb.id} style={{ display:"inline-flex", alignItems:"center", gap:"6px",
                          padding:"3px 4px 3px 10px", borderRadius:"7px", fontSize:"11px",
                          border:"1px solid rgba(255,255,255,.12)", background:"rgba(255,255,255,.04)" }}>
                          <button onClick={() => loadSavedBuild(sb)} title="Load this build"
                            style={{ background:"none", border:"none", color:"#e8e8ea", cursor:"pointer",
                              fontSize:"11px", fontWeight:"600", padding:0 }}>{sb.name}</button>
                          <button onClick={() => copySavedCode(sb)} title="Copy share code"
                            style={{ background:"none", border:"none", color:S.goldDim, cursor:"pointer", fontSize:"11px", padding:"0 2px" }}>Copy</button>
                          <button onClick={() => deleteSavedBuild(sb.id)} title="Delete"
                            style={{ background:"none", border:"none", color:"rgba(255,255,255,.35)", cursor:"pointer", fontSize:"12px", padding:"0 2px" }}>×</button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display:"flex", justifyContent:"flex-end", marginTop:"16px" }}>
                  <button onClick={() => setForgeOpen(false)} className="frge-cta"
                    style={{ padding:"9px 24px", borderRadius:"9px", cursor:"pointer", border:`1px solid ${S.gold}66`,
                      background:`${S.gold}22`, color:S.gold, fontSize:"12px", fontWeight:"800", letterSpacing:".5px" }}>Done</button>
                </div>
              </div>
            </div>,
            document.body
          )}

      {/* ── AD: side rails (only when the gutter is wide enough to not overlap) ── */}
      {showSideAds && (
        <>
          <div style={{ position:"fixed", left:"12px", top:"50%", transform:"translateY(-50%)", zIndex:5 }}>
            {adSlot("Ad", "160px", "600px")}
          </div>
          <div style={{ position:"fixed", right:"12px", top:"50%", transform:"translateY(-50%)", zIndex:5 }}>
            {adSlot("Ad", "160px", "600px")}
          </div>
        </>
      )}

      {/* ── AD: collapsible bottom bar ── */}
      {showAds && (
        <div style={{
          position:"fixed", left:0, right:0, bottom:0, zIndex:20,
          display:"flex", flexDirection:"column", alignItems:"center",
          pointerEvents:"none",
        }}>
          <button
            onClick={() => setAdBottomOpen(v => !v)}
            className="frge-pill"
            aria-expanded={adBottomOpen}
            title={adBottomOpen ? "Hide the bottom ad" : "Show the bottom ad"}
            style={{
              pointerEvents:"auto", cursor:"pointer",
              border:"1px solid rgba(212,175,55,.25)", borderBottom:"none",
              background:"rgba(27,27,30,.92)", color:"rgba(200,204,209,.6)",
              fontSize:"10px", letterSpacing:"1px", padding:"2px 14px",
              borderRadius:"7px 7px 0 0",
            }}>
            {adBottomOpen ? "▼ Hide ad" : "▲ Show ad"}
          </button>
          {adBottomOpen && (
            <div style={{ pointerEvents:"auto", background:"rgba(27,27,30,.92)",
              width:"100%", display:"flex", justifyContent:"center", padding:"5px 0 6px" }}>
              {adSlot("Advertisement", "min(728px, 92vw)", "58px")}
            </div>
          )}
        </div>
      )}

      {/* Keeps the fixed bottom ad from covering the last of the page content */}
      {showAds && <div style={{ height: adBottomOpen ? "78px" : "22px" }} />}

      {/* The floating Feedback pill, bottom-left, over the full-page views
          (How to play, Draft coach...) only, lifted clear of the bottom ad bar
          when that's expanded. On the build page and in game it is a button in
          the top bar: docked beside League the pill sat on the item set's last
          row. */}
      {view !== "build" && !inGameViewOn && (
        <FeedbackBubble S={S} appVersion={appVersion} patch={GAME_PATCH}
          champ={champ?.display} role={currentRole}
          offset={showAds ? (adBottomOpen ? 92 : 36) : 26} />
      )}

      {/* ── THE tooltip ──────────────────────────────────────────────────────
          One portal for runes, ability pills and item chips. Portalled to
          <body> so a transformed ancestor can't clip it, pointer-events:none
          so it never steals the hover that spawned it, and coloured from S so
          it tracks THEME_ACCENTS instead of being hardcoded gold. */}
      {tip && typeof document !== "undefined" && createPortal(
        (() => {
          // Flip to the other side of the cursor rather than running off the
          // edge. The situational strip sits at the bottom of the page and the
          // rune tree icons sit at the right, so both edges get hit in practice.
          const W = 300, vw = window.innerWidth, vh = window.innerHeight;
          const left = tip.x + 16 + W > vw ? Math.max(8, tip.x - 16 - W) : tip.x + 16;
          const top  = Math.max(8, Math.min(tip.y - 12, vh - (tip.body ? 150 : 52)));
          return (
        <div style={{
          position:"fixed", left, top, zIndex:9999,
          pointerEvents:"none", maxWidth:W,
          background:"rgba(27,27,30,.97)",
          border:`1px solid ${S.border}`, borderRadius:8, padding:"8px 12px",
          boxShadow:`0 8px 32px rgba(0,0,0,.7), 0 0 0 1px ${S.gold}12`,
        }}>
          <div style={{ fontSize:12, fontWeight:"bold", color:S.gold,
            marginBottom: tip.body ? 4 : 0, letterSpacing:".3px" }}>{tip.title}</div>
          {tip.body && <div style={{ fontSize:11, color:"#c7ccd1", lineHeight:1.5 }}>{tip.body}</div>}
        </div>
          );
        })(),
        document.body
      )}

    </div>
  );
}
