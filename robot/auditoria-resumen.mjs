// Solo lectura: resumen de auditoria.json (por mercado, top 10/20, combinadas vs sueltas, tickets, techo),
// calibración vigente y rendimiento por tramo de puntaje y de edge.
import "../docs/comun.js";
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB;
const id = await gistId();
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const dias = Object.keys(AU.dias).sort();
console.log("DIAS", dias.length, dias[0], "→", dias.at(-1));
const suma = (a, g) => { if (!g) return a; for (const k of ["n", "h", "esp", "espRaw", "be", "u", "nj"]) a[k] = (a[k] || 0) + (g[k] || 0); return a; };
const fmt = g => g && g.n ? `n ${g.n} · salió ${(g.h / g.n * 100).toFixed(1)}% · prometía ${(g.espRaw / g.n * 100).toFixed(1)}% (cal ${(g.esp / g.n * 100).toFixed(1)}%) · break-even ${(g.be / g.n * 100).toFixed(1)}% · ${g.u >= 0 ? "+" : ""}${g.u.toFixed(1)}u · ROI ${(g.u / g.n * 100).toFixed(1)}%` : "—";
const fmtT = g => g && g.n ? `n ${g.n} · ganados ${g.h} · ${g.u >= 0 ? "+" : ""}${(+g.u).toFixed(1)}u` : "—";
for (const d of dias) { const x = AU.dias[d]; console.log(`DIA ${d} | simples ${x.simples?.h}/${x.simples?.n} ${x.simples?.u}u | top10 ${x.top10?.h}/${x.top10?.n} ${x.top10?.u}u | top20 ${x.top20?.h}/${x.top20?.n} ${x.top20?.u}u | tickets ${x.tickets?.h}/${x.tickets?.n} ${x.tickets?.u}u | comb ${x.comb?.h}/${x.comb?.n} ${x.comb?.u}u | techo ${x.techo?.h}/${x.techo?.n} ${x.techo?.u}u`); }
const A = {};
for (const k of ["simples", "top10", "top20", "valor", "mala", "combSueltas"]) { A[k] = {}; for (const d of dias) suma(A[k], AU.dias[d][k]); console.log("ACUM", k.padEnd(12), fmt(A[k])); }
for (const k of ["tickets", "comb", "techo"]) { const g = { n: 0, h: 0, u: 0 }; for (const d of dias) { const x = AU.dias[d][k]; if (x) { g.n += x.n; g.h += x.h; g.u += x.u; } } console.log("ACUMT", k.padEnd(10), fmtT(g)); }
const M = {}; for (const d of dias) for (const [s, g] of Object.entries(AU.dias[d].st || {})) M[s] = suma(M[s] || {}, g);
for (const [s, g] of Object.entries(M)) console.log("MERCADO", s.padEnd(10), fmt(g));
// Últimos 10 días por mercado
const M10 = {}; for (const d of dias.slice(-10)) for (const [s, g] of Object.entries(AU.dias[d].st || {})) M10[s] = suma(M10[s] || {}, g);
for (const [s, g] of Object.entries(M10)) console.log("MERC10", s.padEnd(10), fmt(g));
// Calibración vigente
const legs = Object.values(R.r).filter(t => !R.del[t.id]).flatMap(t => t.patas || []);
const C = FB.calibracion(AU, legs);
console.log("CAL activa", C.activa, "dias", C.dias, "tuyas", C.tuyas, "factores", JSON.stringify(C.f));
for (const [s, x] of Object.entries(C.det)) if (x.n) console.log("CALDET", s, JSON.stringify({ n: x.n, salio: +(x.h / x.n).toFixed(3), esp: +(x.esp / x.n).toFixed(3), robot: x.robot.n, tuyas: x.tuyas.n }));
// Top 20 guardado por día: rendimiento por tramo de puntaje, por mercado y por cuota
const picks = dias.flatMap(d => (AU.dias[d].picks || []).map((p, i) => ({ ...p, rank: i + 1, d }))).filter(p => p.ok === true || p.ok === false);
const tramo = (nom, f) => { const G = {}; for (const p of picks) { const k = f(p); const g = G[k] = G[k] || { n: 0, h: 0, u: 0, be: 0, hit: 0 }; g.n++; g.hit += p.hit; g.be += p.c ? 1 / p.c : 0; if (p.ok) { g.h++; g.u += (p.c || 1) - 1; } else g.u -= 1; }
  for (const [k, g] of Object.entries(G).sort()) console.log(nom, String(k).padEnd(14), `n ${g.n} · salió ${(g.h / g.n * 100).toFixed(0)}% · prometía ${(g.hit / g.n * 100).toFixed(0)}% · be ${(g.be / g.n * 100).toFixed(0)}% · ${g.u >= 0 ? "+" : ""}${g.u.toFixed(1)}u · ROI ${(g.u / g.n * 100).toFixed(0)}%`); };
tramo("RANK", p => p.rank <= 5 ? "01-05" : p.rank <= 10 ? "06-10" : p.rank <= 15 ? "11-15" : "16-20");
tramo("PJ", p => p.pj >= 60 ? "60+" : p.pj >= 40 ? "40-59" : p.pj >= 20 ? "20-39" : "00-19");
tramo("MKT20", p => p.s);
tramo("CUOTA", p => !p.c ? "?" : p.c < 1.6 ? "a<1.6" : p.c < 2.2 ? "b1.6-2.2" : p.c < 3.5 ? "c2.2-3.5" : "d3.5+");
tramo("EDGE", p => { const e = p.hit - 1 / (p.c || 99); return e < 0.05 ? "a<5" : e < 0.10 ? "b5-10" : e < 0.20 ? "c10-20" : "d20+"; });
tramo("MKTxEDGE", p => p.s + (p.hit - 1 / (p.c || 99) >= 0.10 ? " ≥10" : " <10"));
// Armados: lo que la app mostró de verdad cada día y cómo terminó (por cada $1 puesto en cada ticket)
{ const T = {}, r2 = v => Math.round(v * 100) / 100;
  for (const d of dias) for (const k of ["remates", "al_arco", "atajadas", "mixto", "sonadora", "dosydos"]) { const x = AU.dias[d]["arm_" + k]; if (!x || !x.n) continue;
    const g = T[k] || (T[k] = { dias: 0, n: 0, h: 0, u: 0, co: 0, v60: 0, x3: 0, tope: 0, tr: 0 }); g.dias++; g.n += x.n; g.h += x.h; g.u += x.u;
    for (const t of x.det || []) { if (t.co) { g.co++; g.v60 += t.co.v; g.x3 += t.co.x3 ?? t.co.v; g.tope += t.co.tope; if (t.co.tope >= 3) g.tr++; }
      console.log(`ARMT ${d} ${k} @${t.c} ${t.ok ? "ENTERA" : "falta" + t.falta} ${t.co ? `60':${t.co.v} x3:${t.co.x3} tope:${t.co.tope}` : "sin minutos"} | ${t.pa} | ${t.patas.map(p => `${p.n} ${p.sel}=${p.v}`).join(" + ")}`); } }
  for (const [k, g] of Object.entries(T)) console.log(`ARMTOT ${k}: ${g.dias} días, ${g.n} tickets, enteras ${g.h}, sin cerrar vuelve ${r2((g.u + g.n) / g.n)} · medidos ${g.co}: al 60' ${r2(g.v60 / g.co)} · al triplicar o 60' ${r2(g.x3 / g.co)} · tocaron x3 ${g.tr}`); }
// Por liga, desde el 1/1/2027: simples y tickets de Armados (vuelve = por cada $1 puesto)
{ const T = {}, con = dias.filter(d => AU.dias[d].lig), v = (g) => g && g.n ? `${g.h}/${g.n} vuelve ${Math.round((g.u + g.n) / g.n * 100) / 100}` : "-"; for (const d of con) for (const [k, z] of Object.entries(AU.dias[d].lig)) { const x = T[k] || (T[k] = { s: { n: 0, h: 0, u: 0 }, a: { n: 0, h: 0, u: 0, cn: 0, cv: 0 } });
    if (z.s) for (const c of ["n", "h", "u"]) x.s[c] += z.s[c]; if (z.a) { for (const c of ["n", "h", "u"]) x.a[c] += z.a[c]; if (z.a.co) { x.a.cn += z.a.co.n; x.a.cv += z.a.co.v; } } }
  console.log(`LIGAS días ${con.length}`); for (const [k, x] of Object.entries(T).sort((a, b) => b[1].s.n - a[1].s.n)) console.log(`LIGA ${k} | simples ${v(x.s)} | armados ${v(x.a)}${x.a.cn ? ` · cerrando al 60' ${Math.round(x.a.cv / x.a.cn * 100) / 100} (${x.a.cn})` : ""}`); }
