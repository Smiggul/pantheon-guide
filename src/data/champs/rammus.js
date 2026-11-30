import { I } from "../runeHelpers.js";

const RAMMUS_JGL_DEFAULT_RUNES = {
  keystone:       "Aftershock",
  primary:        "Resolve",
  primaryRunes:   ["Font of Life","Conditioning","Unflinching"],
  secondary:      "Precision",
  secondaryRunes: ["Triumph","Legend: Alacrity"],
  shards:         ["Attack Speed","Adaptive Force","Health (scaling)"],
  reason:         "Aftershock fires on every Powerball knockup and taunt — Rammus engages constantly, and the resist burst covers the taunt duration where he soaks a full team's damage. Font of Life converts the perma-CC into team healing, Conditioning multiplies with W's armor steroid for absurd mid-game resists, Unflinching keeps the ball rolling through slows, and the Precision splash (Triumph, Legend: Alacrity) feeds the thornmail-auto pattern his taunt forces enemies to feed.",
};

// Support page. Research (2026-11-30): lolalytics 16.23 Emerald+, Rammus Support 1,544 games,
// 49.5% WR, 0.06% pick (C- tier): Aftershock 97.3%, Font of Life 93.7%, Conditioning 77.9%,
// Unflinching 85.6%; the secondary is thin (Inspiration: Magical Footwear 6.5%, Cosmic Insight
// 5.8%); shards Attack Speed 85.4%, Health (scaling) 61.1%, Health 57.1%.
const RAMMUS_SUP_DEFAULT_RUNES = {
  keystone:       "Aftershock",
  primary:        "Resolve",
  primaryRunes:   ["Font of Life","Conditioning","Unflinching"],
  secondary:      "Inspiration",
  secondaryRunes: ["Magical Footwear","Cosmic Insight"],
  shards:         ["Attack Speed","Health (scaling)","Health"],
  reason:         "Aftershock fires on every taunt and Powerball knock-up, so you are tankiest right as you engage. Font of Life heals your carry off the crowd control, and Magical Footwear saves the gold on boots while you roam.",
};

// ══════════════════════════════════════════════════════════════════════════
//  RAMMUS — Armordillo: Taunt Counter-Tank  (S/A tier Jungle 26.14)
// ══════════════════════════════════════════════════════════════════════════

const RAMMUS = {
  id:"rammus", display:"Rammus", dd:"Rammus",
  color:"#5a4a30", glow:"#e0b070",
  lanes:["Jungle","Support"],
  roles:{
    Jungle:{
      bans:["Lillia","Karthus","Fiddlesticks"], replacements:["Malphite","Sejuani","Amumu"],
      role:"Powerball Taunt Counter-Tank",
      corePath:"Thornmail  ›  Plated Steelcaps  ›  Sunfire Aegis  ›  Jak'Sho, The Protean",
      coreNote:"Rammus is the hardest counter-pick in the jungle: into AD comps, his W plus taunt makes enemies kill themselves. Rush Thornmail to turn every taunted auto into return damage with anti-heal attached, Sunfire Aegis burns through the taunt duration, Jak'Sho ramps the resists your W multiplies, and Protoplasm Harness closes the tank curve. Powerball is both your gank and your escape. Draft him into crit ADCs.",
      sideItems:["Protoplasm Harness","Randuin's Omen","Spirit Visage","Kaenic Rookern","Force of Nature","Unending Despair"],
      data:{
        JUGGERNAUT:{ahead:[I("Thornmail","Taunted juggernauts beat themselves to death."),I("Sunfire Aegis","Burn through the forced trade."),I("Jak'Sho, The Protean","Resist ramp wins the brawl.")],behind:[I("Thornmail","Anti-heal + return damage evens the trade."),I("Randuin's Omen","Slow their walk-down."),I("Spirit Visage","Amplify Font of Life sustain.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        DIVER:{ahead:[I("Thornmail","Taunt the diver — their combo hits themselves."),I("Randuin's Omen","Slow the dive mid-animation."),I("Sunfire Aegis","Burn them through the attempt.")],behind:[I("Randuin's Omen","The active blanks their dive window."),I("Kaenic Rookern","Shield vs AP divers."),I("Spirit Visage","Sustain repeated attempts.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        ASSASSIN:{ahead:[I("Thornmail","AD assassins die to their own combo — taunt and watch."),I("Jak'Sho, The Protean","Resist ramp raises their kill bar."),I("Randuin's Omen","Slow the reset escape.")],behind:[I("Kaenic Rookern","Magic shield vs AP assassins."),I("Randuin's Omen","Slow their exit for the turn."),I("Unending Despair","Heal back the chip.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        SKIRMISHER:{ahead:[I("Thornmail","Taunt + returns beat any auto-based duelist."),I("Randuin's Omen","AS slow doubles the denial."),I("Sunfire Aegis","Burn the extended duel.")],behind:[I("Randuin's Omen","Break their DPS math."),I("Thornmail","Grievous wounds vs their lifesteal."),I("Spirit Visage","Sustain the attrition.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        BURST_MAGE:{ahead:[I("Kaenic Rookern","Magic shield blanks the rotation — taunt the aftermath."),I("Sunfire Aegis","Burn while they wait on cooldowns."),I("Jak'Sho, The Protean","Ramp resists across the fight.")],behind:[I("Kaenic Rookern","Rush the magic shield — AP is your hard matchup."),I("Spirit Visage","MR + sustain through the poke."),I("Force of Nature","Stack MR + speed.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        BATTLEMAGE:{ahead:[I("Kaenic Rookern","Shield resets every engage window."),I("Spirit Visage","Font of Life sustains the war."),I("Force of Nature","Stack MR against the drain.")],behind:[I("Force of Nature","MR + speed answers the whole kit."),I("Kaenic Rookern","Shield the ramp."),I("Spirit Visage","Amplify your sustain.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        ARTILLERY:{ahead:[I("Force of Nature","Powerball + MR crosses the poke zone."),I("Sunfire Aegis","Burn them once you arrive."),I("Kaenic Rookern","Shield resets between volleys.")],behind:[I("Force of Nature","Required mobility through the poke."),I("Kaenic Rookern","Shield the approach."),I("Spirit Visage","Sustain back the chip.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        MARKSMAN:{ahead:[I("Thornmail","The dream matchup — taunted ADCs solo themselves."),I("Randuin's Omen","Crit reduction stacks the humiliation."),I("Jak'Sho, The Protean","Resists past their pen curve.")],behind:[I("Thornmail","Still the answer — anti-heal their lifesteal."),I("Randuin's Omen","Blank their DPS window."),I("Sunfire Aegis","Burn while they auto you.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        ENCHANTER:{ahead:[I("Thornmail","Anti-heal the sustain package — taunt through shields."),I("Sunfire Aegis","Burn outlasts the shield budget."),I("Jak'Sho, The Protean","Out-scale the value war.")],behind:[I("Thornmail","Grievous wounds is the win condition."),I("Spirit Visage","Out-sustain their value."),I("Randuin's Omen","Slow their protected carry.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        CATCHER:{ahead:[I("Thornmail","A hook onto Rammus is a self-taunt — punish it."),I("Randuin's Omen","Slow the follow-up burst."),I("Sunfire Aegis","Burn the engage that follows.")],behind:[I("Randuin's Omen","Blank the follow-up window."),I("Kaenic Rookern","Shield vs AP catchers."),I("Spirit Visage","Sustain the repeated picks.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        VANGUARD:{ahead:[I("Thornmail","Anti-heal their sustain engage — out-taunt the wombo."),I("Jak'Sho, The Protean","Resist drain wins the tank war."),I("Sunfire Aegis","Burn stacks in the extended fight.")],behind:[I("Kaenic Rookern","Shield the AP half of their engage."),I("Randuin's Omen","Slow their wombo follow-up."),I("Force of Nature","Speed + MR to counter-engage.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        WARDEN:{ahead:[I("Sunfire Aegis","Burn cracks the peel stalemate slowly."),I("Jak'Sho, The Protean","Out-resist the resist war."),I("Thornmail","Anti-heal their protected carry.")],behind:[I("Spirit Visage","Sustain the attrition stalemate."),I("Thornmail","Anti-heal to make progress."),I("Force of Nature","Powerball flank angles.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
        SPECIALIST:{ahead:[I("Thornmail","Most gimmicks still auto-attack — taunt punishes all of them."),I("Kaenic Rookern","Shield the surprise burst."),I("Sunfire Aegis","Burn whatever they're doing.")],behind:[I("Kaenic Rookern","Shield what you can't predict."),I("Randuin's Omen","Slow the gimmick down."),I("Force of Nature","Speed to just roll away.")],runes:{...RAMMUS_JGL_DEFAULT_RUNES}},
      },
    },
  },
};

// Support, added 2026-11-30 at the owner's request from Skill Capped's "The MOST OP Off Meta
// Strategies to CLIMB FAST For End of Season 16" (30 Nov 2026), Support chapter (10:46-12:44):
// Aftershock, Thornmail rush into Dead Man's Plate, roam off resets, level 6 R from range.
// lolalytics 16.23 Emerald+ (1,544 games, C- tier): Celestial Opposition 54% of support items,
// Thornmail second 74%, then Protoplasm 12.8% / Dead Man's Plate 12.1% / Jak'Sho 12.0%,
// Plated Steelcaps 43%, Flash + Ignite 51% (the Support default for his class), W > E > Q.
// Hardest matchups: Karma, Rakan, Morgana (40-43%). Kit check (16.23): R's range grows with
// his Move Speed. The class lists are the Jungle role's (the same tank answers), on the
// support page.
RAMMUS.roles.Support = {
  bans:["Karma","Rakan","Morgana"], replacements:["Alistar","Leona","Nautilus"],
  role:"Roaming Taunt Tank",
  corePath:"Celestial Opposition  ›  Thornmail  ›  Plated Steelcaps  ›  Dead Man's Plate",
  coreNote:"Rammus Support is about roams, not lane. Your taunt shuts down engage supports diving your carry, but lane is your weak point, so aim to stay even. Thornmail first, Dead Man's Plate for even more roaming speed.",
  sideItems:["Protoplasm Harness","Jak'Sho, The Protean","Mercury's Treads","Randuin's Omen","Kaenic Rookern","Force of Nature"],
  skillOrder:["W","E","Q"],
  playTips:{
    source:"Skill Capped, \"The MOST OP Off Meta Strategies to CLIMB FAST For End of Season 16\" (30 Nov 2026).",
    tips:[
      { phase:"Lane", text:"Lane is your weak point, especially into two ranged champions. Aim to stay even rather than win it." },
      { phase:"Early game", text:"Coming back from a reset, check the map: if an enemy laner is shoving, roam there and gank with Powerball from lane. If your laners are shoving, go back bot." },
      { phase:"Mid game", text:"From level 6, roll down mid and R the enemy mid laner. R's range grows with your Move Speed, so Powerball and boots from base reach a long way." },
      { phase:"Teamfights", text:"Taunt the engage support or diver the moment they jump onto your carry." },
    ],
  },
  data: Object.fromEntries(Object.entries(RAMMUS.roles.Jungle.data).map(
    ([klass, page]) => [klass, { ...page, runes:{ ...RAMMUS_SUP_DEFAULT_RUNES } }])),
};

export default RAMMUS;
