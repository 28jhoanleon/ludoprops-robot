// 📏 En el entretiempo, los "menos" de puntos, rebotes y asistencias de las 3 figuras de cada equipo, con las líneas reales de Betano (medio.json, de LudoProps)
// contra el final de ESPN. Lo pidió Jhoan el 25/12. Se junta solo en medio-menos.json; medio.json se borra a los 10 días y esto queda. Solo cuotas y estadísticas.
import { gistId, leer, escribir, LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("inicio:", e && e.message) } return {}; };
const id = await gistId(), M = (await leer(id, "medio.json").catch(() => null)) || {}, A = (await leer(id, "medio-menos.json").catch(() => null)) || { g: {} }; let nue = 0, sinL = 0;
for (const [f, P] of Object.entries(M)) {
  const falta = Object.entries(P).filter(([k]) => !A.g[f + "|" + k]); if (!falta.length) continue;
  const sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, ""));
  for (const [k, x] of falta) {
    const tri = c => LP.triEspn(c.team.abbreviation), e = (sb.events || []).find(e => { const T = e.competitions[0].competitors.map(tri); return T.includes(x.a) && T.includes(x.b); }); if (!e || e.status.type.state !== "post") continue;
    const S = await j(B + "summary?event=" + e.id), PL = S.plays || []; if (PL.length < 100) continue; const pl = LP.jugadasDe(S), ult = pl.filter(p => p.per <= 2).pop(), u = PL.filter(p => (p.period || {}).number <= 2 && p.awayScore != null).pop(); if (!ult || !u) continue;
    const C = e.competitions[0].competitors, eq = h => tri(C.find(c => c.homeAway === h)), R = LP.medio(x.f), dh = u.homeScore - u.awayScore, o = { f, d: Math.abs(dh), pierde: dh > 0 ? eq("away") : eq("home"), L: {} };
    for (const a of LP.vistos(S).J.filter(a => a.st)) { const h = LP.totalesDe(pl, a.n, ult.id), t = LP.totalesDe(pl, a.n, 1e12), p = [];
      for (const pk of ["pts", "reb", "ast"]) { const X = R.filter(r => r.pk === pk && LP.sameName(r.n, a.n) && r.l > h[pk]).sort((a, b) => a.l - b.l), r = X[Math.floor((X.length - 1) / 2)]; if (r) p.push([pk, r.l, h[pk], t[pk], r.u && r.q ? r.q : 0]); }
      if (p.length) (o.L[a.eq] = o.L[a.eq] || []).push({ n: a.n, p }); }
    if (Object.keys(o.L).length) { A.g[f + "|" + k] = o; nue++; } else sinL++;
  }
}
if (nue) await escribir(id, { "medio-menos.json": A });
const G = Object.values(A.g), mide = (t, F, gana) => { let n = 0, ok = 0, leg = 0, si = 0, np = 0, n3 = 0, p3 = 0, l3 = 0; const cu = [];
  for (const g of G.filter(F)) { const eq = gana ? Object.keys(g.L).find(e => e !== g.pierde) : g.pierde, X = (g.L[eq] || []).slice().sort((a, b) => ((b.p.find(p => p[0] === "pts") || [0, 0])[1]) - ((a.p.find(p => p[0] === "pts") || [0, 0])[1])).slice(0, 3), p = X.flatMap(x => x.p); if (X.length < 3 || p.length < 6) continue;
    const P = X.map(x => x.p.find(y => y[0] === "pts")).filter(Boolean); if (P.length === 3) { n3++; const w = P.filter(y => y[3] < y[1]).length; l3 += w; if (w === 3) p3++; }
    n++; np += p.length; const v = p.filter(x => x[3] < x[1]).length; leg += p.length; si += v; if (v === p.length) ok++; p.forEach(x => x[4] && cu.push(x[4])); }
  console.log(`» ${t}: ${n} partidos · todas cumplidas ${ok} · cada pata ${leg ? Math.round(si / leg * 100) : 0}% · ${n ? (np / n).toFixed(1) : 0} patas · solo puntos: los 3 en ${p3}/${n3}, cada uno ${n3 ? Math.round(l3 / n3 / 3 * 100) : 0}% · cuota media ${cu.length ? (cu.reduce((a, b) => a + b, 0) / cu.length).toFixed(2) : "-"}`); };
console.log(`» Menos del entretiempo: ${G.length} partidos juntados (${nue} nuevos, ${sinL} sin líneas), desde ${G.map(g => g.f).sort()[0] || "-"}`);
for (const [a, b] of [[0, 9], [10, 14], [15, 99]]) { mide(`Diferencia ${a}-${b}, el que pierde`, g => g.d >= a && g.d <= b); mide(`Diferencia ${a}-${b}, el que gana`, g => g.d >= a && g.d <= b, 1); }
