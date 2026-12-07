// ─────────────────────────────────────────────────────────────────────────────
//  CountersTab.jsx — the champion page's Counters tab: who is best to play
//  against, who is hardest, who to ban, then every lane matchup. Win rates come
//  from data/matchupRates.js at the player's rank; a click opens that matchup's
//  build. With an opponent chosen, its ability notes (data/abilityInteractions.js)
//  lead. Replaced the trait-scored Counter picker (the owner, 2026-12-07).
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from "react";
import { inGame as T } from "./theme.js";
import { card as cardStyle, h2 as h2Style } from "./forgeStyle.js";
import { matchup } from "./data/counterPicker.js";
import { bestInto, hardestInto } from "./data/matchupRates.js";

const GOOD = "#6fd08c", BAD = "#f08a80";

export default function CountersTab({ champ, rows, bans, foe, champByDd, champImg, layout, onPick }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const known = rows.filter((r) => champByDd[r.dd]);
  const all = q ? known.filter((r) => champByDd[r.dd].display.toLowerCase().includes(q)) : known;
  const banRows = bans.map((name) => known.find((r) => champByDd[r.dd].display === name)).filter(Boolean);
  const foeNotes = foe ? matchup(champ.dd, foe.dd) : null;
  const notes = foeNotes ? [...foeNotes.youNotes.map((n) => ({ ...n, good: true })), ...foeNotes.theyNotes] : [];

  const tile = (r) => {
    const c = champByDd[r.dd];
    const on = foe?.dd === r.dd;
    return (
      <button key={r.dd} type="button" disabled={!onPick} onClick={() => onPick(c)} aria-pressed={on}
        title={onPick ? `${champ.display} vs ${c.display}` : undefined}
        style={{ display:"flex", alignItems:"center", gap:"10px", minWidth:0, border:0, borderRadius:"10px", padding:"6px 10px 6px 6px",
          textAlign:"left", background: on ? T.active : T.raised, boxShadow: on ? `inset 0 0 0 2px ${T.text}` : "none", color:T.text, font:`500 14px/18px ${T.font}`,
          cursor: onPick ? "pointer" : "default" }}>
        <img src={champImg(c.dd)} alt="" width="40" height="40" loading="lazy" draggable={false}
          style={{ borderRadius:"8px", flex:"none", display:"block" }} />
        <span style={{ minWidth:0, flex:1 }}>
          <span style={{ display:"block", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.display}</span>
          <span style={{ display:"block", fontSize:"12px", color:T.faint, fontVariantNumeric:"tabular-nums" }}>{r.games.toLocaleString("en-US")} games</span>
        </span>
        <b style={{ fontWeight:600, fontVariantNumeric:"tabular-nums", flex:"none" }}>{r.wr.toFixed(1)}%</b>
      </button>
    );
  };
  const grid = (min) => ({ display:"grid", gap:"8px", gridTemplateColumns:`repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))` });
  const section = (title, colour, list) => list.length > 0 && (
    <section style={cardStyle(layout === "wide" ? 20 : 14)}>
      <h2 style={{ ...h2Style, color:colour, marginBottom:"12px" }}>{title}</h2>
      <div style={grid(190)}>{list.map(tile)}</div>
    </section>
  );

  return (
    <div style={{ display:"grid", gap: layout === "wide" ? "20px" : "12px", marginTop:"12px" }}>
      {notes.length > 0 && (
        <section style={cardStyle(layout === "wide" ? 20 : 14)}>
          <h2 style={{ ...h2Style, marginBottom:"12px" }}>vs {foe.display}</h2>
          <div style={{ ...grid(320), gap:"14px 24px" }}>
            {notes.map((n, i) => (
              <div key={i} style={{ fontSize:"13px", lineHeight:"19px", color:T.muted }}>
                <b style={{ color: n.good ? GOOD : BAD, fontWeight:600 }}>{n.abilities.join(" · ")}</b>
                <div>{n.why}</div>
                {n.cue && <div style={{ color:T.text }}>Watch for: {n.cue}</div>}
              </div>
            ))}
          </div>
        </section>
      )}
      <div style={{ display:"grid", gap: layout === "wide" ? "20px" : "12px", alignItems:"start",
        gridTemplateColumns: layout === "wide" ? "repeat(3, minmax(0, 1fr))" : "minmax(0, 1fr)" }}>
        {section("Best to play against", GOOD, bestInto(known, 6))}
        {section("Hardest", BAD, hardestInto(known, 6))}
        {section("Best bans", T.text, banRows)}
      </div>
      <section style={cardStyle(layout === "wide" ? 20 : 14)}>
        <div style={{ display:"flex", alignItems:"center", gap:"12px", flexWrap:"wrap", marginBottom:"12px" }}>
          <h2 style={h2Style}>All matchups</h2>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a champion" aria-label="Find a champion"
            style={{ marginLeft:"auto", width:"min(220px, 100%)", boxSizing:"border-box", padding:"8px 12px", borderRadius:"8px", border:0,
              background:T.raised, color:T.text, font:`500 14px ${T.font}` }} />
        </div>
        {all.length ? <div style={grid(200)}>{all.map(tile)}</div>
          : <p style={{ margin:0, color:T.faint, fontSize:"13px" }}>Not enough games against “{query.trim()}”.</p>}
      </section>
    </div>
  );
}
