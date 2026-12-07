// ─────────────────────────────────────────────────────────────────────────────
//  commandSearch.js — what the Ctrl+K command menu finds for a query.
//
//  Entries are one per champion and lane ("Darius · Jungle") plus the app's
//  pages. A query is words: a lane word (top, jg, mid, adc, supp...) narrows
//  champions to that lane, the rest must match the name. Punctuation and spaces
//  in names are ignored ("kaisa" finds Kai'Sa, "leesin" finds Lee Sin), and
//  initials work for two-word names ("tf" finds Twisted Fate).
//
//  "vs" splits a query into your side and theirs: "darius vs trynda", or just
//  "vs trynda" for the champion on screen. `me` ({champ, lane}) is that champion;
//  without it (champ select) there is no versus.
// ─────────────────────────────────────────────────────────────────────────────

const LANE_WORDS = {
  top: "Top", jungle: "Jungle", jg: "Jungle", jung: "Jungle", jgl: "Jungle",
  mid: "Mid", middle: "Mid", bot: "Bot", adc: "Bot", bottom: "Bot",
  support: "Support", supp: "Support", sup: "Support",
};

const flat = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const initials = (s) => String(s || "").split(/[\s'.&-]+/).filter(Boolean).map((w) => w[0].toLowerCase()).join("");

/** How well one name matches the query text: 0 means no match, higher is better. */
function nameScore(name, text) {
  if (!text) return 1;
  const n = flat(name);
  if (n === text) return 5;
  if (n.startsWith(text)) return 4;
  if (initials(name) === text && text.length > 1) return 3;
  if (String(name).toLowerCase().split(/[\s'.&-]+/).some((w) => flat(w).startsWith(text))) return 2;
  return n.includes(text) ? 1 : 0;
}

/** Every entry the menu can show: champions per lane first, then pages. */
export function commandEntries(champs, pages) {
  const out = [];
  for (const c of champs) {
    // Some rosters list their lanes only as role keys (Sett, Wukong, Rek'Sai...)
    const lanes = c.lanes?.length ? c.lanes : Object.keys(c.roles || {});
    for (const lane of lanes.length ? lanes : [null]) {
      out.push({ kind: "champ", id: `${c.id}|${lane || ""}`, label: c.display, lane, champ: c });
    }
  }
  for (const p of pages) out.push({ kind: "page", id: `page|${p.id}`, label: p.label, page: p, words: p.words || "" });
  return out;
}

const VS_WORDS = new Set(["vs", "vs.", "versus"]);

/** "a vs b" -> one entry per opponent matching b, for the champion matching a (or the one on screen). */
function searchVersus(entries, left, right, me, limit) {
  const mine = left.length ? searchCommands(entries, left.join(" "), { limit: 400 }).find((e) => e.kind === "champ") : me;
  if (!mine?.champ) return [];
  const lane = mine.lane;
  const found = right.length
    ? searchCommands(entries, right.join(" "), { limit: 400 }).filter((e) => e.kind === "champ")
    : entries.filter((e) => e.kind === "champ" && e.lane === lane);
  const seen = new Set([mine.champ.id]);
  return found.filter((e) => !seen.has(e.champ.id) && seen.add(e.champ.id)).slice(0, limit)
    .map((e) => ({ kind: "versus", id: `vs|${mine.champ.id}|${lane || ""}|${e.champ.id}`,
      label: `${mine.champ.display} vs ${e.champ.display}`, champ: mine.champ, lane, foe: e.champ }));
}

/** Ids of the rows that offer "vs": one per opponent, on your lane when they play it. */
export function versusRows(results, me) {
  const pick = new Map();
  if (me?.champ) for (const e of results) {
    if (e.kind !== "champ" || e.champ.id === me.champ.id) continue;
    if (!pick.has(e.champ.id) || e.lane === me.lane) pick.set(e.champ.id, e.id);
  }
  return new Set(pick.values());
}

/** The entries for a query, best first. An empty query shows the pages and the current champion. */
export function searchCommands(entries, query, { current, me = null, limit = 40 } = {}) {
  const words = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const at = me ? words.findIndex((w) => VS_WORDS.has(w)) : -1;
  if (at >= 0) return searchVersus(entries, words.slice(0, at), words.slice(at + 1), me, limit);
  const lane = words.map((w) => LANE_WORDS[w]).find(Boolean) || null;
  const text = flat(words.filter((w) => !LANE_WORDS[w]).join(""));
  if (!text && !lane) {
    const mine = entries.filter((e) => e.kind === "champ" && e.champ.id === current);
    return [...entries.filter((e) => e.kind === "page"), ...mine].slice(0, limit);
  }
  const scored = [];
  entries.forEach((e, order) => {
    if (e.kind === "champ") {
      if (lane && e.lane !== lane) return;
      const s = nameScore(e.label, text);
      if (s) scored.push({ e, s, order });
    } else if (!lane) {
      const s = Math.max(nameScore(e.label, text), e.words.split(/\s+/).some((w) => w && w.startsWith(text)) ? 2 : 0);
      if (s) scored.push({ e, s: s + 0.5, order });   // a page beats a champion on the same score
    }
  });
  scored.sort((a, b) => b.s - a.s || a.order - b.order);
  return scored.slice(0, limit).map((x) => x.e);
}
