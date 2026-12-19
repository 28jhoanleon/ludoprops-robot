// Archivo histórico de jugadores: cada lectura (hoy y próximos días) suma o actualiza la serie de cada jugador.
// Así el buscador de la app muestra estadísticas y gráfico de cualquier jugador que haya aparecido alguna vez,
// aunque hoy no tenga partido (por ejemplo para mirar cuotas de enero).
// Archivos en el gist: jug-idx.json (nombre, equipo, posición, fecha) y jug-0..f.json (series, repartidas por id).
import { gistId, leer, escribir } from "./lib.mjs";
import { aplicarFix } from "./espn-fix-lib.mjs";
const API = process.env.GH_API || "https://api.github.com";
const HEX = "0123456789abcdef", parte = pid => HEX[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
// Base de jugadores en memoria: se cargan las partes que hacen falta, se mezclan lecturas y se guarda al final
export async function base(id) {
  const idx = (await leer(id, "jug-idx.json")) || {}, partes = {}, cambiadas = new Set();
  const parteDe = async k => partes[k] || (partes[k] = (await leer(id, `jug-${k}.json`)) || {});
  // Partidos de cada equipo (rival, fecha, resultado) por lectura: el jugador usa la de su misma lectura (mismo ts)
  const eqs = {}, eqCamb = new Set();
  const eqDe = async k => eqs[k] || (eqs[k] = (await leer(id, `jug-eq-${k}.json`)) || {});
  let n = 0, FX = null; // correcciones de ESPN (futbol-corregir-espn.mjs): se aplican en cada lectura nueva
  async function mezclar(D, ts0) {
    if (!FX) FX = ((await leer(id, "espn-fix.json").catch(() => null)) || {}).fx || {}; // ts0 = "hora": cada partido con su fecha (lecturas de días pasados)
    for (const p of D.partidos || []) for (const e of p.eq || []) {
      if (!e.id || !e.c || !e.c.length) continue;
      const ts = ts0 === "hora" ? Date.parse(p.hora) || Date.now() : ts0, k = parte(String(e.id)), E = await eqDe(k);
      const t = E[e.id] || (E[e.id] = {}); if (t[ts]) continue;
      t[ts] = e.c; for (const v of Object.keys(t).map(Number).sort((a, b) => b - a).slice(4)) delete t[v]; // las últimas 4 lecturas
      eqCamb.add(k);
    }
    for (const p of D.partidos || []) for (const j of p.j || []) {
      const ts = ts0 === "hora" ? Date.parse(p.hora) || Date.now() : ts0;
      if (!j.s || !Object.keys(j.s).length) continue;
      const pid = String(j.id), k = parte(pid), P = await parteDe(k), viejo = P[pid];
      if (viejo && viejo.ts > ts) continue; // ya tengo una lectura más nueva
      const eq = p.eq[+j.eq] || {}, riv = p.eq[1 - +j.eq] || {};
      P[pid] = { n: j.n, pos: j.pos, eq: eq.n, eqId: eq.id, loc: eq.loc || "", min: j.min, ti: j.ti, s: j.s, v: j.v, ts, liga: p.liga, prox: { mid: p.id, hora: p.hora, riv: riv.n } };
      if (FX[pid] && eq.id) { const E = await eqDe(parte(String(eq.id))); aplicarFix(P[pid], E[eq.id] && E[eq.id][ts], FX[pid]); }
      idx[pid] = [j.n, eq.n, j.pos || "", eq.id, ts];
      cambiadas.add(k); n++;
    }
  }
  async function guardar() { const out = { "jug-idx.json": idx }; for (const k of cambiadas) out[`jug-${k}.json`] = partes[k]; for (const k of eqCamb) out[`jug-eq-${k}.json`] = eqs[k]; if (cambiadas.size || eqCamb.size) await escribir(id, out); const r = { n, total: Object.keys(idx).length, archivos: cambiadas.size }; cambiadas.clear(); n = 0; return r }
  return { mezclar, guardar };
}
if (process.argv[1] && process.argv[1].endsWith("futbol-jugadores.mjs")) {
const id = await gistId();
const g = await (await fetch(`${API}/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" } })).json();
const fuentes = ["futbol.json", ...Object.keys(g.files || {}).filter(f => /^futuro-\d{4}-\d\d-\d\d\.json$/.test(f))];
const B = await base(id);
for (const f of fuentes) {
  const D = await leer(id, f); if (!D || !D.partidos) continue;
  await B.mezclar(D, D.ts || Date.now());
}
const r = await B.guardar();
console.log(`Jugadores: ${r.n} actualizados, ${r.total} en total, ${r.archivos} archivos.`);
}
