// Calendario de ESPN (API pública, sin clave): todos los partidos de las ligas y copas que seguimos, de 4 días atrás a
// 3 semanas adelante, con los planteles de cada equipo. La web lo usa para ubicar cada pata en su partido real desde que
// registrás el ticket (aunque LudoProps todavía no lo haya cargado) y para liquidarla por nombre al terminar.
import { gistId, escribir } from "./lib.mjs";
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
const SLUGS = ["uefa.champions", "uefa.europa", "uefa.europa.conf", "eng.1", "eng.2", "eng.3", "eng.4", "eng.fa", "eng.league_cup", "esp.1", "esp.2", "esp.copa_del_rey",
  "ita.1", "ita.2", "ita.coppa_italia", "ger.1", "ger.2", "ger.3", "ger.dfb_pokal", "fra.1", "fra.2", "fra.coupe_de_france", "ned.1", "ned.2", "ned.cup", "por.1", "por.taca.portugal", "bel.1", "tur.1",
  "sco.1", "aut.1", "den.1", "sui.1", "gre.1", "ksa.1", "usa.1", "mex.1", "arg.1", "bra.1", "conmebol.libertadores", "conmebol.sudamericana", "afc.champions", "ind.1", "jpn.1", "pol.1", "cze.1"];
const dormir = ms => new Promise(r => setTimeout(r, ms));
let LOG = 0;
const json = async u => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u); if (LOG++ < 4) console.log(r.status, u); if (r.ok) return await r.json(); if (r.status === 404 || r.status === 400) return null; } catch (e) { if (LOG++ < 4) console.log("error", e.message, u); } await dormir(1500); } return null; };
const f = d => d.toISOString().slice(0, 10).replace(/-/g, "");
const desde = new Date(Date.now() - 4 * 864e5), hasta = new Date(Date.now() + 21 * 864e5);
const P = [], equipos = {}; // equipos: id → { n, s: slug para pedir el plantel }
for (const s of SLUGS) {
  // Rango de fechas; si ESPN no lo acepta para esa liga, día por día
  let evs = ((await json(`${BASE}${s}/scoreboard?dates=${f(desde)}-${f(hasta)}`)) || {}).events || [], j = null;
  if (!evs.length) for (let d = new Date(desde); d <= hasta; d = new Date(+d + 864e5)) { const x = await json(`${BASE}${s}/scoreboard?dates=${f(d)}`); if (x) { j = j || x; evs.push(...(x.events || [])) } }
  else j = { leagues: [] };
  for (const ev of evs) {
    const c = ev.competitions && ev.competitions[0]; if (!c) continue;
    const h = (c.competitors || []).find(x => x.homeAway === "home"), a = (c.competitors || []).find(x => x.homeAway === "away"); if (!h || !a) continue;
    const e = [h, a].map(x => [x.team.id, x.team.displayName, x.team.shortDisplayName || x.team.name || ""]);
    P.push({ id: ev.id, s, l: (ev.season && ev.season.slug) || (j && j.leagues && j.leagues[0] && j.leagues[0].name) || s, h: ev.date, e, st: c.status && c.status.type && c.status.type.state });
    for (const x of e) if (!equipos[x[0]] || /^(uefa|eng\.fa|eng\.league|esp\.copa|ita\.coppa|ger\.dfb|fra\.coupe|ned\.cup|por\.taca|conmebol|afc)/.test(equipos[x[0]].s)) equipos[x[0]] = { n: x[1], s };
  }
  await dormir(300);
}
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
await escribir(await gistId(), { "calendario.json": { v: 1, ts: Date.now(), p: P, r: R } });
