// Simulación: combinadas armadas con las simples de ayer (patas de partidos distintos)
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
new Function(fs.readFileSync("docs/futbol/logic.js", "utf8"))();
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" };
const id = await gistId();
let D = null, best = -1;
for (let page = 1; page <= 4; page++) {
  const cs = await (await fetch(`${API}/gists/${id}/commits?per_page=100&page=${page}`, { headers: H })).json();
  for (const c of cs) { if (c.committed_at < "2026-12-08T06" || c.committed_at > "2026-12-08T20") continue;
    const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json(); const f = g.files && g.files["futbol.json"]; if (!f) continue;
    let d; try { d = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content) } catch { continue }
    if (d.fecha !== "2026-12-08" || d.v !== 2) continue; const n = d.partidos.filter(p => Object.keys(p.q || {}).length).length * 1000 + d.partidos.length; if (n > best) { best = n; D = d } }
}
const XI = (await leer(id, "xi.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {};
FB.aplicarXI(D, XI); const A = FB.analizar(D, {});
const sal = e => { const r = RES[e.p.id]; const j = r && r.j && r.j[e.j.id]; if (!j) return null; const v = j.s && j.s[e.s]; return (v ? v[0] : 0) > e.L; };
const c = e => e.cuota || e.betano;
function sim(nombre, filtro, k, maxN) {
  // Una pata por partido: la mejor por puntaje; armo combinadas de k patas con los mejores partidos, sin repetir patas
  const porP = {}; for (const e of A.picks.filter(filtro)) { if (sal(e) == null) continue; if (!porP[e.p.id] || e.pj.v > porP[e.p.id].pj.v) porP[e.p.id] = e; }
  const legs = Object.values(porP).sort((a, b) => b.pj.v - a.pj.v);
  let n = 0, h = 0, u = 0, det = [];
  for (let i = 0; i + k <= legs.length && n < maxN; i += k) { const ps = legs.slice(i, i + k), cu = ps.reduce((a, e) => a * c(e), 1), ok = ps.every(sal); n++; if (ok) { h++; u += cu - 1 } else u -= 1; det.push(`${ok ? "✓" : "✗"}@${cu.toFixed(2)}[${ps.map(e => (sal(e) ? "✓" : "✗") + e.j.n.split(" ").pop() + " " + FB.sel(e.s, e.L)).join(", ")}]`); }
  const sueltas = legs.slice(0, n * k), us = sueltas.reduce((a, e) => a + (sal(e) ? c(e) - 1 : -1), 0), hs = sueltas.filter(sal).length;
  console.log(`SIM|${nombre}|k=${k}|${h}/${n} salieron|${u >= 0 ? "+" : ""}${u.toFixed(1)}u|mismas patas como simples: ${hs}/${sueltas.length} ${us >= 0 ? "+" : ""}${us.toFixed(1)}u`);
  det.forEach(d => console.log("  DET|" + d));
}
const RA = e => e.s === "remates" || e.s === "al_arco";
sim("Remates/al arco, prob ≥50%", e => RA(e) && e.hit >= 0.5, 2, 10);
sim("Remates/al arco, prob ≥50%", e => RA(e) && e.hit >= 0.5, 3, 8);
sim("Remates/al arco, prob ≥60%", e => RA(e) && e.hit >= 0.6, 2, 10);
sim("Remates/al arco, prob ≥60%", e => RA(e) && e.hit >= 0.6, 3, 8);
sim("Todas las simples, top puntaje", e => true, 2, 10);
sim("Todas las simples, top puntaje", e => true, 3, 8);
sim("Sin recibidas/tarjetas, prob ≥55%", e => !["recibidas", "tarjetas"].includes(e.s) && e.hit >= 0.55, 3, 8);
