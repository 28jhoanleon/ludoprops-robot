// 👀 A mano: sigue a uno o más jugadores en vivo (ESPN, cada 12 segundos) y avisa al celular con cada cambio. Q = "EQUIPO:Nombre|Nombre"
import { LP, avisar } from "./lib.mjs";
const [, eq, ns] = String(process.env.Q || "").match(/^seguir:([A-Z]{2,3}):(.+)$/) || []; if (!eq) process.exit(1);
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", N = ns.split("|"), j = async u => { const r = await fetch(B + u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json(); }, dorm = ms => new Promise(r => setTimeout(r, ms));
const sb = await j("scoreboard?dates=" + new Date(Date.now() - 9 * 36e5).toISOString().slice(0, 10).replace(/-/g, "")), ev = (sb.events || []).find(e => e.competitions[0].competitors.some(c => LP.triEspn(c.team.abbreviation) === eq)); if (!ev) { console.log("Sin partido"); process.exit(0); }
const ant = {}, fin = Date.now() + 75 * 60e3; let k = 0, mal = 0;
while (Date.now() < fin) { try { const S = await j("summary?event=" + ev.id), st = ((((S.header || {}).competitions || [])[0] || {}).status) || {}, reloj = (st.period || "") + "º C " + (st.displayClock || "");
  const PL = S.plays || [], en = {}; for (const t of (S.boxscore || {}).players || []) for (const a of ((t.statistics || [])[0] || {}).athletes || []) if (a.starter) en[a.athlete.id] = 1; let per = 1;
  for (const p of PL) if (/enters the game for/i.test(p.text || "")) { const [e, s] = (p.participants || []).map(x => (x.athlete || {}).id); if (e) en[e] = 1; if (s) en[s] = 0; }
  for (const t of (S.boxscore || {}).players || []) { const s = (t.statistics || [])[0] || {}, L = s.labels || s.names || []; for (const a of s.athletes || []) { const n = N.find(n => LP.sameName(n, a.athlete.displayName)); if (!n || !(a.stats || []).length) continue; const g = x => parseInt(a.stats[L.indexOf(x)]) || 0, v = { reb: g("REB"), ast: g("AST"), pf: g("PF"), en: en[a.athlete.id] ? 1 : 0 }, o = ant[n]; ant[n] = v; if (!o) continue;
    const c = []; if (v.reb != o.reb) c.push("🏀 REBOTE"); if (v.ast != o.ast) c.push("🅰️ ASISTENCIA"); if (v.pf != o.pf) c.push("⚠️ FALTA"); if (v.en != o.en) c.push(v.en ? "▶️ entra" : "⏸ al banco"); if (c.length && await avisar("👀 " + n.split(" ").pop() + ": " + c.join(" · "), `${v.reb} reb · ${v.ast} ast · ${v.pf} faltas · ${reloj}`, "seguir-" + n + Date.now())) k++; } }
  if ((st.type || {}).state === "post") break; } catch (e) { mal++; } await dorm(12000); }
console.log(`Avisos: ${k} · errores: ${mal}`);
