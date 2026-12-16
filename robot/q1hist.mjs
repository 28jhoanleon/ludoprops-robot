// 🔬 Análisis de 1º cuarto: todas las líneas de 1º cuarto de cada día vs lo que pasó (jugada a jugada ESPN)
process.env.SOLO_FUNCS = "1";
const { resultados, lineasDelDia } = await import("./auditoria.mjs");
import { LP } from "./lib.mjs";
const DIAS = (process.env.DIAS || "2026-12-07,2026-12-08,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14,2026-12-15").split(",");
const filas = [];
for (const f of DIAS) {
  const P = await resultados(f), D = await lineasDelDia(f); if (!P || !D) { console.log(f, "sin datos"); continue; }
  const R = LP.adjuntar(LP.expandir(D.r).map(p => Object.assign({}, p, { fecha: f })), D);
  let n = 0;
  for (const p of R) { const pk = LP.pkOf(p); if (!/^1q_/.test(pk)) continue;
    const j = P.find(y => LP.sameName(y.n, p.n) && (!p.eq || y.eq === p.eq)); if (!j || j.dnp) continue; const v = j[pk]; if (v == null) continue;
    filas.push({ f, n: p.n, eq: p.eq, rv: p.rv, pk, l: p.l, u: p.u, t: p.t, tn: p.tn, dvp: p.dvp, mn: p.mn || "", tit: /titular/i.test(p.mn || "") && !/suplente|rotaci/i.test(p.mn || ""), conf: /confirmado/i.test(p.mn || ""), min: LP.minJ ? LP.minJ(p.mn) : 0, v, hit: v > p.l ? 1 : 0, pr: LP.prob(p) }); n++; }
  console.log(f, "líneas 1Q evaluadas:", n);
}
const pc = a => a.length ? Math.round(a.filter(x => x.hit).length / a.length * 100) + "% (" + a.filter(x => x.hit).length + "/" + a.length + ")" : "—";
const T = (tit, F) => console.log("R", tit.padEnd(46), pc(filas.filter(F)));
console.log("TOTAL 1Q:", filas.length);
T("todas", () => true);
for (const pk of ["1q_pts", "1q_reb", "1q_ast"]) { T(pk + " todas", x => x.pk == pk); for (const l of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5]) { const a = filas.filter(x => x.pk == pk && x.l == l); if (a.length >= 8) T(pk + " línea " + (l + .5) + "+", x => x.pk == pk && x.l == l); } }
for (const [a, b] of [[90, 101], [80, 90], [70, 80], [60, 70], [50, 60]]) T("últimos " + a + "-" + (b - 1) + "%", x => x.u >= a && x.u < b);
for (const [a, b] of [[90, 101], [80, 90], [70, 80]]) T("últimos " + a + "-" + (b - 1) + "% + temp 75%+", x => x.u >= a && x.u < b && x.t >= 75 && x.tn >= 10);
T("u≥80 t≥80 titular", x => x.u >= 80 && x.t >= 80 && x.tn >= 10 && x.tit);
T("u≥80 t≥80 titular min≥28", x => x.u >= 80 && x.t >= 80 && x.tn >= 10 && x.tit && x.min >= 28);
T("u≥90 t≥85 titular min≥28", x => x.u >= 90 && x.t >= 85 && x.tn >= 10 && x.tit && x.min >= 28);
T("u≥80 t≥80 titular min≥28 rival ≤15º", x => x.u >= 80 && x.t >= 80 && x.tn >= 10 && x.tit && x.min >= 28 && x.dvp && x.dvp <= 15);
T("u≥80 t≥80 suplente/rotación", x => x.u >= 80 && x.t >= 80 && x.tn >= 10 && !x.tit);
T("titular CONFIRMADO u≥80 t≥80", x => x.u >= 80 && x.t >= 80 && x.conf);
for (const pk of ["1q_pts", "1q_reb", "1q_ast"]) T(pk + " u≥80 t≥80 titular min≥28", x => x.pk == pk && x.u >= 80 && x.t >= 80 && x.tn >= 10 && x.tit && x.min >= 28);
// Calibración: lo que prometía la app vs lo que salió
for (const [a, b] of [[.85, 1], [.8, .85], [.75, .8], [.7, .75], [.65, .7], [.6, .65]]) { const S = filas.filter(x => x.pr >= a && x.pr < b); if (S.length) console.log("C prometía", Math.round(a * 100) + "-" + Math.round(b * 100) + "%", "salió", pc(S)); }
// Combinadas que se podían armar: cada día, las 2 / 3 / 4 mejores 1Q (regla u≥80 t≥80 titular min≥28), un jugador por pata
const REG = x => x.pr >= .70;
filas.filter(REG).forEach(x => console.log("A", x.f.slice(5), x.hit ? "✓" : "✗", x.n, "(" + x.eq + ")", (x.l + .5) + "+", x.pk, "hizo", x.v, "u" + x.u, "t" + x.t + "/" + x.tn, "dvp" + x.dvp, Math.round(x.pr * 100) + "%", x.mn));
for (const k of [2, 3, 4]) { let g = 0, n = 0; const det = [];
  for (const f of DIAS) { const C = filas.filter(x => x.f == f && REG(x)).sort((a, b) => b.pr - a.pr), vis = new Set(), L = [];
    for (const x of C) { if (vis.has(x.n) || L.length >= k) continue; vis.add(x.n); L.push(x); } if (L.length < k) continue; n++; const ok = L.every(x => x.hit); g += ok;
    det.push(f.slice(5) + (ok ? " ✅ " : " ❌ ") + L.map(x => (x.hit ? "✓" : "✗") + x.n.split(" ").pop() + " " + (x.l + .5) + "+" + x.pk.slice(3) + "(" + x.v + ")").join(" ")); }
  console.log("K" + k, "combinadas de", k, ":", g + "/" + n); det.forEach(d => console.log("   ", d)); }
// Top del día de hoy (si se pasa HOY=1 con la jornada actual)
