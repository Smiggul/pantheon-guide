import { I } from "../runeHelpers.js";

const GALIO_MID_DEFAULT_RUNES = {
  keystone:       "Stormraider's Surge",
  primary:        "Sorcery",
  primaryRunes:   ["Manaflow Band","Transcendence","Scorch"],
  secondary:      "Resolve",
  secondaryRunes: ["Second Wind","Unflinching"],
  shards:         ["Ability Haste","Adaptive Force","Health (scaling)"],
  reason:         "Stormraider's Surge procs off Galio's Q-E-auto trade chunks and surges him into or out of the fight — mobility his kit otherwise rents from Flash. Manaflow Band funds the Q poke war, Transcendence feeds the taunt cooldown his whole playmaking runs on, Scorch wins early trades, and Second Wind + Unflinching stabilise the AD-assassin matchups he's drafted to answer. He's the anti-magic anti-dive mid: taunt their engage, ult your side lanes, repeat.",
};

const GALIO_SUP_DEFAULT_RUNES = {
  keystone:       "Aftershock",
  primary:        "Resolve",
  primaryRunes:   ["Shield Bash","Bone Plating","Unflinching"],
  secondary:      "Sorcery",
  secondaryRunes: ["Nimbus Cloak","Transcendence"],
  shards:         ["Ability Haste","Adaptive Force","Health (scaling)"],
  reason:         "Support Galio runs a completely different page: Aftershock fires on every E knockup and W taunt, covering the seconds he spends as the engage button. Shield Bash adds damage off his passive magic shield cycling, Bone Plating survives the counter-burst, Unflinching keeps the taunt chain unstoppable, Nimbus Cloak turns Flash-taunt into a speed play, and Transcendence keeps Hero's Entrance available for every side-lane fight his roaming pattern hunts.",
};

const GALIO_TOP_DEFAULT_RUNES = {
  keystone:       "Arcane Comet",
  primary:        "Sorcery",
  primaryRunes:   ["Manaflow Band","Transcendence","Scorch"],
  secondary:      "Domination",
  secondaryRunes: ["Sudden Impact","Ultimate Hunter"],
  shards:         ["Adaptive Force","Adaptive Force","Health (scaling)"],
  reason:         "Arcane Comet and Scorch land off every Q, so you win lane trades from range. Manaflow Band pays for the Q spam, Transcendence brings taunt back sooner, Sudden Impact adds burst after Justice Punch, and Ultimate Hunter shortens Hero's Entrance.",
};

const GALIO_TOP_TANK_RUNES = {
  keystone:       "Aftershock",
  primary:        "Resolve",
  primaryRunes:   ["Shield Bash","Bone Plating","Overgrowth"],
  secondary:      "Sorcery",
  secondaryRunes: ["Manaflow Band","Scorch"],
  shards:         ["Ability Haste","Health (scaling)","Tenacity"],
  reason:         "Aftershock triggers off every taunt and Hero's Entrance, so you soak the fight you start. Shield Bash and Bone Plating win short trades, Overgrowth stacks health, and Manaflow Band and Scorch keep the Q poke going.",
};

// ══════════════════════════════════════════════════════════════════════════
//  GALIO — Colossus: Anti-Magic Playmaker  (A/S Mid / B Support 26.14)
// ══════════════════════════════════════════════════════════════════════════

export default {
  id:"galio", display:"Galio", dd:"Galio",
  color:"#3a4a5a", glow:"#90b0d0",
  lanes:["Mid","Support","Top"],
  altBuilds:{
    Mid:[{
      label:"Abyssal Mask magic amp", tag:"alt",
      corePath:"Abyssal Mask  ›  Mercury's Treads  ›  Imperial Mandate  ›  Zhonya's Hourglass",
      // Research: Only about 2-3% of Galio mids rush it, but on lolalytics it has won 3-5 points more than
      //   Rocketbelt-first at the same item count on both 26.19 and 26.20, on roughly 1,000-2,000 games per patch:
      //   a consistent lean rather than proof. Most players who rush it go Mercury's Treads and Imperial Mandate
      //   into Zhonya's.
      coreNote:"Abyssal Mask instead of Hextech Rocketbelt: it amplifies the magic damage enemies around you take, and Imperial Mandate marks whoever you taunt or ult. It has won a few points more than Rocketbelt first, though few players run it. The rest follows the main build: Mercury's Treads and Imperial Mandate into Zhonya's. Take it only when your team deals magic damage (a mage bot, an AP top or jungle); into an all-physical team, Rocketbelt or Hollow Radiance is better.",
      runes:{...GALIO_MID_DEFAULT_RUNES},
      sideItems:["Riftmaker","Hollow Radiance","Kaenic Rookern","Thornmail","Plated Steelcaps"],
    }],
    Top:[{
      label:"Aftershock tank", tag:"alt",
      corePath:"Mercury's Treads  ›  Hollow Radiance  ›  Imperial Mandate  ›  Kaenic Rookern",
      // The owner's Galio top tank build (10 Dec 2026), replacing the earlier Stormraider's/Abyssal Mask tank alt
      //   (a mid guide adapted to top): Doran's Helm start, Mercury's > Hollow Radiance > Imperial Mandate, then
      //   Kaenic Rookern or Abyssal Mask; Randuin's / Zhonya's / Thornmail; Frozen Heart / Rabadon's / Jak'Sho.
      coreNote:"Start Doran's Helm. The frontline version: Aftershock and Hollow Radiance instead of full AP. Take it when your team needs a tank. Fourth item Kaenic Rookern, or Abyssal Mask when your team has magic damage. Then Randuin's Omen, Zhonya's Hourglass or Thornmail, and finish with Frozen Heart, Rabadon's Deathcap or Jak'Sho.",
      runes:{...GALIO_TOP_TANK_RUNES},
      sideItems:["Abyssal Mask","Randuin's Omen","Zhonya's Hourglass","Thornmail","Frozen Heart","Rabadon's Deathcap","Jak'Sho, The Protean"],
    }],
  },
  roles:{
    Mid:{
      bans:["Zed","Talon","Yasuo"], replacements:["Lissandra","Vex","Annie"],
      role:"Anti-Magic Roam Colossus",
      corePath:"Hextech Rocketbelt  ›  Mercury's Treads  ›  Imperial Mandate  ›  Zhonya's Hourglass",
      // Research: Hollow Radiance is the other common first item, about as popular as Rocketbelt and a point or two behind
      //   it at equal item counts.
      coreNote:"Galio is a teamfight-first mid: taunt is the best engage-and-peel spell in the lane, and Hero's Entrance turns side-lane skirmishes into a 5v4. Hextech Rocketbelt lets you taunt-engage without Flash, Imperial Mandate turns your CC into team damage, and Zhonya's covers the always-in-the-middle positioning; Riftmaker closes. Take Hollow Radiance first instead when the enemy mid and jungle both deal magic damage. Shove mid, watch the map, and fly in when a fight starts.",
      sideItems:["Hollow Radiance","Riftmaker","Spirit Visage","Thornmail","Force of Nature","Rabadon's Deathcap","Kaenic Rookern"],
      data:{
        JUGGERNAUT:{ahead:[I("Imperial Mandate","Taunt-proc them for your whole team."),I("Riftmaker","Out-sustain the brawl they want."),I("Hextech Rocketbelt","Dash spacing controls the trade tempo.")],behind:[I("Thornmail","Anti-heal their sustain trades."),I("Zhonya's Hourglass","Stasis covers the landed engage."),I("Spirit Visage","Amplify your shield-heal loop.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        DIVER:{ahead:[I("Hextech Rocketbelt","Counter-taunt their engage — the dive dies mid-air."),I("Imperial Mandate","Proc the whole failed dive."),I("Zhonya's Hourglass","Stasis wastes their commitment.")],behind:[I("Zhonya's Hourglass","Stasis answers the all-in."),I("Kaenic Rookern","Shield vs AP divers."),I("Spirit Visage","Sustain repeated attempts.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        ASSASSIN:{ahead:[I("Zhonya's Hourglass","Taunt + stasis — two answers to one combo."),I("Imperial Mandate","Proc them every time they try."),I("Riftmaker","Drain back their chip.")],behind:[I("Zhonya's Hourglass","Rush — stasis plus taunt is the matchup."),I("Kaenic Rookern","Magic shield vs AP assassins."),I("Thornmail","Vs AD assassins with Steelcaps logic.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        SKIRMISHER:{ahead:[I("Riftmaker","The extended duel favors the colossus with drain."),I("Imperial Mandate","Taunt-proc their duel attempts."),I("Hextech Rocketbelt","Dash denies their spacing.")],behind:[I("Thornmail","Anti-heal their sustain loop."),I("Zhonya's Hourglass","Deny the all-in window."),I("Spirit Visage","Out-sustain the attrition.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        BURST_MAGE:{ahead:[I("Kaenic Rookern","Passive + shield — their magic burst hits a wall."),I("Imperial Mandate","Taunt-proc their whiffed rotation."),I("Riftmaker","Drain the cooldown gap.")],behind:[I("Kaenic Rookern","Rush the magic shield — it's your matchup."),I("Zhonya's Hourglass","Survive the rotation."),I("Spirit Visage","MR + healing through the poke.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        BATTLEMAGE:{ahead:[I("Kaenic Rookern","Your passive eats their whole damage profile."),I("Riftmaker","Out-drain the drain mage."),I("Imperial Mandate","Proc their zone-stand pattern.")],behind:[I("Kaenic Rookern","MR shield answers the ramp."),I("Spirit Visage","Amplify your sustain."),I("Force of Nature","Stack MR + speed.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        ARTILLERY:{ahead:[I("Hextech Rocketbelt","Dash + taunt erases their range advantage."),I("Kaenic Rookern","Their poke feeds your shield."),I("Imperial Mandate","Proc them at every taunt window.")],behind:[I("Kaenic Rookern","Shield the poke war."),I("Force of Nature","MR + speed crosses the zone."),I("Zhonya's Hourglass","Covers the caught approach.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        MARKSMAN:{ahead:[I("Hextech Rocketbelt","Dash-taunt deletes the ranged top's kiting."),I("Imperial Mandate","Proc them for your jungler."),I("Riftmaker","Sustain through the chip.")],behind:[I("Thornmail","Return damage on every auto."),I("Zhonya's Hourglass","Stasis their focus fire."),I("Force of Nature","Speed to finally reach them.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        ENCHANTER:{ahead:[I("Imperial Mandate","Your CC procs beat their shield value."),I("Riftmaker","Out-sustain the value war."),I("Rabadon's Deathcap","Burst through the budget.")],behind:[I("Thornmail","Anti-heal the sustain package."),I("Zhonya's Hourglass","Cover the counter-focus."),I("Spirit Visage","Your sustain beats their poke.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        CATCHER:{ahead:[I("Hextech Rocketbelt","Taunt outranges the hook when you dash first."),I("Imperial Mandate","Proc the whiffing catcher."),I("Kaenic Rookern","Shield eats the poke setup.")],behind:[I("Zhonya's Hourglass","Stasis the caught scenario."),I("Kaenic Rookern","Shield vs AP catchers."),I("Spirit Visage","Sustain the pick attempts.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        VANGUARD:{ahead:[I("Imperial Mandate","Your taunt procs their whole engage line for the team."),I("Riftmaker","True damage cracks the tank mirror."),I("Hextech Rocketbelt","Counter-engage on your timing.")],behind:[I("Kaenic Rookern","Shield the AP half of their engage."),I("Thornmail","Anti-heal their sustain engage."),I("Force of Nature","Speed + MR to counter-engage.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        WARDEN:{ahead:[I("Riftmaker","True damage cracks the peel-tank stall."),I("Imperial Mandate","Taunt-proc through the peel."),I("Rabadon's Deathcap","Out-scale the mitigation budget.")],behind:[I("Riftmaker","Required true damage vs stacked resists."),I("Spirit Visage","Sustain the stalemate."),I("Thornmail","Anti-heal their protected carry.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
        SPECIALIST:{ahead:[I("Hextech Rocketbelt","Dash-taunt answers most gimmicks."),I("Imperial Mandate","Proc whatever they're doing."),I("Riftmaker","Sustain through the tricks.")],behind:[I("Kaenic Rookern","Shield the surprise burst."),I("Zhonya's Hourglass","Covers the unreadable window."),I("Spirit Visage","Sustain through the unfamiliar.")],runes:{...GALIO_MID_DEFAULT_RUNES}},
      },
    },
    Support:{
      bans:["Zyra","Lux","Xerath"], replacements:["Alistar","Rell","Nautilus"],
      skillOrder:["W","E","Q"], // Support Galio maxes W (shield) first; Mid maxes Q (global Q>W>E)
      role:"Taunt Engage Support",
      corePath:"Celestial Opposition  ›  Plated Steelcaps  ›  Locket of the Iron Solari  ›  Imperial Mandate",
      coreNote:"Support Galio is the engage-tank version: E knockup into W taunt is a two-man combo, and Hero's Entrance means your bot lane never fights alone. Celestial Opposition blunts the counter-burst your dives absorb, Locket shields the team through the follow-up, Imperial Mandate turns every taunt into team damage, and Thornmail closes against lifesteal carries. His passive shield plus Aftershock makes him very durable for a support, so engage freely.",
      sideItems:["Thornmail","Knight's Vow","Redemption","Kaenic Rookern","Randuin's Omen","Zeke's Convergence"],
      data:{
        JUGGERNAUT:{ahead:[I("Imperial Mandate","Taunt-proc them for your carry."),I("Locket of the Iron Solari","Shield the target they walk down."),I("Thornmail","Anti-heal their sustain.")],behind:[I("Thornmail","Cut their healing on every dive."),I("Knight's Vow","Split their damage off your carry."),I("Redemption","Heal the extended fight.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        DIVER:{ahead:[I("Celestial Opposition","Their dive meets your counter-taunt."),I("Locket of the Iron Solari","Shield the dive target mid-air."),I("Imperial Mandate","Proc the whole failed dive.")],behind:[I("Knight's Vow","Split the dive damage onto your shield."),I("Randuin's Omen","Slow the whole dive down."),I("Redemption","Heal through repeated attempts.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        ASSASSIN:{ahead:[I("Locket of the Iron Solari","Shield the carry the moment they jump — taunt the lander."),I("Celestial Opposition","Counter-stats for the counter-engage."),I("Imperial Mandate","Proc them every attempt.")],behind:[I("Knight's Vow","Eat the assassination attempt yourself."),I("Kaenic Rookern","Magic shield vs AP assassins."),I("Randuin's Omen","Slow their reset escape.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        SKIRMISHER:{ahead:[I("Imperial Mandate","Taunt-proc their duel attempts."),I("Thornmail","Anti-heal their sustain mid-fight."),I("Locket of the Iron Solari","Shield the target they stick to.")],behind:[I("Randuin's Omen","AS slow blunts their kit."),I("Knight's Vow","Share the carry's damage."),I("Redemption","Sustain the long fight.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        BURST_MAGE:{ahead:[I("Kaenic Rookern","Passive + shield walls their rotation."),I("Locket of the Iron Solari","Team shield blanks the combo."),I("Imperial Mandate","Taunt-proc the whiff.")],behind:[I("Kaenic Rookern","Rush the magic shield."),I("Locket of the Iron Solari","Shield the rotation or lose a carry."),I("Redemption","Recover the aftermath.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        BATTLEMAGE:{ahead:[I("Kaenic Rookern","Your passive eats their damage profile."),I("Imperial Mandate","Proc their zone-stand pattern."),I("Thornmail","If they splash AD, punish it.")],behind:[I("Kaenic Rookern","MR shield answers the drain."),I("Redemption","Team heal against their zone."),I("Knight's Vow","Split the ramp damage.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        ARTILLERY:{ahead:[I("Celestial Opposition","Cross the poke zone and taunt — they built no answer."),I("Kaenic Rookern","Their poke feeds your shield."),I("Imperial Mandate","Proc them at every window.")],behind:[I("Kaenic Rookern","Shield the poke on approach."),I("Redemption","Recover the chip before the fight."),I("Knight's Vow","Guard the carry they're sieging.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        MARKSMAN:{ahead:[I("Imperial Mandate","Taunt their carry — proc them for yours."),I("Randuin's Omen","Crit reduction on the dive."),I("Thornmail","Return damage on their focus.")],behind:[I("Randuin's Omen","The active blanks their DPS window."),I("Knight's Vow","Split their damage on your carry."),I("Locket of the Iron Solari","Shield the focus target.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        ENCHANTER:{ahead:[I("Imperial Mandate","Your CC procs out-value their shields."),I("Thornmail","Anti-heal the sustain lane."),I("Zeke's Convergence","Convert Hero's Entrance into a damage aura.")],behind:[I("Thornmail","Grievous wounds is the win condition."),I("Redemption","Match their sustain."),I("Knight's Vow","Protect the carry through the poke war.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        CATCHER:{ahead:[I("Celestial Opposition","Your taunt beats their hook — engage first."),I("Locket of the Iron Solari","Shield the caught ally instantly."),I("Imperial Mandate","Proc the whiffing catcher.")],behind:[I("Knight's Vow","Save the caught carry with shared damage."),I("Randuin's Omen","Slow the follow-up burst."),I("Redemption","Recover the failed fight.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        VANGUARD:{ahead:[I("Imperial Mandate","Win the engage mirror — taunt procs their whole line."),I("Thornmail","Anti-heal their sustain engage."),I("Locket of the Iron Solari","Shield through their initiation.")],behind:[I("Kaenic Rookern","Shield the AP half of their engage."),I("Knight's Vow","Split the engage burst."),I("Randuin's Omen","Slow their follow-up wave.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        WARDEN:{ahead:[I("Imperial Mandate","Taunt-proc cracks their peel shell."),I("Thornmail","Anti-heal their protected carry."),I("Zeke's Convergence","Aura damage through the stall.")],behind:[I("Redemption","Sustain the attrition stalemate."),I("Knight's Vow","Guard your carry through the siege."),I("Kaenic Rookern","Shield the poke war.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
        SPECIALIST:{ahead:[I("Celestial Opposition","Generic engage stats answer most gimmicks."),I("Locket of the Iron Solari","Shield the surprise burst."),I("Imperial Mandate","Proc whatever they're doing.")],behind:[I("Kaenic Rookern","Shield what you can't predict."),I("Knight's Vow","Share the unreadable damage."),I("Redemption","Recover from the surprise.")],runes:{...GALIO_SUP_DEFAULT_RUNES}},
      },
    },
    Top:{
      // Bans: the owner's matchup read for Galio top (9 Dec 2026): his three worst lanes with enough games behind them.
      bans:["Ambessa","Darius","Gangplank"], replacements:["Malphite","Cho'Gath","Rumble"],
      role:"Full AP Tank-Shredder",
      corePath:"Liandry's Torment  ›  Sorcerer's Shoes  ›  Cosmic Drive  ›  Luden's Echo",
      // Research (9 Dec 2026): a high-elo full AP Galio top game (YouTube q5AgKJKDtvE) ended Liandry's, Sorcerer's,
      //   Cosmic Drive, Luden's Echo, Void Staff, Abyssal Mask (read from the end screen's slots, so the order is a best
      //   reading), Comet/Manaflow/Transcendence/Scorch + Sudden Impact/Ultimate Hunter, Teleport + Ignite. A written
      //   Season 16 guide pairs the same Luden's/Void/Liandry's core; Doran's Ring start + early Dark Seal come from two
      //   other Galio videos (LONq4yy7fqk, Fdia8VWW-8Y). Q max (global Q>W>E) as in those games. No Riot API numbers yet.
      coreNote:"Full AP Galio top: the Q tornado deals max Health damage that grows with AP, so it shreds tanks, and W still cuts the damage you take as your AP rises. Start Doran's Ring and buy Dark Seal early. Liandry's Torment burns, Luden's Echo bursts, then finish with Void Staff and Abyssal Mask. Win lane with Comet poke, then Teleport or ult into every fight.",
      sideItems:["Void Staff","Abyssal Mask","Zhonya's Hourglass","Banshee's Veil","Spirit Visage","Warmog's Armor","Rabadon's Deathcap"],
      data:{
        JUGGERNAUT:{ahead:[I("Liandry's Torment","Burn them while they walk at you."),I("Void Staff","Pen keeps the Q tornado hurting."),I("Cosmic Drive","Speed keeps you out of reach.")],behind:[I("Zhonya's Hourglass","Stasis wastes their all-in."),I("Plated Steelcaps","Blunt their autos in lane."),I("Thornmail","Cuts their healing.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        DIVER:{ahead:[I("Cosmic Drive","Kite out of their engage."),I("Luden's Echo","Burst them as they land."),I("Liandry's Torment","Burn through their tankiness.")],behind:[I("Zhonya's Hourglass","Stasis the dive."),I("Plated Steelcaps","Blunt their autos in lane."),I("Abyssal Mask","Stay tanky, keep the damage.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        ASSASSIN:{ahead:[I("Luden's Echo","Kill them before they reset."),I("Banshee's Veil","Spell shield blocks their opener."),I("Void Staff","Burst through their MR.")],behind:[I("Zhonya's Hourglass","Stasis answers the combo."),I("Banshee's Veil","Blocks their first spell."),I("Kaenic Rookern","Magic shield vs AP assassins.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        SKIRMISHER:{ahead:[I("Liandry's Torment","Burn wins the long duel."),I("Cosmic Drive","Speed denies their spacing."),I("Luden's Echo","Burst them out of the trade.")],behind:[I("Zhonya's Hourglass","Stasis their all-in window."),I("Plated Steelcaps","Blunt the autos."),I("Thornmail","Cuts their healing.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        BURST_MAGE:{ahead:[I("Abyssal Mask","MR, and they take more magic damage."),I("Luden's Echo","Win the burst race."),I("Void Staff","Pen through their MR.")],behind:[I("Banshee's Veil","Spell shield eats the combo."),I("Kaenic Rookern","Magic shield vs their burst."),I("Mercury's Treads","MR and tenacity in lane.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        BATTLEMAGE:{ahead:[I("Abyssal Mask","Soak their damage, amplify yours."),I("Liandry's Torment","Burn out-damages their drain."),I("Void Staff","Pen through their MR items.")],behind:[I("Kaenic Rookern","Magic shield answers the ramp."),I("Banshee's Veil","Blocks their key spell."),I("Mercury's Treads","MR and tenacity in lane.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        ARTILLERY:{ahead:[I("Cosmic Drive","Speed through the poke zone."),I("Luden's Echo","One E-W combo kills them."),I("Void Staff","Pen through their MR.")],behind:[I("Banshee's Veil","Blocks the poke that starts fights."),I("Kaenic Rookern","Magic shield vs the poke."),I("Zhonya's Hourglass","Covers a caught approach.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        MARKSMAN:{ahead:[I("Luden's Echo","Burst the squishy ranged top."),I("Cosmic Drive","Speed to close the gap."),I("Rabadon's Deathcap","Every combo kills.")],behind:[I("Zhonya's Hourglass","Stasis their focus fire."),I("Plated Steelcaps","Blunt the autos."),I("Thornmail","Return damage on every auto.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        ENCHANTER:{ahead:[I("Liandry's Torment","Burn through their shields."),I("Luden's Echo","Burst past the peel."),I("Void Staff","Pen through their MR.")],behind:[I("Abyssal Mask","MR that still adds damage."),I("Banshee's Veil","Blocks their poke."),I("Kaenic Rookern","Magic shield vs the poke.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        CATCHER:{ahead:[I("Cosmic Drive","Speed dodges their catch."),I("Luden's Echo","Burst them after a miss."),I("Liandry's Torment","Burn through the follow-up.")],behind:[I("Banshee's Veil","Spell shield blocks the catch."),I("Zhonya's Hourglass","Stasis the caught moment."),I("Kaenic Rookern","Magic shield vs AP catchers.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        VANGUARD:{ahead:[I("Liandry's Torment","Burn shreds high-health tanks."),I("Void Staff","Pen through their MR."),I("Rabadon's Deathcap","More AP, bigger Q tornado.")],behind:[I("Liandry's Torment","Still your best item into tanks."),I("Abyssal Mask","Stay tanky, keep the damage."),I("Void Staff","Pen keeps the Q tornado hurting.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        WARDEN:{ahead:[I("Liandry's Torment","Burn cracks the peel tank."),I("Void Staff","Pen through stacked MR."),I("Rabadon's Deathcap","Out-scale their resists.")],behind:[I("Void Staff","Needed against stacked MR."),I("Abyssal Mask","Stay tanky, keep the damage."),I("Zhonya's Hourglass","Stasis covers the long fight.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
        SPECIALIST:{ahead:[I("Liandry's Torment","Burn works on any target."),I("Cosmic Drive","Speed answers most tricks."),I("Luden's Echo","Burst them when they show.")],behind:[I("Banshee's Veil","Blocks the surprise spell."),I("Zhonya's Hourglass","Covers the window you can't read."),I("Abyssal Mask","MR vs AP specialists.")],runes:{...GALIO_TOP_DEFAULT_RUNES}},
      },
    },
  },
};
