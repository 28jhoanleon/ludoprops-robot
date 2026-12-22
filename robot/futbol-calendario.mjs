// Calendario de ESPN (API pública, sin clave): todos los partidos de las ligas y copas que seguimos, de 4 días atrás a
// 3 semanas adelante, con los planteles de cada equipo. La web lo usa para ubicar cada pata en su partido real desde que
// registrás el ticket (aunque LudoProps todavía no lo haya cargado) y para liquidarla por nombre al terminar.
import { gistId, escribir, leer } from "./lib.mjs";
import "../docs/futbol/logic.js"; // FB.mismoJugador, FB.normT
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
const SLUGS = ["uefa.champions", "uefa.europa", "uefa.europa.conf", "eng.1", "eng.2", "eng.3", "eng.4", "eng.fa", "eng.league_cup", "esp.1", "esp.2", "esp.copa_del_rey",
  "ita.1", "ita.2", "ita.coppa_italia", "ger.1", "ger.2", "ger.3", "ger.dfb_pokal", "fra.1", "fra.2", "fra.coupe_de_france", "ned.1", "ned.2", "ned.cup", "por.1", "por.taca.portugal", "bel.1", "tur.1",
  "sco.1", "aut.1", "den.1", "sui.1", "gre.1", "ksa.1", "usa.1", "mex.1", "arg.1", "bra.1", "conmebol.libertadores", "conmebol.sudamericana", "afc.champions", "ind.1", "jpn.1", "pol.1", "cze.1",
  // Supercopas y copas que faltaban (si ESPN no conoce alguna, devuelve 400 y se saltea)
  "ita.super_cup", "esp.super_cup", "eng.trophy", "eng.charity_shield", "ger.super_cup", "fra.super_cup", "por.league_cup", "por.super_cup", "ned.supercup", "bel.cup", "sco.cup", "sco.league_cup", "tur.cup",
  "uefa.super_cup", "fifa.cwc", "fifa.intercontinental_cup", "ksa.kings.cup", "arg.copa", "arg.supercopa", "conmebol.recopa", "bra.copa_do_brazil", "concacaf.champions"];
const dormir = ms => new Promise(r => setTimeout(r, ms));
let LOG = 0;
const json = async u => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u); if (LOG++ < 4) console.log(r.status, u); if (r.ok) return await r.json(); if (r.status === 404 || r.status === 400) return null; } catch (e) { if (LOG++ < 4) console.log("error", e.message, u); } await dormir(1500); } return null; };
const f = d => d.toISOString().slice(0, 10).replace(/-/g, "");
const desde = new Date(Date.now() - 4 * 864e5), hasta = new Date(Date.now() + 21 * 864e5);
const P = [], equipos = {}; // equipos: id → { n, s: slug para pedir el plantel }
const COL = {}; // colores oficiales por nombre (para pintar el rival en la tarjeta de estadísticas)
const normC = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
for (const s of SLUGS) {
  // Rango de fechas; si ESPN no lo acepta para esa liga, día por día
  let evs = ((await json(`${BASE}${s}/scoreboard?dates=${f(desde)}-${f(hasta)}`)) || {}).events || [], j = null;
  if (!evs.length) for (let d = new Date(desde); d <= hasta; d = new Date(+d + 864e5)) { const x = await json(`${BASE}${s}/scoreboard?dates=${f(d)}`); if (x) { j = j || x; evs.push(...(x.events || [])) } }
  else j = { leagues: [] };
  for (const ev of evs) {
    const c = ev.competitions && ev.competitions[0]; if (!c) continue;
    const h = (c.competitors || []).find(x => x.homeAway === "home"), a = (c.competitors || []).find(x => x.homeAway === "away"); if (!h || !a) continue;
    const e = [h, a].map(x => [x.team.id, x.team.displayName, x.team.shortDisplayName || x.team.name || ""]);
    for (const x of [h, a]) if (x.team.color) { const c = [x.team.color, x.team.alternateColor || ""]; for (const n of [x.team.displayName, x.team.shortDisplayName, x.team.name]) if (n) COL[normC(n)] = c; }
    P.push({ id: ev.id, s, l: (ev.season && ev.season.slug) || (j && j.leagues && j.leagues[0] && j.leagues[0].name) || s, h: ev.date, e, st: c.status && c.status.type && c.status.type.state });
    for (const x of e) if (!equipos[x[0]] || /^(uefa|fifa|eng\.fa|eng\.league|eng\.trophy|esp\.copa|ita\.coppa|ger\.dfb|fra\.coupe|ned\.cup|por\.taca|conmebol|concacaf|afc)|super|charity|\.cup|league_cup|copa/.test(equipos[x[0]].s)) equipos[x[0]] = { n: x[1], s };
  }
  await dormir(300);
}
// Red de seguridad: el tablero general de ESPN ("all") trae copas que no están en la lista. De ahí sumo los partidos donde
// juega algún club que ya seguimos (así un torneo raro no deja un ticket "sin partido").
{ const ya = new Set(P.map(p => p.id)); let n = 0;
  for (let d = new Date(desde); d <= hasta; d = new Date(+d + 864e5)) { const x = await json(`${BASE}all/scoreboard?dates=${f(d)}`);
    for (const ev of (x && x.events) || []) { const c = ev.competitions && ev.competitions[0]; if (!c || ya.has(ev.id)) continue;
      const h = (c.competitors || []).find(q => q.homeAway === "home"), a = (c.competitors || []).find(q => q.homeAway === "away"); if (!h || !a || !(equipos[h.team.id] || equipos[a.team.id])) continue;
      ya.add(ev.id); n++; P.push({ id: ev.id, s: "all", l: (ev.season && ev.season.slug) || "copa", h: ev.date, e: [h, a].map(q => [q.team.id, q.team.displayName, q.team.shortDisplayName || q.team.name || ""]), st: c.status && c.status.type && c.status.type.state }) } }
  console.log(`Del tablero general: ${n} partidos más`); }
const PEDIDAS = new Set(P.map(p => p.s)); console.log("Sin partidos en ESPN:", SLUGS.filter(s => !PEDIDAS.has(s)).join(" ") || "—");
console.log(`Calendario: ${P.length} partidos de ${new Set(P.map(p => p.s)).size} competencias, ${Object.keys(equipos).length} equipos`);
// Planteles (nombres): primero con la liga del equipo; si no, con la copa donde apareció
const R = {};
let k = 0;
for (const [id, q] of Object.entries(equipos)) {
  const j = await json(`${BASE}${q.s}/teams/${id}/roster`);
  const ath = ((j && j.athletes) || []).flatMap(a => a.items ? a.items : [a]);
  const ns = ath.map(a => a.displayName || a.fullName).filter(Boolean);
  if (ns.length) R[id] = ns;
  if (++k % 25 === 0) await dormir(500);
}
console.log(`Planteles: ${Object.keys(R).length} equipos con jugadores`);
P.sort((a, b) => a.h.localeCompare(b.h));
const id = await gistId(), CALX = { v: 1, ts: Date.now(), p: P, r: R };
try { const viejos = (await leer(id, "colores.json")) || {}; await escribir(id, { "colores.json": { ...viejos, ...COL } }); console.log(`Colores: ${Object.keys(COL).length} nombres`); } catch (e) { console.log("colores:", e.message) }
for (let k = 0; ; k++) { try { await escribir(id, { "calendario.json": CALX }); break } catch (e) { if (k >= 4) throw e; console.log("reintento:", e.message); await dormir(4000) } }
// Lo aplico ya mismo al registro en la nube (la web hace lo mismo al abrir): cada pata sin partido queda atada al suyo
const fArt = h => new Date(new Date(h).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const RUIDO_EQ = new Set(["fc", "cf", "sc", "afc", "ssc", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "calcio", "sporting", "united", "city", "town"]);
const tokEq2 = t => FB.normT(t || "").split(/[^a-z0-9]+/).filter(x => x.length > 2 && !RUIDO_EQ.has(x) && !/^\d+$/.test(x));
const eqParecido = (a, b) => { const A = tokEq2(a), B = tokEq2(b); return A.length && B.length && A.some(w => B.some(v => v === w || (v.length >= 5 && w.length >= 5 && (v.startsWith(w) || w.startsWith(v))))) };
function enlazarCal(CAL, REG, log) {
  if (!CAL || !CAL.p) return 0; let n = 0;
  const equiposDe = pt => { // por plantel; si no aparece en ninguno, por el nombre del equipo
    const ids = Object.entries(CAL.r || {}).filter(([, ns]) => ns.some(x => FB.mismoJugador(pt.jug, x))).map(([id]) => id);
    if (ids.length) return ids;
    if (!pt.eq) return [];
    return [...new Set(CAL.p.flatMap(p => p.e.filter(e => eqParecido(pt.eq, e[1]) || eqParecido(pt.eq, e[2])).map(e => e[0])))];
  };
  for (const r of REG) {
    if (!(r.estado === "pendiente" || (r.estado === "cashout" && !r.sinCO))) continue;
    const libres = r.patas.filter(pt => !pt.mid && !pt.cal && pt.res == null && !pt.nulo); if (!libres.length) continue;
    const desde = (r.ts || Date.now()) - 6 * 3600e3, una = /crear/i.test(r.tipo || "");
    const cands = pt => { const ids = equiposDe(pt); return CAL.p.filter(p => p.e.some(e => ids.includes(e[0])) && (pt.fj ? fArt(p.h) === pt.fj : Date.parse(p.h) >= desde)) };
    const asignar = (pt, p) => { const k = p.e.findIndex(e => equiposDe(pt).includes(e[0]));
      Object.assign(pt, { cal: p.id, calS: p.s, hora: p.h, eqn: p.e.map(e => e[1]), fj: fArt(p.h), liga: p.l }); if (!pt.eq && k >= 0) pt.eq = p.e[k][1]; n++; r.mod = Date.now(); log && log(`${r.casa} $${r.stake} · ${pt.jug} → ${p.e[0][1]} vs ${p.e[1][1]} (${fArt(p.h)})`) };
    if (una) { // un solo partido para todas las patas: el primero que tiene a los equipos de todas
      const todas = r.patas.filter(pt => !pt.nulo), ya = r.patas.find(pt => pt.cal);
      let ok = ya ? CAL.p.filter(p => p.id === ya.cal) : null;
      for (const pt of todas) { const c = cands(pt); if (!c.length) continue; ok = ok ? ok.filter(p => c.includes(p)) : c }
      if (ok && ok.length) { const p = ok.sort((a, b) => a.h.localeCompare(b.h))[0]; libres.forEach(pt => asignar(pt, p)); if (!r.partido) r.partido = p.e[0][1] + " vs " + p.e[1][1] }
    } else for (const pt of libres) { const c = cands(pt).sort((a, b) => a.h.localeCompare(b.h)); if (c.length) asignar(pt, c[0]) }
  }
  return n;
}

const RG = await leer(id, "reg.json");
if (RG && RG.r) {
  const lista = Object.values(RG.r).filter(t => !RG.del || !RG.del[t.id]);
  const n = enlazarCal(CALX, lista, x => console.log("ATO", x));
  if (n) { for (let k = 0; ; k++) { try { await escribir(id, { "reg.json": RG }); break } catch (e) { if (k >= 4) throw e; console.log("reintento:", e.message); await dormir(4000) } } console.log(`Registro: ${n} patas atadas a su partido del calendario`); } else console.log("Registro: nada para atar");
}
