// Medición a pedido (30/12): "soñadoras del partido". Tres jugadores del mismo partido a cuota alta (al arco 2+, remates 3+ o 4+),
// con las cuotas guardadas de cada día, y saliendo con el cash out. Solo mira e imprime totales: no guarda nada ni muestra cuotas sueltas.
import "../docs/comun.js"; import "../docs/futbol/logic.js";
import { gistId, leer } from "./lib.mjs"; import { partidoEspn, minutoA } from "./cobro.mjs";
const FB = globalThis.FB, id = await gistId(), RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {}, AU = (await leer(id, "auditoria.json")) || { dias: {} };
const CU = { remates: ["R", "A", "G"], al_arco: ["A", "G"] }, SS = new Set([47, 133, 87, 55, 54, 53, 42, 73, 141, 222].map(String));
const TK = [], DIAS = []; for (let d = Date.parse("2026-12-05T00:00:00Z"); d < Date.now() - 864e5; d += 864e5) DIAS.push(new Date(d).toISOString().slice(0, 10));
let sinFoto = 0, partidos = 0, sinMin = 0;
for (const f of DIAS) {
  const D = await leer(id, `foto-${f}.json`).catch(() => null); if (!D || !D.partidos) { sinFoto++; continue; }
  const evs = []; for (const g of [f, new Date(Date.parse(f + "T00:00:00Z") + 864e5).toISOString().slice(0, 10)]) { const r = await leer(id, `ritmo-${g}.json`).catch(() => null); if (r && r.ev) evs.push(...Object.values(r.ev)); }
  FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, FB.calibracion(AU, []).f), P = new Map(); for (const e of A.todos) { if (!P.has(e.p.id)) P.set(e.p.id, []); P.get(e.p.id).push(e); }
  const dia = [];
  for (const p of D.partidos) { const R = RES[p.id]; if (!R || R.e !== "terminado" || !SS.has(String(p.ligaId))) continue; const v = partidoEspn(evs, p); if (!v) { sinMin++; continue; } partidos++;
    const rec = k => p.eq.map(q => (q.res && q.res[k] && q.res[k][1]) || 0), ab = { al_arco: rec("al_arco"), remates: rec("remates") };
    for (const [k, s, L, lo, hi] of [["al arco 2+", "al_arco", 1.5, 2.2, 9], ["remates 3+", "remates", 2.5, 1.8, 7], ["remates 4+", "remates", 3.5, 2.2, 10]]) {
      const c = []; for (const e of P.get(p.id) || []) { if (e.s !== s || e.L !== L || !e.j.tit || e.j.baja) continue; const cu = e.b365 || e.betano; if (!cu || cu < lo || cu > hi) continue;
        const j = R.j && R.j[e.j.id], m = FB.ritmoCal(A.todos, p.id, e.j.id, s) ?? FB.ritmoDe(e.hit, L + 0.5); if (m == null) continue;
        c.push({ e, cu, v: e.hit * cu, lado: +e.j.eq, m, nj: !j, res: !!j && ((j.s && j.s[s] && j.s[s][0]) || 0) > L, sale: j && j.m && j.m < 88 && j.t ? j.m : null, ev: v.t.filter(x => CU[s].includes(x[3]) && FB.mismoJugador(e.j.n, x[1])).map(x => x[0]) }); }
      if (c.length >= 3) dia.push({ f, p, k, s, c, ab: Math.min(...ab[s]) + 0.5 * Math.max(...ab[s]), rec: ab[s] }); } }
  for (const k of new Set(dia.map(x => x.k))) dia.filter(x => x.k === k).sort((a, b) => b.ab - a.ab).forEach((x, i) => { x.pos = i; TK.push(x); });
}
console.log(`días con cuotas: ${DIAS.length - sinFoto} · partidos con cuotas, resultado y minuto: ${partidos} · sin minuto: ${sinMin}`);
// Oferta del cash cada 2 minutos de juego (calibrada con ofertas reales de bet365), en veces lo apostado
function oferta(g, cuota, k, s) { const of = []; let c = cuota; const V = g.filter(x => { if (x.nj) c /= x.cu; return !x.nj; });
  for (let t = 4; t <= 112; t += 2) { const m = minutoA(t); if (m >= 90) break; let muerta = 0; const ps = V.map(x => { const n = x.ev.filter(y => y <= m).length, nec = x.e.L + 0.5; if (n < nec && x.sale != null && m > x.sale) muerta = 1; return { s, c: FB.chanceVivo(s, x.m, n, nec - n, m), mid: 1 }; }); of.push([m, muerta || !ps.length ? 0 : c * FB.valorVivo(ps).casa]); }
  return { of, fin: V.every(x => x.res) ? c : 0 }; }
const REG = { "sin cerrar": (o, f) => [f, f > 0] }; for (const x of [2, 3, 5, 8]) REG[`cierro al llegar a x${x}`] = (o, f) => { const z = o.find(y => y[1] >= x); return z ? [z[1], 1] : [f, 0]; };
for (const x of [3, 5]) REG[`x${x}; si no, salgo al 60'`] = (o, f) => { const z = o.find(y => y[0] <= 60 && y[1] >= x), h = o.find(y => y[0] >= 60); return z ? [z[1], 1] : [h ? h[1] : f, 0]; };
const trios = c => { const o = []; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) for (let k = j + 1; k < c.length; k++) o.push([c[i], c[j], c[k]]); return o; };
const FORMAS = { "los 3 de mejor valor": x => [[...x.c].sort((a, b) => b.v - a.v).slice(0, 3)], "los 3 que más patean": x => [[...x.c].sort((a, b) => a.cu - b.cu).slice(0, 3)], "cualquier trío (promedio)": x => trios(x.c.slice().sort((a, b) => a.cu - b.cu).slice(0, 9)) };
const med = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const k of ["al arco 2+", "remates 3+", "remates 4+"]) for (const [gn, gf] of [["todos los partidos", () => 1], ["los 2 donde más se remata, cada día", x => x.pos < 2]]) { const T = TK.filter(x => x.k === k && gf(x)); if (!T.length) continue;
  console.log(`\n=== Tres a ${k} · ${gn}: ${T.length} partidos`);
  for (const [fn, ff] of Object.entries(FORMAS)) { const M = T.map(x => ff(x).map(g => { const q = g.reduce((a, y) => a * y.cu, 1) * 0.88; return { q, o: oferta(g, q, k, x.s), g }; }).filter(z => z.q >= 15 && z.q <= 400)).filter(l => l.length); if (!M.length) continue;
    const sal = med(M.map(l => med(l.map(z => z.o.fin > 0 ? 1 : 0)))); console.log(` ${fn} (${M.length} partidos, cuota media @${med(M.map(l => med(l.map(z => z.q)))).toFixed(0)}, salieron ${(sal * 100).toFixed(1)}%)`);
    for (const [rn, rf] of Object.entries(REG)) { const v = M.map(l => { const y = l.map(z => rf(z.o.of, z.o.fin)); return [med(y.map(a => a[0])), med(y.map(a => +!!a[1]))]; }), m = med(v.map(a => a[0])), de = Math.sqrt(med(v.map(a => (a[0] - m) ** 2)) / v.length); console.log(`    ${rn}: vuelven $${Math.round(m * 1000)} ±${Math.round(de * 1000)} de cada $1.000 · pasó ${(med(v.map(a => a[1])) * 100).toFixed(0)}%`); } } }
