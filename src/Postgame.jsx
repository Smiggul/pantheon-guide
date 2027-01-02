import { useEffect, useMemo, useRef, useState } from "react";
import { inGame as T } from "./theme.js";
import { Seg, ItemIcon } from "./ForgeCards.jsx";
import { LANE, card, h2, sub, head, textBtn, layoutOf, champColours } from "./forgeStyle.js";
import { review, scoreboard, tiles, chartLines, buildItemInfo, mmss, KEY_TO_DD } from "./data/postgame.js";
import { CHAMPS } from "./data/champs/index.js";
import { skinThemeOf } from "./data/skinThemes.js";

// ─────────────────────────────────────────────────────────────────────────────
//  Postgame — the breakdown that opens when a ranked or normal game ends, and the
//  "Last game" page. Games are recorded by electron/postgame.cjs and stay on this PC;
//  data/postgame.js works out what to say. Everything compares you with the players
//  of that game only: no rank, no grade, no MVP (Riot allows no made-up skill score),
//  and no other player's name, which the record does not even hold.
//
//  Order (docs/research/2026-11-01-postgame-breakdown.md): the result and your build,
//  what went wrong by time, who was best, your lane, damage, the scoreboard.
// ─────────────────────────────────────────────────────────────────────────────

const LOSS = "#e8776f";
const INFO = buildItemInfo();
const BY_DD = Object.fromEntries(CHAMPS.map((c) => [c.dd, c]));
const nf = (v) => Math.round(v).toLocaleString("en-US");
const num = { fontVariantNumeric: "tabular-nums" };
// Riot's id first: the live game gives champion names in the client's language.
const champOf = (champId, name) => {
  const dd = KEY_TO_DD[champId] || null;
  return { dd, name: (dd && BY_DD[dd]?.display) || name || "Unknown", art: dd || name || "" };
};
const RESULT = { win: ["Victory", T.live], loss: ["Defeat", LOSS], unknown: ["Game over", T.text], remake: ["Remake", T.muted] };
const dayOf = (ms) => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function Face({ champId, name, size, champImg, round = false }) {
  const c = champOf(champId, name);
  const [bad, setBad] = useState(false);
  const box = { width: size, height: size, borderRadius: round ? "50%" : T.radiusIcon, flex: "none", display: "block" };
  return bad || !c.art
    ? <span title={c.name} style={{ ...box, background: T.raised }} />
    : <img src={champImg(c.art)} alt="" title={c.name} draggable={false} onError={() => setBad(true)} style={{ ...box, objectFit: "cover" }} />;
}

// ── the result, your numbers and your build ─────────────────────────────────
function Hero({ rec, build, layout, champImg, itemName }) {
  const me = rec.players.find((p) => p.i === rec.me), opp = rec.players.find((p) => p.i === rec.opp);
  const f = me?.final;
  const c = champOf(me?.champId, me?.champ), foe = opp ? champOf(opp.champId, opp.champ) : null;
  const [word, tone] = RESULT[rec.result] || RESULT.unknown;
  const stat = (label, value) => (
    <div key={label}>
      <div style={{ ...num, fontSize: layout === "narrow" ? "20px" : "24px", lineHeight: "28px", fontWeight: 600 }}>{value}</div>
      <div style={{ color: T.muted, fontSize: "13px" }}>{label}</div>
    </div>
  );
  const splash = skinThemeOf(c.dd)?.splash;
  const missed = build.planned.filter((p) => !p.bought);
  const icons = (list) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "8px" }}>
      {list.map((it, k) => (
        <div key={`${it.id}-${k}`} style={{ width: 40, textAlign: "center" }}>
          <ItemIcon id={it.id} name={itemName(it.id)} size={40} />
          <span style={{ ...num, display: "block", marginTop: "3px", fontSize: "12px", lineHeight: "16px", color: T.muted }}>{it.t != null ? mmss(it.t) : ""}</span>
        </div>
      ))}
    </div>
  );
  return (
    <section aria-label="Result" style={{ position: "relative", overflow: "hidden", borderRadius: T.radiusCard, background: T.surface }}>
      {splash && (
        <img src={`/skins/${splash}.jpg`} alt="" aria-hidden="true" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 22%" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(27,27,30,.86)" }} />
      <div style={{ position: "relative", padding: layout === "wide" ? "24px" : "18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 40px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: 0 }}>
            <Face champId={me?.champId} name={me?.champ} size={64} champImg={champImg} />
            <div style={{ minWidth: 0 }}>
              <h1 style={{ margin: 0, fontFamily: T.display, fontSize: "28px", lineHeight: "32px", letterSpacing: "-.02em", fontWeight: 800, color: tone }}>{word}</h1>
              <p style={{ margin: "2px 0 0" }}>{c.name}{me?.pos ? ` ${me.pos}` : ""}{foe ? ` vs ${foe.name}` : ""}</p>
              <p style={{ margin: 0, color: T.muted }}>{[rec.queue, mmss(rec.length), dayOf(rec.savedAt)].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {f && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 32px", marginLeft: layout === "narrow" ? 0 : "auto" }}>
              {stat("K/D/A", `${f.kills}/${f.deaths}/${f.assists}`)}
              {stat("Damage", nf(f.dmg))}
              {stat("CS", nf(f.cs))}
              {stat("Gold", nf(f.gold))}
            </div>
          )}
        </div>
        {build.finalItems.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 48px", marginTop: "20px" }}>
            <div>
              <h2 style={{ ...h2, fontSize: "14px", lineHeight: "20px" }}>Your items</h2>
              {icons(build.finalItems)}
            </div>
            {build.imported && missed.length > 0 && (
              <div>
                <h2 style={{ ...h2, fontSize: "14px", lineHeight: "20px" }}>Also in your build</h2>
                <div style={{ opacity: 0.6 }}>{icons(missed.map((m) => ({ ...m, t: null })))}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ── one picture from a death, opened large on a click ───────────────────────
function Shot({ rel, when, getShot }) {
  const [src, setSrc] = useState(null);
  const [open, setOpen] = useState(false);
  const close = useRef(null), opener = useRef(null);
  useEffect(() => {
    let off = false;
    Promise.resolve(getShot(rel)).then((s) => { if (!off) setSrc(s || null); }).catch(() => {});
    return () => { off = true; };
  }, [rel, getShot]);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const from = opener.current;
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); from?.focus(); };
  }, [open]);
  if (!src) return null;
  const alt = `The game at ${when}`;
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)} title="Enlarge"
        style={{ border: 0, padding: 0, background: "none", cursor: "zoom-in", flex: "none", borderRadius: "8px" }}>
        <img src={src} alt={alt} draggable={false} style={{ width: 168, height: 95, objectFit: "cover", borderRadius: "8px", display: "block" }} />
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,.82)", display: "grid", placeItems: "center", padding: "24px" }}>
          <div style={{ display: "grid", gap: "12px", justifyItems: "center" }}>
            <img src={src} alt={alt} style={{ maxWidth: "min(1280px, 92vw)", maxHeight: "80vh", borderRadius: "12px", display: "block" }} />
            <button ref={close} type="button" style={{ ...textBtn, background: T.surface, padding: "8px 16px", borderRadius: "999px" }}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}

// ── what went wrong, by time ────────────────────────────────────────────────
function Findings({ result, getShot, layout }) {
  const { findings, skipped, away } = result;
  return (
    <section aria-labelledby="pg-find" style={card(20)}>
      <h2 id="pg-find" style={h2}>What to fix</h2>
      {away.length > 0 && <p style={{ margin: "4px 0 0", color: T.muted }}>Not counted: {away.map((w) => `${mmss(w.from)} to ${mmss(w.to)}`).join(", ")}, while you were away.</p>}
      {findings.length === 0 ? (
        <p style={{ margin: "8px 0 0", color: T.muted }}>
          {skipped === "short" ? "Too short to break down." : skipped === "away" ? "You were away for too much of this game to break it down." : skipped === "no-data" ? "The client gave no numbers for this game." : "Nothing stood out."}
        </p>
      ) : (
        <ol style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
          {findings.map((f, i) => (
            <li key={f.id} style={{ display: "flex", gap: "16px", alignItems: "flex-start", padding: "14px 0",
              borderTop: i ? `1px solid ${T.rule}` : 0, flexWrap: layout === "narrow" ? "wrap" : "nowrap" }}>
              <span style={{ ...num, width: 44, flex: "none", color: T.muted }}>{f.when || "Game"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: "14px", lineHeight: "20px", fontWeight: 600 }}>{f.title}</h3>
                <p style={{ margin: "2px 0 0", color: T.muted }}>{f.number}</p>
                <p style={{ margin: "2px 0 0" }}>{f.fix}</p>
              </div>
              {f.shot && <Shot rel={f.shot} when={f.when} getShot={getShot} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ── who was best at what ────────────────────────────────────────────────────
function Tiles({ list, cols, champImg, colours }) {
  return (
    <section aria-label="Best in the game" style={{ display: "grid", gap: "12px", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {list.map((t) => (
        <div key={t.id} style={{ ...card(14), display: "flex", alignItems: "center", gap: "12px", background: t.me ? colours.active : T.surface }}>
          <Face champId={t.champId} name={t.champ} size={40} champImg={champImg} />
          <div style={{ minWidth: 0 }}>
            <div style={{ color: t.me ? T.text : T.muted, fontSize: "13px" }}>{t.label}</div>
            <div style={{ ...num, fontSize: "18px", lineHeight: "24px", fontWeight: 600 }}>{t.value}</div>
            <div style={{ color: t.me ? T.text : T.muted, fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.me ? "You" : champOf(t.champId, t.champ).name}</div>
          </div>
        </div>
      ))}
    </section>
  );
}

// ── you against your lane opponent, minute by minute ────────────────────────
function LaneChart({ rec, away, colours }) {
  const has = { cs: chartLines(rec, "cs"), gold: chartLines(rec, "gold") };
  const [pick, setPick] = useState("cs");
  const [at, setAt] = useState(null);
  const metric = has[pick] ? pick : has.cs ? "cs" : "gold";
  const pts = has[metric];
  if (!pts) return null;
  const opp = rec.players.find((p) => p.i === rec.opp);
  const foe = champOf(opp.champId, opp.champ).name;
  const W = 640, H = 240, L = 44, R = 12, TOP = 12, B = 26;
  const last = pts.at(-1).m, first = pts[0].m;
  const top = Math.max(...pts.map((p) => Math.max(p.me, p.opp)), 1);
  const step = [10, 20, 25, 50, 100, 200, 500, 1000, 2000, 2500, 5000, 10000].find((s) => top / s <= 5) || 20000;
  const max = Math.ceil(top / step) * step;
  const x = (m) => L + ((m - first) / Math.max(1, last - first)) * (W - L - R);
  const y = (v) => TOP + (1 - v / max) * (H - TOP - B);
  const path = (k) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.m).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const short = (v) => (v >= 1000 ? `${v / 1000}k` : v);
  const cur = pts.find((p) => p.m === at) || pts.at(-1);
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const m = first + (((e.clientX - r.left) / r.width) * W - L) / (W - L - R) * (last - first);
    setAt(pts.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a)).m);
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setAt(pts[Math.min(pts.length - 1, Math.max(0, pts.indexOf(cur) + d))].m);
  };
  const swatch = (dashed) => (
    <svg width="20" height="8" aria-hidden="true"><path d="M1 4H19" stroke={dashed ? T.muted : colours.tint} strokeWidth="2" strokeDasharray={dashed ? "4 3" : undefined} /></svg>
  );
  const gap = cur.me - cur.opp;
  return (
    <section aria-labelledby="pg-lane" style={card(20)}>
      <div style={{ ...head, alignItems: "center", flexWrap: "wrap" }}>
        <h2 id="pg-lane" style={h2}>You vs {foe}</h2>
        {has.cs && has.gold && (
          <div style={{ background: T.ground, borderRadius: "999px" }}>
            <Seg label="Chart" colours={colours} value={metric} onPick={(k) => { setPick(k); setAt(null); }} items={[{ key: "cs", label: "CS" }, { key: "gold", label: "Gold" }]} />
          </div>
        )}
      </div>
      <div style={{ ...num, display: "flex", flexWrap: "wrap", gap: "4px 20px", margin: "10px 0 6px", fontSize: "13px" }}>
        <span style={{ color: T.muted, width: 40 }}>{cur.m}:00</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>{swatch(false)}You {nf(cur.me)}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>{swatch(true)}{foe} {nf(cur.opp)}</span>
        <span style={{ color: T.muted }}>{gap === 0 ? "Even" : `${nf(Math.abs(gap))} ${gap > 0 ? "ahead" : "behind"}`}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} onPointerMove={move} onPointerLeave={() => setAt(null)} onKeyDown={key}
        aria-label={`${metric === "cs" ? "CS" : "Gold"} by minute. At ${cur.m}:00 you had ${nf(cur.me)} and ${foe} ${nf(cur.opp)}.`}
        style={{ width: "100%", height: "auto", display: "block", touchAction: "pan-y" }}>
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <path d={`M${L} ${y(v)}H${W - R}`} stroke={T.rule} strokeWidth="1" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={T.faint}>{short(v)}</text>
          </g>
        ))}
        {pts.filter((p) => p.m % 5 === 0).map((p) => (
          <text key={p.m} x={x(p.m)} y={H - 6} textAnchor="middle" fontSize="12" fill={T.faint}>{p.m}</text>
        ))}
        {away.map((w) => {
          const a = x(Math.max(first, w.from / 60)), b = x(Math.min(last, w.to / 60));
          return (
            <g key={w.from}>
              <rect x={a} y={TOP} width={Math.max(0, b - a)} height={H - TOP - B} fill={T.rule} opacity="0.5" />
              {b - a > 40 && <text x={(a + b) / 2} y={TOP + 16} textAnchor="middle" fontSize="12" fill={T.muted}>Away</text>}
            </g>
          );
        })}
        {at != null && <path d={`M${x(cur.m)} ${TOP}V${H - B}`} stroke={T.faint} strokeWidth="1" />}
        <path d={path("opp")} fill="none" stroke={T.muted} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={path("me")} fill="none" stroke={colours.tint} strokeWidth="2" strokeLinejoin="round" />
        {[["opp", T.muted], ["me", colours.tint]].map(([k, c]) => (
          <circle key={k} cx={x(cur.m)} cy={y(cur[k])} r="5" fill={c} stroke={T.surface} strokeWidth="2" />
        ))}
      </svg>
    </section>
  );
}

// ── damage, dealt and taken, mirrored ───────────────────────────────────────
function Damage({ board, colours, champImg }) {
  const taken = (p) => p.magicTaken + p.physTaken + p.trueTaken;
  const bar = (v, max, color, right) => (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexDirection: right ? "row" : "row-reverse", minWidth: 0 }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: right ? "flex-start" : "flex-end" }}>
        <span style={{ height: 10, width: `${Math.max(1, (v / max) * 100)}%`, background: color, borderRadius: right ? "0 4px 4px 0" : "4px 0 0 4px" }} />
      </div>
      <span style={{ ...num, width: 48, flex: "none", fontSize: "13px", color: T.muted, textAlign: right ? "right" : "left" }}>{nf(v)}</span>
    </div>
  );
  const cols = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 28px minmax(0, 1fr)", gap: "10px", alignItems: "center" };
  return (
    <section aria-labelledby="pg-dmg" style={card(20)}>
      <h2 id="pg-dmg" style={h2}>Damage</h2>
      <div style={{ ...cols, marginTop: "10px", ...sub }}>
        <span>Taken</span><span /><span style={{ textAlign: "right" }}>To champions</span>
      </div>
      {board.teams.map((t, k) => (
        <div key={t.team} style={{ paddingTop: k ? "10px" : "6px", marginTop: k ? "10px" : 0, borderTop: k ? `1px solid ${T.rule}` : 0, display: "grid", gap: "2px" }}>
          {t.players.map((p) => (
            <div key={p.i} style={{ ...cols, padding: "3px 6px", margin: "0 -6px", borderRadius: "8px", background: p.me ? colours.active : "transparent" }}>
              {bar(taken(p), board.maxTaken, T.faint, false)}
              <Face champId={p.champId} name={p.champ} size={28} champImg={champImg} />
              {bar(p.dmg, board.maxDmg, p.me ? T.text : colours.tint, true)}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

// ── the scoreboard ──────────────────────────────────────────────────────────
function Scoreboard({ board, layout, colours, champImg, itemName }) {
  const narrow = layout === "narrow";
  const cell = { ...num, padding: "6px 10px", textAlign: "right", whiteSpace: "nowrap" };
  const th = { ...cell, color: T.muted, fontWeight: 400, fontSize: "13px" };
  return (
    <section aria-labelledby="pg-score" style={{ ...card(20), overflowX: "auto" }}>
      <h2 id="pg-score" style={h2}>Scoreboard</h2>
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "10px", fontSize: "14px" }}>
        {board.teams.map((t, k) => (
          <tbody key={t.team}>
            <tr>
              <th scope="col" style={{ ...th, textAlign: "left", paddingLeft: 0, paddingTop: k ? "22px" : "6px", color: T.text, fontWeight: 600 }}>
                {t.mine ? "Your team" : "Their team"}
                {t.won != null && <span style={{ color: t.won ? T.live : LOSS, fontWeight: 400 }}>{t.won ? " won" : " lost"}</span>}
              </th>
              {!narrow && <td style={{ ...th, textAlign: "left" }}>{k ? "" : "Items"}</td>}
              <td style={th}>{k ? "" : "K/D/A"}</td>
              <td style={th} title="Kill participation">{k ? "" : "KP"}</td>
              <td style={th}>{k ? "" : "CS"}</td>
              <td style={th}>{k ? "" : "Gold"}</td>
              {!narrow && <td style={th}>{k ? "" : "Vision"}</td>}
            </tr>
            {t.players.map((p) => (
              <tr key={p.i} style={{ background: p.me ? colours.active : "transparent" }}>
                <th scope="row" style={{ textAlign: "left", fontWeight: p.me ? 600 : 400, padding: "6px 10px 6px 6px", borderRadius: "8px 0 0 8px" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Face champId={p.champId} name={p.champ} size={32} champImg={champImg} />
                    <span>
                      {champOf(p.champId, p.champ).name}
                      {(p.me || p.opp) && <span style={{ display: "block", fontSize: "12px", lineHeight: "16px", fontWeight: 400, color: p.me ? T.text : LANE }}>{p.me ? "You" : "Your lane"}</span>}
                    </span>
                  </span>
                </th>
                {!narrow && (
                  <td style={{ padding: "6px 10px" }}>
                    <span style={{ display: "flex", gap: "4px" }}>{p.items.map((id, j) => <ItemIcon key={j} id={id} name={itemName(id)} size={26} />)}</span>
                  </td>
                )}
                <td style={cell}>{p.kills}/{p.deaths}/{p.assists}</td>
                <td style={cell}>{p.kp == null ? "" : `${p.kp}%`}</td>
                <td style={cell}>{nf(p.cs)}</td>
                <td style={{ ...cell, ...(narrow ? { borderRadius: "0 8px 8px 0" } : {}) }}>{nf(p.gold)}</td>
                {!narrow && <td style={{ ...cell, borderRadius: "0 8px 8px 0" }}>{p.vision}</td>}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}

// ── pick another game ───────────────────────────────────────────────────────
function GamePicker({ games, current, onPick, champImg, colours }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null), btn = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector("[aria-current=true]")?.scrollIntoView({ block: "nearest" });
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={wrap} style={{ position: "relative" }}>
      <button ref={btn} type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        style={{ border: 0, background: T.surface, color: T.text, font: `500 13px ${T.font}`, padding: "8px 16px", borderRadius: "999px", cursor: "pointer" }}>
        Your games {open ? "▴" : "▾"}
      </button>
      {open && (
        <ul style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 5, listStyle: "none", margin: 0, padding: "6px", width: 320, maxHeight: "60vh",
          overflowY: "auto", boxSizing: "border-box", background: T.raised, borderRadius: "12px", boxShadow: "0 12px 32px rgba(0,0,0,.5)" }}>
          {games.map((g) => {
            const on = g.key === current, [word, tone] = RESULT[g.result] || RESULT.unknown;
            return (
              <li key={g.key}>
                <button type="button" aria-current={on || undefined} onClick={() => { setOpen(false); onPick(g.key); }}
                  style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", border: 0, borderRadius: "8px", padding: "7px 8px", cursor: "pointer",
                    textAlign: "left", background: on ? colours.active : "transparent", color: T.text, font: `400 13px/18px ${T.font}` }}>
                  <Face champId={g.champId} name={g.champ} size={32} champImg={champImg} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block" }}><span style={{ color: tone, fontWeight: 600 }}>{word}</span>{g.oppChamp || g.oppChampId ? ` vs ${champOf(g.oppChampId, g.oppChamp).name}` : ""}</span>
                    <span style={{ ...num, color: T.muted }}>{g.kda ? g.kda.join("/") : ""}{g.queue ? ` · ${g.queue}` : ""}</span>
                  </span>
                  <span style={{ color: T.muted }}>{dayOf(g.savedAt)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// event: the recorder's last message ({ type, key }). api: window.frge.
export default function Postgame({ api, event, champImg, itemName, coloursOf, width, onClose }) {
  const [games, setGames] = useState(null);          // null until the first answer
  const [key, setKey] = useState(event?.type === "saved" ? event.key : null);
  const [rec, setRec] = useState(null);
  const [askedKey, setAskedKey] = useState(null);    // "Delete this game" was pressed once for this game
  const layout = layoutOf(width);

  useEffect(() => {
    let off = false;
    if (event?.type === "pending") return;
    Promise.resolve(api.pgList()).then((list) => {
      if (off) return;
      setGames(list || []);
      setKey((k) => (event?.type === "saved" ? event.key : list?.some((g) => g.key === k) ? k : list?.[0]?.key || null));
    }).catch(() => { if (!off) setGames([]); });
    return () => { off = true; };
  }, [api, event]);
  useEffect(() => {
    let off = false;
    if (!key) return;
    Promise.resolve(api.pgGet(key)).then((r) => { if (!off) setRec(r || null); }).catch(() => { if (!off) setRec(null); });
    return () => { off = true; };
  }, [api, key]);

  const pending = event?.type === "pending";
  const shown = !pending && key && rec?.key === key ? rec : null;
  const view = useMemo(() => (shown && {
    result: review(shown, { info: INFO, champName: (p) => champOf(p.champId, p.champ).name }), board: scoreboard(shown), best: tiles(shown),
  }), [shown]);
  const me = shown?.players.find((p) => p.i === shown.me);
  const colours = coloursOf(me ? champOf(me.champId, me.champ).dd : null) || champColours(null);
  const remove = async () => {
    if (askedKey !== key) { setAskedKey(key); return; }
    await api.pgDelete(key);
    const list = await api.pgList();
    setGames(list || []);
    setKey(list?.[0]?.key || null);
  };
  const nameOf = (id) => itemName(id) || INFO[id]?.name || "";
  const wide = layout === "wide";
  // The tiles fill whichever column is the short one.
  const fewFindings = wide && view?.result.findings.length < 3;
  const best = view?.best.length > 0 && <Tiles list={view.best} cols={layout === "docked" ? 4 : 2} champImg={champImg} colours={colours} />;
  const pill = { border: 0, background: T.surface, color: T.text, font: `500 13px ${T.font}`, padding: "8px 16px", borderRadius: "999px", cursor: "pointer" };

  return (
    <div style={{ fontFamily: T.font, fontSize: "14px", lineHeight: "20px", color: T.text, WebkitFontSmoothing: "antialiased" }}>
      <header style={{ height: 48, display: "flex", alignItems: "center", gap: "16px", maxWidth: 1400, margin: "0 auto", padding: wide ? "0 32px" : "0 16px", boxSizing: "border-box" }}>
        <span style={{ fontFamily: T.display, fontWeight: 800, fontSize: "18px" }}>FRGE<span style={{ color: T.gold }}>.GG</span></span>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: "8px" }}>
          {games?.length > 0 && !pending && <GamePicker games={games} current={key} onPick={setKey} champImg={champImg} colours={colours} />}
          <button type="button" onClick={onClose} style={pill}>Back to builds</button>
        </span>
      </header>
      <main style={{ maxWidth: 1400, margin: "0 auto", padding: wide ? "12px 32px 80px" : "12px 16px 80px", boxSizing: "border-box" }}>
        {pending ? <p role="status" style={{ color: T.muted }}>Reading the results.</p>
          : event?.type === "failed" ? <p role="status" style={{ color: LANE }}>The last game couldn&apos;t be saved.</p>
          : event?.type === "none" ? <p role="status" style={{ color: T.muted }}>The last game was too short to save.</p> : null}
        {!pending && games?.length === 0 && (
          <div style={card(20)}>
            <h1 style={{ ...h2, fontSize: "20px", lineHeight: "28px" }}>No games yet</h1>
            <p style={{ margin: "6px 0 0", color: T.muted }}>Play a ranked or normal game with FRGE open.</p>
          </div>
        )}
        {view && (
          <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "minmax(0, 1fr)" }}>
            <Hero rec={shown} build={view.result.build} layout={layout} champImg={champImg} itemName={nameOf} />
            <div style={{ display: "grid", gap: "16px", alignItems: "start", gridTemplateColumns: wide ? "minmax(0, 1.15fr) minmax(0, 1fr)" : "minmax(0, 1fr)" }}>
              <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "minmax(0, 1fr)" }}>
                <Findings result={view.result} getShot={api.pgShot} layout={layout} />
                {fewFindings && best}
              </div>
              <div style={{ display: "grid", gap: "16px", gridTemplateColumns: "minmax(0, 1fr)" }}>
                <LaneChart key={shown.key} rec={shown} away={view.result.away} colours={colours} />
                {!fewFindings && best}
              </div>
            </div>
            {view.board && (
              <div style={{ display: "grid", gap: "16px", alignItems: "start", gridTemplateColumns: wide ? "minmax(0, 1.5fr) minmax(0, 1fr)" : "minmax(0, 1fr)" }}>
                <Scoreboard board={view.board} layout={layout} colours={colours} champImg={champImg} itemName={nameOf} />
                <Damage board={view.board} colours={colours} champImg={champImg} />
              </div>
            )}
            <div style={{ display: "flex", gap: "20px", ...sub }}>
              <button type="button" onClick={() => api.pgOpenFolder()} style={{ ...textBtn, color: T.muted }}>Open the games folder</button>
              <button type="button" onClick={remove} style={{ ...textBtn, color: askedKey === key ? LOSS : T.muted }}>{askedKey === key ? "Click again to delete" : "Delete this game"}</button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
