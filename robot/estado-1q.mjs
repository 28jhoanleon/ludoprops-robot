// ⏱️ A mano: cómo viene acertando la app en 1º cuarto y qué elige para hoy. Solo jugadores y aciertos, sin cuotas ni datos personales.
import { LP, gistId, leer, calibrar } from "./lib.mjs";
const id = await gistId(), A = await leer(id, "audit.json"), d = await leer(id, "data.json"), log = x => console.log("» " + x); await calibrar(id);
const D = Object.entries(A.dias || A.d || {}).filter(([, x]) => x && x.G).sort(), dias = D.length ? D : (Array.isArray(A.dias) ? A.dias.map(x => [x.f || x.fecha, x]) : []);
log("claves " + Object.keys(A).join(",") + " · días " + dias.length + " · un día " + Object.keys((dias[dias.length - 1] || [, {}])[1] || {}).join(","));
const NOM = { q1mas: "más (app)", q1men: "menos (app)", q1ok: "jugables", dq1: "dudosas", n75q: "en prueba" };
for (const [tit, X] of [["todo", dias], ["últimos 5 días", dias.slice(-5)]]) for (const k in NOM) { const s = X.reduce((s, [, x]) => { const g = (x.G || x.g || {})[k]; if (g) { s.n += g.n; s.g += g.g; s.sp += g.sp; s.u += g.u || 0; } return s; }, { n: 0, g: 0, sp: 0, u: 0 }); if (s.n) log(`${tit} · ${NOM[k]}: ${s.g} de ${s.n} (${Math.round(s.g / s.n * 100)}%) · esperaba ${Math.round(s.sp / s.n * 100)}% · saldo ${s.u.toFixed(1)}`); }
const C = {}; for (const [, x] of dias) for (const c of x.cmb || x.C || []) if (/1º cuarto/.test(c.t)) { const k = c.t.replace(/^\S+ /, ""); (C[k] = C[k] || [0, 0]); C[k][0] += c.g; C[k][1]++; } for (const k in C) log(`combinada ${k}: ${C[k][0]} de ${C[k][1]}`);
const Q = (d.q1 || []).map(x => ({ ...x, fecha: d.fecha })), I = LP.cuarto(Q), t = x => `${x.n} (${x.eq}) ${x.u ? "menos" : "más"} ${x.l} ${x.pk.slice(3)} · app ${Math.round(LP.q1Pr(x) * 100)}% · casa ${x.ca} · últ10 ${x.u10} · temp ${x.t} · acierto ${x.ac} · ${x.mn}`;
log(`hoy ${d.fecha}, leído ${new Date(d.ts).toISOString()} · ${Q.length} líneas, ${I.length} elegidas`); I.slice(0, 20).forEach(i => log("  " + t(Q[i])));
for (const c of LP.cuartoCombos(Q)) log("  " + c.nm + ": " + c.L.map(i => Q[i].n + " (" + Q[i].eq + ") " + (Q[i].u ? "menos " : "más ") + Q[i].l + " " + Q[i].pk.slice(3)).join(" + "));
