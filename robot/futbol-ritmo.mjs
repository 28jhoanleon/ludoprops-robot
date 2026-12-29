// Ritmo de los partidos: en qué minuto llegó cada remate, remate al arco y atajada (relato de ESPN).
// 1) Guarda la línea de tiempo de cada partido terminado del calendario en ritmo-AAAA-MM-DD.json (45 días).
// 2) Avance de los tickets: cuánto del ticket estaba cumplido al 45', 60' y 75' (para el cash out), en los Techo /
//    tickets / combinadas de la auditoría y en tus tickets del registro (avance.json).
// 3) Perfil de cada jugador: qué parte de sus remates hace antes del 60' (ritmo-perfil.json), para priorizar en el
//    Techo a los que patean temprano cuando haya muestra.
import "../docs/comun.js";
import { gistId, leer, escribir, borrar } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
const DIAS = +(process.env.DIAS || 2), fArt = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const dormir = ms => new Promise(r => setTimeout(r, ms));
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const json = async u => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u); if (r.ok) return await r.json(); if (r.status === 404 || r.status === 400) return null; } catch (e) { console.log("json:", e && e.message) } await dormir(1200); } return null; };
// "45'+2'" → 45.2 (para ordenar; los minutos de descuento no pasan al segundo tiempo)
const minuto = t => { const m = String(t || "").match(/(\d+)'?(?:\s*\+\s*(\d+))?/); return m ? +m[1] + (m[2] ? Math.min(+m[2], 9) / 10 : 0) : null; };

const CAL = (await leer(id, "calendario.json")) || { p: [] };
const hoy = fArt(Date.now()), fechas = Array.from({ length: DIAS }, (_, i) => fArt(Date.now() - i * 864e5));
const archivos = {};
for (const f of fechas) archivos[f] = (await leer(id, `ritmo-${f}.json`)) || { ev: {} };
let nuevos = 0;
// 1) Líneas de tiempo de los partidos terminados
const evs = (CAL.p || []).filter(e => fechas.includes(fArt(Date.parse(e.h))) && Date.now() - Date.parse(e.h) > 2 * 3600e3 && (process.env.REHACER || !archivos[fArt(Date.parse(e.h))].ev[e.id] || !archivos[fArt(Date.parse(e.h))].ev[e.id].f));
async function uno(e) {
  const s = await json(`${BASE}${e.s}/summary?event=${e.id}`); if (!s || !s.header) return;
  const st = s.header.competitions[0].status; if (!st || !st.type || !st.type.completed) return;
  const com = s.commentary || []; if (!com.length) { archivos[fArt(Date.parse(e.h))].ev[e.id] = { s: e.s, h: e.h, e: e.e.map(x => x[1]), sin: 1 }; return; }
  // Equipo de cada jugador y arquero titular de cada equipo (para acreditar las atajadas)
  const eqDe = {}, arq = [null, null], local = (s.header.competitions[0].competitors || []).find(c => c.homeAway === "home");
  (s.rosters || []).forEach((r, i) => { const lado = local && r.team && r.team.id === local.team.id ? 0 : 1;
    for (const a of r.roster || []) { if (!a.athlete) continue; eqDe[a.athlete.displayName] = lado; if (a.starter && /^(G|GK|Goalkeeper)$/i.test((a.position && (a.position.abbreviation || a.position.name)) || "")) arq[lado] = a.athlete.displayName; } });
  const t = [], vistas = new Set();
  for (const c of com) {
    const ty = (c.play && c.play.type && c.play.type.text) || "", txt = c.text || "";
    // Faltas: ESPN repite cada falta en 2 líneas (la falta y el tiro libre). participants = [el que la hizo, el que la recibió]
    if (/^foul$/i.test(ty)) { const pp = (c.play.participants || []).map(x => x.athlete && x.athlete.displayName), m = minuto(c.time && c.time.displayValue), k = (c.play.id || m + "|" + pp.join("|"));
      if (vistas.has(k)) continue; vistas.add(k);
      if (pp[0]) t.push([m, pp[0], eqDe[pp[0]] ?? -1, "F"]); if (pp[1]) t.push([m, pp[1], eqDe[pp[1]] ?? -1, "W"]); continue; }
    const tiro = /shot|goal|penalty - scored/i.test(ty) && !/own goal/i.test(ty + txt); if (!tiro) continue;
    const quien = c.play.participants && c.play.participants[0] && c.play.participants[0].athlete && c.play.participants[0].athlete.displayName; if (!quien) continue;
    const m = minuto(c.time && c.time.displayValue), lado = eqDe[quien];
    const tipo = /goal|scored/i.test(ty) ? "G" : /on target/i.test(ty) ? "A" : "R";
    t.push([m, quien, lado ?? -1, tipo]);
    if (tipo === "A" && lado != null && arq[1 - lado]) t.push([m, arq[1 - lado], 1 - lado, "S"]); // atajada del arquero rival
  }
  archivos[fArt(Date.parse(e.h))].ev[e.id] = { s: e.s, h: e.h, e: e.e.map(x => x[1]), t, f: 1 };
  nuevos++;
}
for (let i = 0; i < evs.length; i += 6) { await Promise.all(evs.slice(i, i + 6).map(uno)); await dormir(300); }
for (const f of fechas) await escribir(id, { [`ritmo-${f}.json`]: archivos[f] });
console.log(`Ritmo: ${nuevos} partidos nuevos (${fechas.join(", ")})`);

// Cuánto de una pata estaba cumplido en el minuto m: remates (R+A+G), al arco (A+G), atajadas (S)
const CUENTA = { remates: ["R", "A", "G"], al_arco: ["A", "G"], atajadas: ["S"], faltas: ["F"], recibidas: ["W"] };
function partidoDe(nombres, dia) {
  const f = archivos[dia] || {}; let mejor = null, mp = 0;
  for (const p of Object.values(f.ev || {})) { if (p.sin) continue; const pt = nombres.filter(n => p.e.some(e => FB.normT(e).split(" ").some(w => w.length > 3 && FB.normT(n).includes(w)))).length; if (pt > mp) { mp = pt; mejor = p; } }
  return mejor;
}
function avancePatas(patas, dia, parcial) { // patas: [{ n, eq, s, need, pa }] · parcial: salta las barridas (ESPN no las relata)
  const r = [0, 0, 0], tot = { n: 0 }; let ok = 0;
  for (const p of patas) {
    if (parcial && p.s === "entradas") continue;
    if (!CUENTA[p.s] || !p.need) return null; // faltas, barridas, tarjetas: ESPN no da el minuto por jugador → sin avance
    const pm = partidoDe([p.eq, ...(p.pa || "").split(/ vs | v /)], dia); if (!pm) return null;
    const ev = pm.t.filter(x => CUENTA[p.s].includes(x[3]) && FB.mismoJugador(p.n, x[1]));
    [45.9, 60, 75].forEach((m, k) => { r[k] += Math.min(p.need, ev.filter(x => x[0] <= m).length); });
    tot.n += p.need; ok++;
  }
  return ok && tot.n ? r.map(x => Math.round(x / tot.n * 100) / 100) : null;
}
const need = sel => { const m = String(sel || "").match(/(\d+)\+/); return m ? +m[1] : null; };
// 2a) Auditoría: Techo, tickets y combinadas de cada día
const AU = await leer(id, "auditoria.json");
let marcadas = 0;
if (AU && AU.dias) for (const d of fechas) { const X = AU.dias[d]; if (!X || !archivos[d]) continue;
  for (const k of ["techo", "techitos", "cashout", "tickets", "comb"]) for (const t of (X[k] && X[k].det) || []) { if (t.av) continue;
    const a = avancePatas(t.patas.map(p => ({ n: p.n, eq: p.eq, s: p.s, need: need(p.sel), pa: p.pa || t.pa })), d, k === "cashout"); if (a) { t.av = a; marcadas++; } } }
if (marcadas) await escribir(id, { "auditoria.json": AU });
// 2b) Tus tickets
const R = (await leer(id, "reg.json")) || { r: {} }, AV = (await leer(id, "avance.json")) || {};
let tus = 0;
for (const k of Object.keys(AV)) { const t = R.r[k]; if (t && (t.patas || []).some(p => !p.nulo && !CUENTA[p.s])) delete AV[k]; } // limpia avances viejos mal calculados
for (const t of Object.values(R.r)) { if (AV[t.id] || !t.patas || !t.patas.length) continue;
  const dia = t.patas.map(p => p.fj || (p.hora && fArt(Date.parse(p.hora)))).find(Boolean); if (!fechas.includes(dia)) continue;
  const a = avancePatas(t.patas.filter(p => !p.nulo).map(p => ({ n: p.jug, eq: p.eq, s: p.s, need: p.L != null ? p.L + 0.5 : null, pa: (p.eqn || []).join(" vs ") })), dia);
  if (a) { AV[t.id] = { av: a, d: dia }; tus++; } }
await escribir(id, { "avance.json": AV });
console.log(`Avance: ${marcadas} de la auditoría, ${tus} tickets tuyos`);
// 3) Perfil de cada jugador (todos los días guardados): remates totales y antes del 60'
const g = await (await fetch(`https://api.github.com/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN } })).json();
const todos = Object.keys(g.files || {}).filter(f => /^ritmo-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
const viejos = todos.filter(f => f.slice(6, 16) < fArt(Date.now() - 45 * 864e5)); if (viejos.length) await borrar(id, viejos);
const PER = {};
for (const f of todos.filter(f => !viejos.includes(f))) { const x = archivos[f.slice(6, 16)] || (await leer(id, f)) || { ev: {} };
  for (const p of Object.values(x.ev || {})) { if (p.sin) continue; const vistos = new Set();
    for (const [m, n, , tipo] of p.t) { if (!"RAG".includes(tipo)) continue; const k = norm(n), y = PER[k] = PER[k] || { n, pj: 0, r: 0, r60: 0, r45: 0 }; if (!vistos.has(k)) { vistos.add(k); y.pj++; } y.r++; if (m <= 60) y.r60++; if (m <= 45.9) y.r45++; } } }
await escribir(id, { "ritmo-perfil.json": { ts: Date.now(), j: PER } });
console.log(`Perfil: ${Object.keys(PER).length} jugadores con remates`);
