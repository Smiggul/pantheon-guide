// Finished items the game does not let one player own together (they share a limited
// passive). Checked 2026-12-07 against lolalytics' item sets (30 days, Silver, Gold and
// Emerald+): no two in a group are finished together in more than a handful of games.
const GROUPS = [
  ["Lord Dominik's Regards", "Mortal Reminder", "Serylda's Grudge", "Black Cleaver", "Terminus"],   // Fatality
  ["Trinity Force", "Iceborn Gauntlet", "Lich Bane", "Essence Reaver", "Dusk and Dawn", "Bloodsong"], // Spellblade
  ["Sterak's Gage", "Maw of Malmortius", "Immortal Shieldbow", "Archangel's Staff", "Seraph's Embrace", "Protoplasm Harness"], // Lifeline
  ["Ravenous Hydra", "Titanic Hydra", "Profane Hydra", "Stridebreaker"],                            // Hydra
  ["Banshee's Veil", "Edge of Night"],                                                              // Annul
  ["Void Staff", "Cryptbloom", "Bloodletter's Curse", "Terminus"],                                  // Blight
  ["Sunfire Aegis", "Hollow Radiance"],                                                             // Immolate
  // Tear items: the game allows a second once the first is stacked, but hardly anyone buys two.
  ["Manamune", "Archangel's Staff", "Winter's Approach", "Whispering Circlet", "Seraph's Embrace", "Muramana", "Fimbulwinter"],
].map((g) => new Set(g));

/** Can one player not own both? (An item does not clash with itself.) */
export const itemsClash = (a, b) => a !== b && GROUPS.some((g) => g.has(a) && g.has(b));
