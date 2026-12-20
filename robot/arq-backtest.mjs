// Solo lectura: backtest de combinadas de arqueros del MISMO HORARIO con las cuotas reales de bet365.
// Para cada día con foto (lo que la app veía a la mañana) y resultado: todos los arqueros titulares, su chance por
// línea (la misma cuenta de la app), la cuota de bet365 de 3+/4+/5+/6+ si estaba, y lo que atajó de verdad.
// Prueba muchas reglas (líneas, chance mínima, dobles/triples, cuota mínima) y dice cuál habría ganado plata.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const F = (await leer(id, "fotos.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const CAL = FB.calibracion(AU, LEGS).f;
// Atajadas reales: res.json (LudoProps) y, si no está, el relato de ESPN (ritmo-AAAA-MM-DD.json)
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const fechas = Object.keys(F).filter(f => f <= hoy).sort();
const probTecho = e => { const w10 = e.W[10].pct, w20 = e.W[20].pct, w40 = e.W[40].pct; if (w10 == null || w40 == null) return null;
  let pr = 0.45 * w10 + 0.3 * (w20 ?? w40) + 0.25 * w40; const f = e.cr && e.cr.f ? Math.min(1.3, Math.max(0.75, Math.sqrt(e.cr.f))) : 1; pr *= f;
  if (e.hitRaw > 0 && e.hit > 0) pr *= Math.min(1.05, e.hit / e.hitRaw); return Math.min(0.95, pr); };
const K = []; // un registro por arquero y línea: { d, t (hora), mid, jid, n, L, pr, c, v }
for (const d of fechas) {
  const D = await leer(id, "foto-" + d + ".json"); if (!D) continue;
  const RT = (await leer(id, `ritmo-${d}.json`)) || { ev: {} };
  FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, CAL);
  for (const g of A.arq || []) {
    let v = null; const r = RES[g.p.id];
    if (r && r.e === "terminado") { const j = r.j && r.j[g.j.id]; v = j ? (j.s && j.s.atajadas ? j.s.atajadas[0] : 0) : "nj"; }
    if (v == null) for (const p of Object.values(RT.ev || {})) { if (p.sin || !p.e.some(e => FB.normT(e).includes(FB.normT(g.p.eq[g.j.eq].n).split(" ")[0]))) continue;
      const s = p.t.filter(x => x[3] === "S" && FB.mismoJugador(g.j.n, x[1])).length; if (s || p.t.length) { v = s; break; } }
    if (v == null) continue;
    for (const e of g.evs) { if (e.L < 2 || e.L > 5.5) continue; const pr = probTecho(e); if (pr == null) continue;
      K.push({ d, t: Date.parse(g.p.hora), mid: g.p.id, jid: g.j.id, n: g.j.n, L: e.L, pr, c: e.b365 || null, v }); }
  }
}
const dias = [...new Set(K.map(k => k.d))];
console.log(`Días: ${dias.join(", ")} · registros arquero×línea: ${K.length} · con cuota bet365: ${K.filter(k => k.c).length}`);
// Sueltas por línea (para ver qué tan bien está la chance de la app y qué paga la casa)
for (const L of [2.5, 3.5, 4.5, 5.5]) { const ks = K.filter(k => k.L === L && k.v !== "nj"), cc = ks.filter(k => k.c);
  const roi = cc.length ? cc.reduce((a, k) => a + (k.v > k.L ? k.c - 1 : -1), 0) / cc.length : null;
  console.log(`SUELTA ${L + 0.5}+ | ${ks.filter(k => k.v > k.L).length}/${ks.length} salieron (${Math.round(ks.filter(k => k.v > k.L).length / ks.length * 100)}%) · app daba ${Math.round(ks.reduce((a, k) => a + k.pr, 0) / ks.length * 100)}% · con cuota ${cc.length}${roi != null ? `, ROI ${Math.round(roi * 100)}%, cuota media @${(cc.reduce((a, k) => a + k.c, 0) / cc.length).toFixed(2)}` : ""}`); }
// Combinadas del mismo horario (±20 min): pares y tríos de arqueros distintos, cada uno con una línea
const sale = k => k.v === "nj" ? null : k.v > k.L; // nj = anulada
function combos(filtro, n) {
  const out = [];
  for (const d of dias) { const ks = K.filter(k => k.d === d && filtro(k));
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j]; if (a.jid === b.jid || Math.abs(a.t - b.t) > 20 * 60000) continue;
      if (n === 2) out.push([a, b]);
      else for (let k = j + 1; k < ks.length; k++) { const c = ks[k]; if (c.jid === a.jid || c.jid === b.jid || Math.abs(c.t - a.t) > 20 * 60000) continue; out.push([a, b, c]); }
    } }
  return out;
}
const pegar = cs => { let n = 0, g = 0, u = 0, nc = 0, gc = 0; for (const c of cs) { const r = c.map(sale); if (r.some(x => x === false)) { n++; if (c.every(k => k.c)) { nc++; u -= 1; } continue; } n++; g++;
    if (c.every(k => k.c)) { nc++; gc++; u += c.filter((k, i) => r[i]).reduce((a, k) => a * k.c, 1) - 1; } }
  return { n, g, nc, gc, u }; };
const R = [];
const LINEAS = { "3+": [2.5], "4+": [3.5], "5+": [4.5], "6+": [5.5], "3+/4+": [2.5, 3.5], "4+/5+": [3.5, 4.5], "3+/5+": [2.5, 4.5], "todas": [2.5, 3.5, 4.5, 5.5] };
for (const [nom, Ls] of Object.entries(LINEAS)) for (const pmin of [0, 0.3, 0.45, 0.6, 0.75]) for (const n of [2, 3]) for (const cmin of [0, 1.5, 2]) {
  const cs = combos(k => Ls.includes(k.L) && k.pr >= pmin && (!cmin || (k.c && k.c >= cmin)), n).filter(c => Ls.length === 1 || new Set(c.map(k => k.L)).size > 1 || nom === "todas");
  if (cs.length < 6) continue; const x = pegar(cs);
  R.push({ regla: `${n === 2 ? "doble" : "triple"} ${nom} · chance≥${Math.round(pmin * 100)}%${cmin ? ` · cada cuota≥${cmin}` : ""}`, ...x, roi: x.nc ? x.u / x.nc : null });
}
R.sort((a, b) => (b.roi ?? -9) - (a.roi ?? -9));
console.log("\nMEJORES REGLAS (ROI con cuotas reales de bet365, 1 unidad por combinada):");
for (const x of R.filter(x => x.nc >= 8).slice(0, 25)) console.log(`REGLA ${x.regla} | ${x.g}/${x.n} salieron (${Math.round(x.g / x.n * 100)}%) | con cuota: ${x.gc}/${x.nc}, ${x.u >= 0 ? "+" : ""}${x.u.toFixed(1)}u, ROI ${Math.round(x.roi * 100)}%`);
console.log("\nPEORES:"); for (const x of R.filter(x => x.nc >= 8).slice(-6)) console.log(`REGLA ${x.regla} | ${x.g}/${x.n} | ROI ${Math.round(x.roi * 100)}%`);
// Las combinadas ganadoras de más cuota (para ver ejemplos reales)
const gan = []; for (const n of [2, 3]) for (const c of combos(k => !!k.c, n)) { const r = c.map(sale); if (r.every(x => x !== false) && r.some(x => x)) gan.push({ c, q: c.filter((k, i) => r[i]).reduce((a, k) => a * k.c, 1) }); }
gan.sort((a, b) => b.q - a.q);
console.log("\nEJEMPLOS GANADORES (mismo horario, cuota bet365):");
const ya = new Set(); for (const g of gan) { const k = g.c.map(k => k.jid).sort().join(); if (ya.has(k)) continue; ya.add(k); if (ya.size > 15) break;
  console.log(`GANA @${g.q.toFixed(1)} | ${g.c[0].d} ${new Date(g.c[0].t - 3 * 3600e3).toISOString().slice(11, 16)} | ${g.c.map(k => `${k.n} ${k.L + 0.5}+ @${k.c} (hizo ${k.v}, app ${Math.round(k.pr * 100)}%)`).join(" + ")}`); }
