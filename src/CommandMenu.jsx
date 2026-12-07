// ─────────────────────────────────────────────────────────────────────────────
//  CommandMenu.jsx — Ctrl+K: jump to any champion and lane, or any page.
//
//  Type a name, with a lane word if you like ("darius jg", "tf mid"), or a page
//  ("tier", "draft", "settings"). Up and Down move, Enter opens, Esc closes.
//  Outside champ select a champion also offers "vs" against the one on screen
//  (`me`): the button on its row, Shift+Enter, or typing "darius vs trynda".
//  The matching lives in data/commandSearch.js.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from "react";
import { inGame as T } from "./theme.js";
import { searchCommands, versusRows } from "./data/commandSearch.js";

export const Kbd = ({ children }) => (
  <kbd style={{ font:`600 10.5px ${T.font}`, color:T.faint, background:"rgba(255,255,255,.06)",
    border:`1px solid ${T.rule}`, borderRadius:"5px", padding:"1px 5px", lineHeight:"15px",
    fontVariantNumeric:"tabular-nums" }}>{children}</kbd>
);

export default function CommandMenu({ entries, current, me = null, champImg, onChamp, onVersus, onClose }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const results = searchCommands(entries, query, { current, me });
  const versus = versusRows(results, me);
  const sel = Math.min(active, Math.max(results.length - 1, 0));

  // Keep the highlighted row in view while moving with the arrow keys
  useEffect(() => {
    listRef.current?.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block:"nearest" });
  }, [sel]);

  const run = (e) => {
    if (!e) return;
    onClose();
    if (e.kind === "champ") onChamp(e.champ, e.lane);
    else if (e.kind === "versus") onVersus(e.champ, e.lane, e.foe);
    else e.page.act();
  };
  const runVersus = (e) => { onClose(); onVersus(me.champ, me.lane, e.champ); };
  const onKey = (ev) => {
    if (ev.key === "ArrowDown") { ev.preventDefault(); setActive(Math.min(sel + 1, results.length - 1)); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); setActive(Math.max(sel - 1, 0)); }
    else if (ev.key === "Enter") {
      ev.preventDefault();
      const e = results[sel];
      if (ev.shiftKey && e && versus.has(e.id)) runVersus(e); else run(e);
    }
    else if (ev.key === "Escape") { ev.preventDefault(); onClose(); }
  };

  const face = (c, size = 28) => (
    <img src={champImg(c.display)} alt="" width={size} height={size} loading="lazy"
      style={{ borderRadius:"7px", flex:"none", background:T.raised, display:"block" }} />
  );

  return (
    <div onMouseDown={onClose} style={{ position:"fixed", inset:0, zIndex:200, background:"rgba(10,10,12,.55)",
      display:"flex", justifyContent:"center", alignItems:"flex-start", paddingTop:"8px" }}>
      <div role="dialog" aria-label="Go to a champion or page" onMouseDown={(ev) => ev.stopPropagation()}
        style={{ width:"min(560px, calc(100vw - 32px))", background:T.surface, borderRadius:"14px",
          border:`1px solid ${T.rule}`, boxShadow:"0 24px 64px rgba(0,0,0,.6)", overflow:"hidden",
          fontFamily:T.font, color:T.text }}>
        <input autoFocus value={query} onKeyDown={onKey}
          onChange={(ev) => { setQuery(ev.target.value); setActive(0); }}
          placeholder={me ? "Champion, or vs an opponent" : "Champion, lane or page"}
          aria-label="Search champions and pages"
          style={{ width:"100%", boxSizing:"border-box", border:0, outline:"none", background:"transparent",
            padding:"16px 18px", font:`500 15px ${T.font}`, color:T.text, borderBottom:`1px solid ${T.rule}` }} />
        <div ref={listRef} role="listbox" style={{ maxHeight:"min(420px, 60vh)", overflowY:"auto", padding:"6px" }}>
          {results.length === 0 && (
            <div style={{ padding:"18px 12px", color:T.faint, fontSize:"13px" }}>Nothing matches “{query}”.</div>
          )}
          {results.map((e, i) => (
            <div key={e.id} data-row={i} role="option" aria-selected={i === sel}
              onMouseMove={() => i !== sel && setActive(i)} onClick={() => run(e)}
              style={{ display:"flex", alignItems:"center", gap:"12px", padding:"8px 10px", borderRadius:"9px",
                cursor:"pointer", background: i === sel ? T.active : "transparent" }}>
              {e.kind === "champ" ? face(e.champ)
                : e.kind === "versus" ? <span style={{ display:"flex", gap:"4px", flex:"none" }}>{face(e.champ)}{face(e.foe)}</span>
                : <span style={{ width:"28px", height:"28px", borderRadius:"7px", flex:"none", background:T.raised,
                    display:"grid", placeItems:"center", color:T.faint, fontSize:"13px" }}>›</span>}
              <span style={{ fontSize:"14px", fontWeight:600 }}>{e.label}</span>
              <span style={{ marginLeft:"auto", fontSize:"12px", color:T.faint }}>
                {e.kind === "page" ? "Page" : e.lane}
              </span>
              {versus.has(e.id) && (
                <button type="button" tabIndex={-1} onClick={(ev) => { ev.stopPropagation(); runVersus(e); }}
                  aria-label={`${me.champ.display} vs ${e.champ.display}`} title={`${me.champ.display} vs ${e.champ.display}`}
                  style={{ display:"flex", alignItems:"center", gap:"6px", border:`1px solid ${T.rule}`, borderRadius:"9px",
                    background:T.raised, color:T.text, font:`600 12px ${T.font}`, padding:"3px 5px", cursor:"pointer", flex:"none" }}>
                  {face(me.champ, 22)} vs {face(e.champ, 22)}
                </button>
              )}
            </div>
          ))}
        </div>
        <div style={{ display:"flex", gap:"14px", padding:"8px 14px", borderTop:`1px solid ${T.rule}`,
          fontSize:"11px", color:T.faint, alignItems:"center" }}>
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> move</span>
          <span><Kbd>Enter</Kbd> open</span>
          {versus.size > 0 && <span><Kbd>Shift</Kbd> <Kbd>Enter</Kbd> vs</span>}
          <span><Kbd>Esc</Kbd> close</span>
          <span style={{ marginLeft:"auto" }}><Kbd>Ctrl</Kbd> <Kbd>K</Kbd></span>
        </div>
      </div>
    </div>
  );
}
