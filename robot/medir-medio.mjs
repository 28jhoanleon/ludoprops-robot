// 📏 A mano: jugar en el entretiempo los "menos" de las 3 figuras del que va perdiendo. ¿Cuántas veces se cumplen todos?
// No hay líneas viejas del entretiempo: se estiman como lo que lleva + media de medio partido (sin contar ese partido). Solo datos públicos de ESPN.
import "../docs/comun.js";
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = +(process.env.DIAS || 40), M = ["pts", "reb", "ast"];
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("j:", e && e.message) } return {}; };
const GG = [], H = {};
for (let d = DIAS; d >= 1; d--) {
  const f = new Date(Date.now() - 9 * 3600e3 - d * 864e5).toISOString().slice(0, 10), sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, "")), E = (sb.events || []).filter(e => e.status.type.state === "post");
  for (let i = 0; i < E.length; i += 4) for (const S of await Promise.all(E.slice(i, i + 4).map(e => j(B + "summary?event=" + e.id)))) {
    const PL = S.plays || []; if (PL.length < 100) continue; const pl = LP.jugadasDe(S), V = LP.vistos(S), m = pl.filter(x => x.per <= 2).pop(); if (!m) continue;
    const u = PL.filter(p => (p.period || {}).number <= 2 && p.awayScore != null).pop(), C = S.header.competitions[0].competitors, q = h => LP.triEspn(C.find(c => c.homeAway === h).team.abbreviation), dh = u.homeScore - u.awayScore;
    const J = V.J.filter(a => a.st).map(a => ({ id: a.id, eq: a.eq, h: LP.totalesDe(pl, a.n, m.id), f: LP.totalesDe(pl, a.n, 1e12) })); J.forEach(a => (H[a.id] = H[a.id] || []).push(a.f));
    GG.push({ d: Math.abs(dh), pierde: dh > 0 ? q("away") : q("home"), gana: dh > 0 ? q("home") : q("away"), J });
  }
}
const med = (a, k) => { const L = H[a.id].filter(x => x !== a.f); return L.length < 5 ? null : L.reduce((s, x) => s + x[k], 0) / L.length; };
const mide = (t, F, lado) => { let n = 0, todo = 0, seis = 0, leg = 0, L = 0, ptsv = 0; for (const g of GG.filter(F)) { const X = g.J.filter(a => a.eq === g[lado] && med(a, "pts") != null).sort((a, b) => med(b, "pts") - med(a, "pts")).slice(0, 3); if (X.length < 3) continue; n++;
  const ok = k => X.map(a => a.f[k] < Math.floor(a.h[k] + med(a, k) / 2) + .5), P = ok("pts"), R = ok("reb"), A = ok("ast"), T = [...P, ...R, ...A]; leg += T.filter(Boolean).length; L += 9; if (T.every(Boolean)) todo++; if ([...P, ...A].every(Boolean)) seis++; if (P.every(Boolean)) ptsv++; }
  console.log(`» ${t}: ${n} partidos · cada pata ${Math.round(leg / L * 100)}% · los 3 en puntos ${ptsv} · puntos y asistencias ${seis} · las 9 juntas ${todo} (${(todo / n * 100).toFixed(1)}%)`); };
console.log(`» ${GG.length} partidos`);
for (const [a, b] of [[0, 9], [10, 14], [15, 19], [20, 99], [15, 99]]) { mide(`Pierde por ${a}-${b} al descanso, figuras del que PIERDE`, g => g.d >= a && g.d <= b, "pierde"); mide(`Pierde por ${a}-${b} al descanso, figuras del que GANA`, g => g.d >= a && g.d <= b, "gana"); }
