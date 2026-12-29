// Robot de resultados de fútbol: cuando un partido de la app termina, lee en LudoProps lo que
// hizo cada jugador (remates, al arco, faltas, barridas, atajadas, tarjetas) y lo guarda en
// res.json del gist. La web usa eso para marcar solas las patas registradas (Salió / No salió).
//
// res.json = {
//   seg: { mid: { h: hora, ts } },          // partidos a seguir (se suman desde futbol.json)
//   p:   { mid: { ts, e: "terminado", g: [gl, gv], j: { pid: { m: minutos, s: { stat: [conSuplente+, sinSuplente+] } } } } }
// }
import { gistId, leer, escribir, COMUN } from "./lib.mjs";

const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const STATS = ["remates", "al_arco", "recibidas", "faltas", "entradas", "atajadas", "tarjetas"];
const DURA = 110 * 60000;          // no pregunto antes de 110 min después del inicio
const MAX = 3 * 86400000;           // dejo de seguir un partido a los 3 días
const ahora = Date.now();

// Si LudoProps está caída no espero minutos por cada partido: 8 s por pedido y a la segunda falla seguida corto (se reintenta en 10 min)
let fallas = 0;
async function get(ruta) {
  if (fallas >= 2) throw new Error("LudoProps no responde");
  try { const x = await get0(ruta); fallas = 0; return x; } catch (e) { if (!/^HTTP 4/.test(e.message)) fallas++; throw e; }
}
async function get0(ruta) {
  const r = await COMUN.pedir(URL_FUTBOL + "api/" + ruta, { ms: 8000, intentos: 1, headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "es-AR,es;q=0.9", Referer: URL_FUTBOL } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
const dormir = ms => new Promise(r => setTimeout(r, ms));

const id = await gistId();
const D = await leer(id, "futbol.json");
const R = (await leer(id, "res.json")) || {};
R.seg = R.seg || {}; R.p = R.p || {};
let cambios = 0; const NOJ = new Set(["postergado", "suspendido"]);

// 1) Sumo a seguimiento los partidos de futbol.json (así no se pierden cuando el robot pasa al día siguiente)
if (D && D.partidos) for (const p of D.partidos) if (!R.seg[p.id] && (!R.p[p.id] || (NOJ.has(R.p[p.id].e) && Date.parse(p.hora) > ahora))) { R.seg[p.id] = { h: p.hora, ts: ahora }; delete R.p[p.id]; cambios++; } // reprogramado: vuelve a seguirse con la hora nueva

// 1b) Partidos dados por terminados sin stats (LudoProps las carga un rato después): vuelven a seguimiento
for (const [mid, x] of Object.entries(R.p)) if (x.e === "terminado" && Object.keys(x.j || {}).length < 10) { delete R.p[mid]; R.seg[mid] = { h: new Date((x.ts || ahora) - 3 * 3600e3).toISOString(), ts: ahora }; cambios++; }

// 2) Poda: resultados de más de 3 días y partidos que nunca terminaron
for (const [mid, x] of Object.entries(R.p)) if (ahora - (x.ts || 0) > (NOJ.has(x.e) ? 30 * 86400000 : MAX)) { delete R.p[mid]; cambios++; }
for (const [mid, x] of Object.entries(R.seg)) if (ahora - new Date(x.h).getTime() > MAX) { delete R.seg[mid]; cambios++; // no se supo más nada en 3 días: que no quede una pata pendiente para siempre
  if (!R.p[mid]) R.p[mid] = { ts: ahora, e: "suspendido", sin: 1 }; }

// 3) Leo los que ya deberían haber terminado
const listos = Object.entries(R.seg).filter(([, x]) => ahora - new Date(x.h).getTime() >= DURA);
console.log(`Siguiendo ${Object.keys(R.seg).length} partidos; ${listos.length} ya deberían haber terminado.`);
for (const [mid] of listos) {
  try {
    const j = {}; let meta = null, ok = true;
    for (const s of STATS) {
      const d = await get(`partido?id=${mid}&stat=${s}&linea=0.5&ultimos=5&supersub=1`);
      meta = meta || d.partido || {};
      if (meta.estado !== "terminado") { ok = false; break; }
      for (const e of d.equipos || []) {
        const iEste = (e.columnas || []).findIndex(c => c.este);
        if (iEste < 0) continue;
        for (const jg of e.jugadores || []) {
          const c = (jg.celdas || [])[iEste];
          if (!c) continue; // no jugó
          const x = j[jg.id] || (j[jg.id] = { m: c.min || 0, t: c.tit ? 1 : 0, s: {} });
          x.s[s] = [c.t ?? c.v ?? 0, c.v ?? 0];
        }
      }
      await dormir(400);
    }
    if (!ok) {
      const nj = meta && COMUN.noSeJuega(meta.estado);
      // Cancelado: se anula. Postergado o suspendido: lo guardo (la app pide que lo marques) y lo sigo mirando, por si se reanuda
      if (nj) { if (nj === "cancelado") delete R.seg[mid]; if (!R.p[mid] || R.p[mid].e !== nj) { R.p[mid] = { ts: ahora, e: nj }; cambios++; } console.log(`  ${mid}: ${nj}`); }
      else console.log(`  ${mid}: todavía ${meta && meta.estado}`);
      continue;
    }
    if (Object.keys(j).length < 10) { console.log(`  ${meta.local && meta.local.nombre} ${meta.goles_local}-${meta.goles_visita} ${meta.visita && meta.visita.nombre}: terminado, pero LudoProps todavía no cargó las estadísticas`); continue; }
    R.p[mid] = { ts: ahora, e: "terminado", g: [meta.goles_local, meta.goles_visita], j };
    delete R.seg[mid]; cambios++;
    console.log(`  ${meta.local && meta.local.nombre} ${meta.goles_local}-${meta.goles_visita} ${meta.visita && meta.visita.nombre}: ${Object.keys(j).length} jugadores guardados`);
  } catch (e) { console.log(`  ${mid}: no pude leerlo (${e.message})`); }
}

if (cambios) { await escribir(id, { "res.json": R }); console.log(`res.json actualizado (${Object.keys(R.p).length} partidos con resultado).`); }
else console.log("Sin cambios.");
