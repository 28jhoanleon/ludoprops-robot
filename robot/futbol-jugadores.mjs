// Archivo histórico de jugadores: cada lectura (hoy y próximos días) suma o actualiza la serie de cada jugador.
// Así el buscador de la app muestra estadísticas y gráfico de cualquier jugador que haya aparecido alguna vez,
// aunque hoy no tenga partido (por ejemplo para mirar cuotas de enero).
// Archivos en el gist: jug-idx.json (nombre, equipo, posición, fecha) y jug-0..f.json (series, repartidas por id).
import { gistId, leer, escribir } from "./lib.mjs";
const API = process.env.GH_API || "https://api.github.com";
const id = await gistId();
const g = await (await fetch(`${API}/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" } })).json();
const fuentes = ["futbol.json", ...Object.keys(g.files || {}).filter(f => /^futuro-\d{4}-\d\d-\d\d\.json$/.test(f))];
const HEX = "0123456789abcdef", parte = pid => HEX[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
const idx = (await leer(id, "jug-idx.json")) || {}, partes = {}, cambiadas = new Set();
const parteDe = async k => partes[k] || (partes[k] = (await leer(id, `jug-${k}.json`)) || {});
let n = 0;
for (const f of fuentes) {
  const D = await leer(id, f); if (!D || !D.partidos) continue;
  const ts = D.ts || Date.now();
  for (const p of D.partidos) for (const j of p.j || []) {
    if (!j.s || !Object.keys(j.s).length) continue;
    const pid = String(j.id), k = parte(pid), P = await parteDe(k), viejo = P[pid];
    if (viejo && viejo.ts > ts) continue; // ya tengo una lectura más nueva
    const eq = p.eq[+j.eq] || {}, riv = p.eq[1 - +j.eq] || {};
    P[pid] = { n: j.n, pos: j.pos, eq: eq.n, eqId: eq.id, loc: eq.loc || "", min: j.min, ti: j.ti, s: j.s, v: j.v, ts, liga: p.liga, prox: { mid: p.id, hora: p.hora, riv: riv.n } };
    idx[pid] = [j.n, eq.n, j.pos || "", eq.id, ts];
    cambiadas.add(k); n++;
  }
}
const out = { "jug-idx.json": idx };
for (const k of cambiadas) out[`jug-${k}.json`] = partes[k];
if (cambiadas.size) await escribir(id, out);
console.log(`Jugadores: ${n} actualizados, ${Object.keys(idx).length} en total, ${cambiadas.size} archivos.`);
