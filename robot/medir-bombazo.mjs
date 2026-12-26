// 📏 A mano: ¿conviene una combinada diaria de cuota 50 a 150 con jugadores que vienen cambiando su juego?
// Usa las cuotas de bet365 como estaban ANTES de cada partido (historial del gist) y el resultado real (ESPN). Imprime solo totales.
process.env.SOLO_FUNCS = "1";
const { resultados, lineasDelDia } = await import("./auditoria.mjs"); import { LP } from "./lib.mjs";
const hoy = LP.artParts().fecha, N = +(process.env.DIAS || 18), F = [...Array(N)].map((_, i) => new Date(Date.parse(hoy + "T12:00:00Z") - (N - i) * 864e5).toISOString().slice(0, 10));
const BASE = { pts: 1, reb: 1, ast: 1, fg3m: 1, pra: 1, pr: 1, pa: 1, ra: 1, stl: 1, blk: 1 }, por = {}, X = [];
for (const f of F) { try {
  const P = await resultados(f); if (!P || P === "sin") { console.log("» " + f + " sin partidos cerrados"); continue; } const D = await lineasDelDia(f); if (!D) { console.log("» " + f + " sin cuotas guardadas"); continue; }
  const R = LP.adjuntar(LP.expandir(D.r).map(p => Object.assign({}, p, { fecha: f, un: D.un })), D), M = {}; R.forEach(p => { const k = p.id + "|" + LP.pkOf(p); if (!M[k]) M[k] = p; });
  const dia = []; for (const x of D.dif) { const p = M[x[0] + "|" + x[1]], q = x[5]; if (!p || x[3] || !BASE[x[1]] || !(q >= 1.6 && q <= 8) || p.les || !/titular/.test(p.mn || "")) continue;
    const j = P.find(y => LP.sameName(y.n, p.n) && y.eq === p.eq); if (!j || j.dnp || j[x[1]] == null) continue;
    const v = (p.v || []).slice(-Math.min(20, p.tn || 0)), n = v.length; if (n < 12) continue; const c = A => A.filter(y => y > x[2]).length, u5 = c(v.slice(-5)), an = v.slice(0, -5), pa = c(an) / an.length, h = c(v);
    const sc = LP.sinComp({ ...p, l: x[2] }); dia.push({ f, id: p.id, g: LP.juegoK(p), pk: x[1], l: x[2], q, hit: j[x[1]] > x[2] ? 1 : 0, h, n, u5, pa, fr: h / n, pr: (h + 30 * .92 / q) / (n + 30), sube: sc && sc.sube && sc.pc >= 50 ? 1 : 0 }); }
  por[f] = dia; X.push(...dia); console.log("» " + f + ": " + dia.length + " líneas");
} catch (e) { console.log("» " + f + " " + String(e.message).slice(0, 80)); } }
// Una línea por jugador y mercado en cada franja, para no contar diez veces lo mismo
const uno = A => { const m = {}; for (const x of A) { const b = x.q < 2.5 ? 1 : x.q < 4 ? 2 : 3, k = x.f + x.id + x.pk + b; if (!m[k] || Math.abs(x.q - [0, 2, 3.1, 5.5][b]) < Math.abs(m[k].q - [0, 2, 3.1, 5.5][b])) m[k] = x; } return Object.values(m); };
const cal = x => x.u5 >= 3 && x.pa <= .34, REG = { "todas": () => 1, "en alza (3+ de 5, antes ≤34%)": cal, "en alza y 4+ de 5": x => cal(x) && x.u5 >= 4, "parejo (20 partidos) sobre la cuota": x => x.fr * x.q >= 1.15, "mezcla ≥1": x => x.pr * x.q >= 1, "sube sin un compañero": x => x.sube, "en alza + sube": x => cal(x) && x.sube, "frío (0 de 5)": x => x.u5 == 0 };
const linea = (t, A) => { if (!A.length) return console.log("» " + t + ": 0"); const s = A.reduce((a, x) => a + (x.hit ? x.q : 0), 0) / A.length; console.log(`» ${t}: ${A.reduce((a, x) => a + x.hit, 0)} de ${A.length} (${Math.round(100 * A.reduce((a, x) => a + x.hit, 0) / A.length)}%), la cuota pedía ${Math.round(100 * A.reduce((a, x) => a + 1 / x.q, 0) / A.length)}% · cada $100 vuelven $${Math.round(100 * s)}`); };
for (const [t, r] of Object.entries(REG)) { linea(t, uno(X.filter(r))); }
for (const [a, b] of [[1.6, 2.5], [2.5, 4], [4, 8.01]]) { linea(`  cuota ${a}-${b} todas`, uno(X.filter(x => x.q >= a && x.q < b))); linea(`  cuota ${a}-${b} en alza`, uno(X.filter(x => x.q >= a && x.q < b && cal(x)))); }
for (const pk of Object.keys(BASE)) { linea("  en alza " + pk, uno(X.filter(x => x.pk == pk && cal(x)))); }
// La combinada: un solo partido, 3 a 5 jugadores distintos, cuota 50 a 150. La mejor de cada día y la mejor de cada partido
const arma = (A, val) => { const m = {}; for (const x of A) { const y = val(x); if (!m[x.id] || y > m[x.id].y) m[x.id] = { ...x, y }; } const L = Object.values(m).sort((a, b) => b.y - a.y).slice(0, 14); let mejor = null;
  const rec = (i, S, q, y) => { if (S.length >= 3 && q >= 50 && q <= 150 && (!mejor || y > mejor.y)) mejor = { S: S.slice(), q, y }; if (S.length == 5) return; for (let k = i; k < L.length; k++) if (q * L[k].q <= 150) rec(k + 1, [...S, L[k]], q * L[k].q, y * L[k].y); }; rec(0, [], 1, 1); return mejor; };
for (const [t, r, val] of [["en alza", cal, x => (x.u5 / 5 * .4 + x.fr * .3 + .3 / x.q) * x.q], ["mezcla", x => x.fr >= .2, x => x.pr * x.q], ["parejo", x => x.h >= 4, x => x.fr * x.q]]) { const T = [], C = []; for (const f in por) { const G = {}; por[f].filter(r).forEach(x => (G[x.g] = G[x.g] || []).push(x)); const c = Object.values(G).map(A => arma(A, val)).filter(Boolean).sort((a, b) => b.y - a.y); C.push(...c); if (c[0]) T.push(c[0]); }
  for (const [tt, Z] of [["la mejor del día", T], ["una por partido", C]]) { const ok = Z.filter(c => c.S.every(x => x.hit)), pat = Z.flatMap(c => c.S); console.log(`» COMBO ${t}, ${tt}: ${ok.length} de ${Z.length} · cuota media ${Z.length ? Math.round(Z.reduce((a, c) => a + c.q, 0) / Z.length) : 0} · por una sola: ${Z.filter(c => c.S.filter(x => !x.hit).length == 1).length} · vuelven $${Z.length ? Math.round(100 * ok.reduce((a, c) => a + c.q, 0) / Z.length) : 0} de cada $100`); linea("     sus patas", pat); } }
