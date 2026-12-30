// Medición a pedido (30/12): los dos arqueros del mismo partido a N+ atajadas, saliendo temprano con el cash out.
// Solo mira ESPN (público) e imprime totales: no toca datos ni usa claves.
const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/", dorm = ms => new Promise(r => setTimeout(r, ms));
const js = async u => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u); if (r.ok) return await r.json(); if (r.status < 500 && r.status !== 429) return {}; } catch (e) { console.log("red:", e.message); } await dorm(1500 * (k + 1)); } return {}; };
const par = async (l, f, n) => { const o = []; let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < l.length) { const k = i++; o[k] = await f(l[k]).catch(() => null); } })); return o; };
const LIG = ["eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "ned.1", "por.1", "eng.2", "uefa.champions", "uefa.europa"];
const MES = []; for (let d = new Date("2025-08-01T00:00:00Z"); d < Date.now(); d.setUTCMonth(d.getUTCMonth() + 1)) { const a = d.toISOString().slice(0, 10).replace(/-/g, ""), f = new Date(d); f.setUTCMonth(f.getUTCMonth() + 1); f.setUTCDate(0); MES.push(a + "-" + f.toISOString().slice(0, 10).replace(/-/g, "")); }
const EV = new Map(); await par(LIG.flatMap(s => MES.map(m => [s, m])), async ([s, m]) => { const x = await js(`${E}${s}/scoreboard?dates=${m}&limit=900`); for (const e of x.events || []) if (e.status.type.completed) EV.set(e.id, [s, e.id, e.date]); }, 8);
console.log("partidos terminados:", EV.size);
const min = t => { const m = String(t || "").match(/(\d+)'?(?:\s*\+\s*(\d+))?/); return m ? Math.min(+m[1], +m[1] > 45 ? 95 : 45) + (m[2] ? Math.min(+m[2], 9) / 10 : 0) : null; };
const ATAJA = /^Attempt saved\./;
const MT = (await par([...EV.values()].sort((a, b) => a[2] < b[2] ? -1 : 1), async ([s, i, h]) => {
  const x = await js(`${E}${s}/summary?event=${i}`); if (!x.header || !(x.commentary || []).length) return null;
  const c = x.header.competitions[0], L = c.competitors.find(q => q.homeAway === "home"), V = c.competitors.find(q => q.homeAway === "away"), eq = {}, of = [null, null];
  for (const r of x.rosters || []) { const l = r.team.id === L.team.id ? 0 : 1; for (const a of r.roster || []) { if (!a.athlete) continue; eq[a.athlete.id] = l; if (a.starter && /^(G|GK|Goalkeeper)$/i.test((a.position && (a.position.abbreviation || a.position.name)) || "")) of[l] = +(((a.stats || []).find(z => z.name === "saves") || {}).value ?? NaN); } }
  const S = [[], []], v = new Set(); for (const q of x.commentary) { const t = q.text || ""; if (!ATAJA.test(t) || !q.play || v.has(q.play.id)) continue; v.add(q.play.id); const p = (q.play.participants || [])[0], l = p && p.athlete && eq[p.athlete.id], m = min(q.time && q.time.displayValue); if (l == null || m == null) continue; S[1 - l].push(m); }
  return { s, h, e: [L.team.id, V.team.id], S: S.map(a => a.sort((x, y) => x - y)), of }; }, 10)).filter(Boolean);
const dif = MT.flatMap(m => [0, 1].filter(l => m.of[l] === m.of[l]).map(l => m.S[l].length - m.of[l])); // relato contra planilla
console.log("con relato:", MT.length, "· igual a la planilla:", (dif.filter(d => !d).length / dif.length * 100).toFixed(0) + "%", "· diferencia media", (dif.reduce((a, b) => a + b, 0) / dif.length).toFixed(2));
// Esperadas antes del partido: lo que ataja el equipo y lo que le atajan al rival (últimos 12, acercado a la media)
const A = {}, B = {}, ME = 2.9, pr = a => ((a || []).slice(-12).reduce((x, y) => x + y, 0) + ME * 5) / (Math.min((a || []).length, 12) + 5);
for (const m of MT) { m.L = [0, 1].map(l => pr(A[m.e[l]]) * pr(B[m.e[1 - l]]) / ME); m.ok = [0, 1].every(l => (A[m.e[l]] || []).length >= 5); for (const l of [0, 1]) { (A[m.e[l]] ||= []).push(m.S[l].length); (B[m.e[1 - l]] ||= []).push(m.S[l].length); } }
const Q = MT.filter(m => m.ok), pois = (n, l) => { if (n <= 0) return 1; let t = Math.exp(-l), a = t; for (let k = 1; k < n; k++) { t *= l / k; a += t; } return 1 - a; };
const K = 4, vivo = (m, l, N, t) => { const s = m.S[l].filter(x => x <= t).length, f = t / 95, la = m.L[l] * (K + s) / (K + m.L[l] * f); return pois(N - s, la * (1 - f)); };
const pc = (a, b) => (a / b * 100).toFixed(1) + "%"; console.log("medidos:", Q.length, "· media por arquero", (Q.reduce((a, m) => a + m.S[0].length + m.S[1].length, 0) / Q.length / 2).toFixed(2));
console.log("\n¿Arrancan rápido los dos? (2+ cada uno)");
for (const t of [11, 15, 20, 30, 45.9]) { const g = Q.filter(m => m.S.every(a => a.filter(x => x <= t).length >= 2)); console.log(`  al ${Math.floor(t)}': ${g.length} de ${Q.length} (${pc(g.length, Q.length)}) · después llegaron los dos a 4+: ${g.filter(m => m.S.every(a => a.length >= 4)).length} · 5+: ${g.filter(m => m.S.every(a => a.length >= 5)).length} · 6+: ${g.filter(m => m.S.every(a => a.length >= 6)).length}`); }
// Cuota y cash: calibrados con el ticket de Newcastle-Forest (@151 a 6+/6+; con 2 y 2 al 11' ofrecían 6,7% del premio)
const MC = 0.87, MO = 0.9; { const m = { L: [3.1, 2.9], S: [[5, 9], [4, 10]] }; console.log("\ncontrol: cuota", (MC / (pois(6, 3.1) * pois(6, 2.9))).toFixed(0), "· oferta/premio al 11'", (MO * vivo(m, 0, 6, 11) * vivo(m, 1, 6, 11) * 100).toFixed(1) + "%"); }
const grupos = [["todos", Q], ["los 20% con más atajadas esperadas", [...Q].sort((a, b) => Math.min(...b.L) - Math.min(...a.L)).slice(0, Math.round(Q.length / 5))]];
for (const [nom, G] of grupos) { console.log(`\n=== ${nom} (${G.length}) · vuelve por cada $1.000`);
  for (const N of [3, 4, 5, 6]) { const o = {}; let gan = 0, cu = 0, ex = 0;
    const suma = (k, v, h) => { const x = o[k] ||= [0, 0]; x[0] += v; x[1] += h; };
    for (const m of G) { const p0 = pois(N, m.L[0]) * pois(N, m.L[1]), c = Math.min(MC / p0, 501), sale = m.S.every(a => a.length >= N); gan += sale; cu += c; ex += p0; suma("sin cerrar", sale ? c : 0, sale);
      const of = []; for (let t = 1; t <= 90; t++) of.push([t, MO * vivo(m, 0, N, t) * vivo(m, 1, N, t) * c]);
      for (const x of [2, 3, 5, 10]) { const z = of.find(y => y[0] >= 3 && y[1] >= x); suma(`cierro al llegar a x${x}`, z ? z[1] : sale ? c : 0, !!z); }
      for (const x of [3, 5]) { const z = of.find(y => y[0] >= 3 && y[0] <= 30 && y[1] >= x); suma(`x${x} solo hasta el 30', si no cierro ahí`, z ? z[1] : of[29][1], !!z); } }
    const ord = G.map(m => m.S.every(a => a.length >= N) ? 1 : 0).length; console.log(` ${N}+ y ${N}+ · cuota media @${(cu / G.length).toFixed(0)} · salió ${gan} de ${ord} (esperado ${ex.toFixed(1)})`);
    for (const k in o) console.log(`    ${k}: $${Math.round(o[k][0] / G.length * 1000)} · pasó ${pc(o[k][1], G.length)}`); } }
// ¿El que arranca rápido sigue atajando más de lo que el modelo espera?
console.log("\nArranque rápido (2+ y 2+ al 15'): atajadas después, esperadas y reales"); { let e = 0, r = 0, n = 0; for (const m of Q) if (m.S.every(a => a.filter(x => x <= 15).length >= 2)) { n++; for (const l of [0, 1]) { e += m.L[l] * (80 / 95); r += m.S[l].filter(x => x > 15).length; } } console.log(`  ${n} partidos · esperadas ${(e / n / 2).toFixed(2)} por arquero · reales ${(r / n / 2).toFixed(2)}`); }
