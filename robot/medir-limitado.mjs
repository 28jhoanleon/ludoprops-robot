// 📏 A mano: la jugada "Boozer" — todos los "menos" de UN jugador al que le cortaron los minutos o ya no hace falta.
// En cada partido viejo se para en un momento (descanso, mitad del 3º, fin del 3º) y mira si desde ahí el jugador no rompió ninguna. Solo datos públicos de ESPN; imprime totales.
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = +(process.env.DIAS || 60);
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { } return {}; };
const reloj = p => { const c = String((p.clock || {}).displayValue || "0"), m = c.includes(":") ? +c.split(":")[0] + c.split(":")[1] / 60 : +c / 60, n = (p.period || {}).number || 1; return n <= 4 ? n * 12 - m : 48 + (n - 4) * 5 - m; };
const K = ["pts", "reb", "ast", "f2", "f3", "stl", "blk", "tov"], cero = () => Object.fromEntries(K.map(k => [k, 0]));
const X = [], H = {}; let nP = 0, malB = 0, tot = 0;
function partido(S, f) {
  const PL = S.plays || []; if (PL.length < 100) return; const C = S.header.competitions[0].competitors, T = {}, cor = {}; nP++;
  for (const t of S.boxscore.players) { const s = t.statistics[0], L = s.labels; for (const a of s.athletes) { if (!(a.stats || []).length) continue; const g = k => parseInt(a.stats[L.indexOf(k)], 10) || 0; T[a.athlete.id] = { id: a.athlete.id, n: a.athlete.displayName, tm: t.team.id, st: a.starter, min: g("MIN"), box: { pts: g("PTS"), reb: g("REB"), ast: g("AST"), f3: g("3PT"), f2: g("FG") - g("3PT"), stl: g("STL"), blk: g("BLK"), tov: g("TO") }, ev: [], in: a.starter ? 0 : null, seg: [], pf: [] }; } }
  let per = 1; const sube = (id, k, v, t) => { if (T[id]) T[id].ev.push([t, k, v]); };
  for (const p of PL) {
    const t = reloj(p), P = (p.participants || []).map(x => x.athlete.id), x = p.text || "", ty = (p.type || {}).text || ""; if (p.awayScore != null) (cor.d = cor.d || []).push([t, p.homeScore - p.awayScore]);
    if (/enters the game for/i.test(x)) { const a = T[P[0]], b = T[P[1]]; if (a) { a.in = t; } if (b) { b.seg.push([b.in == null ? Math.floor((t - .001) / 12) * 12 : b.in, t]); b.in = null; } continue; }
    for (const id of P) { const a = T[id]; if (a && a.in == null && !/technical|foul on|ejected/i.test(x)) a.in = Math.floor((t - .001) / 12) * 12; }
    if (/rebound/i.test(ty) && P[0]) sube(P[0], "reb", 1, t);
    else if (/foul/i.test(ty) && !/turnover/i.test(ty)) { if (T[P[0]]) T[P[0]].pf.push(t); }
    if (p.scoringPlay) { sube(P[0], "pts", p.scoreValue, t); if (!/free throw/i.test(x + ty)) { sube(P[0], p.scoreValue === 3 ? "f3" : "f2", 1, t); if (/assists\)/i.test(x) && P[1]) sube(P[1], "ast", 1, t); } }
    if (/blocks/i.test(x) && P.length > 1) { const w = P.find(id => T[id] && x.startsWith(T[id].n)); sube(w || P[1], "blk", 1, t); }
    if (/turnover|traveling|offensive foul|bad pass|lost ball|out of bounds|3-second|double dribble/i.test(ty) && P[0] && !/rebound/i.test(ty)) { if (/turnover/i.test(ty + x) || /bad pass|lost ball|travel/i.test(x)) { sube(P[0], "tov", 1, t); if (/steals\)/i.test(x) && P[1]) sube(P[1], "stl", 1, t); } }
  }
  const fin = reloj(PL[PL.length - 1]); const casa = C.find(c => c.homeAway === "home").team.id;
  for (const a of Object.values(T)) { if (a.in != null) a.seg.push([a.in, fin]); const s = cero(); a.ev.forEach(e => s[e[1]] += e[2]); K.forEach(k => { tot++; if (s[k] !== a.box[k]) malB++; }); (H[a.id] = H[a.id] || []).push({ f, m: a.min }); }
  const dif = t => { let v = 0; for (const [u, d] of cor.d) { if (u > t) break; v = d; } return v; };
  for (const t0 of [24, 30, 36, 39]) for (const a of Object.values(T)) {
    const jug = a.seg.reduce((s, [x, y]) => s + Math.max(0, Math.min(y, t0) - x), 0); if (jug < 6) continue;
    const d = dif(t0) * (a.tm === casa ? 1 : -1), desp = cero(); a.ev.filter(e => e[0] > t0 + 1e-6).forEach(e => desp[e[1]] += e[2]);
    const ult = a.seg.filter(s => s[0] < t0).pop(), fuera = ult[1] <= t0 ? t0 - ult[1] : 0;
    X.push({ id: a.id, f, t0, d, st: a.st, jug, desp, fuera: fuera > 0, af: fuera, pf: a.pf.filter(u => u <= t0).length, resto: a.seg.reduce((s, [x, y]) => s + Math.max(0, y - Math.max(x, t0)), 0) });
  }
}
for (let d = DIAS; d >= 1; d--) { const f = new Date(Date.now() - 9 * 36e5 - d * 864e5).toISOString().slice(0, 10), E = ((await j(B + "scoreboard?dates=" + f.replace(/-/g, ""))).events || []).filter(e => e.status.type.state === "post"); for (let i = 0; i < E.length; i += 5) for (const S of await Promise.all(E.slice(i, i + 5).map(e => j(B + "summary?event=" + e.id)))) try { partido(S, f); } catch (e) { console.log("salteado", e.message); } }
// Minutos normales: los partidos ANTERIORES de ese jugador (hasta 10). prop = lo que jugó respecto de lo que le tocaría a esa altura
for (const x of X) { const L = H[x.id].filter(h => h.f < x.f && h.m > 0).slice(-10); x.m = L.length >= 5 ? L.reduce((s, h) => s + h.m, 0) / L.length : null; x.prop = x.m ? x.jug / (x.m * x.t0 / 48) : null; }
const D = X.filter(x => x.m >= 20);
// clavado: ninguna más de nada (sin puntos) · holgado: como el ticket, 3 rebotes, 1 asistencia y 1 pérdida de aire
const clav = o => !o.reb && !o.ast && !o.f2 && !o.f3 && !o.stl && !o.blk && !o.tov, holg = o => o.reb <= 3 && o.ast <= 1 && !o.f2 && !o.f3 && !o.stl && !o.blk && o.tov <= 1;
const pc = (L, F) => { const k = L.filter(x => F(x.desp)).length; return `${k}/${L.length} ${(k / (L.length || 1) * 100).toFixed(1)}%`; };
const NT = { 24: "Descanso", 30: "Mitad del 3º", 36: "Fin del 3º", 39: "9 min del 4º" };
console.log(`» ${nP} partidos · jugada a jugada distinta de la planilla en ${(malB / tot * 100).toFixed(1)}% de los datos · ${D.length} casos`);
for (const t0 of [24, 30, 36, 39]) { const Z = D.filter(x => x.t0 === t0), r = (n, F) => { const L = Z.filter(F); console.log(`»   ${n}: como tu ticket ${pc(L, holg)} · clavado ${pc(L, clav)} · juega ${(L.reduce((s, x) => s + x.resto, 0) / (L.length || 1)).toFixed(1)} min más`); }; console.log("» " + NT[t0]);
  r("todos", x => 1); r("gana por 15-19", x => x.d >= 15 && x.d < 20); r("gana por 20+", x => x.d >= 20); r("pierde por 15-19", x => x.d <= -15 && x.d > -20); r("pierde por 20+", x => x.d <= -20);
  r("jugó poco (menos del 70% de lo suyo)", x => x.prop < .7); r("jugó poco y partido parejo (<10)", x => x.prop < .7 && Math.abs(x.d) < 10); r("jugó poco y ganan por 15+", x => x.prop < .7 && x.d >= 15); r("jugó poco y pierden por 15+", x => x.prop < .7 && x.d <= -15); r("jugó poco y 20+ de diferencia", x => x.prop < .7 && Math.abs(x.d) >= 20);
  r("jugó normal y 20+ de diferencia", x => x.prop >= .7 && Math.abs(x.d) >= 20); r("sentado y 15+", x => x.fuera && Math.abs(x.d) >= 15); r("sentado y 20+", x => x.fuera && Math.abs(x.d) >= 20); r("en cancha y 20+", x => !x.fuera && Math.abs(x.d) >= 20); r("titular 30+ min, 20+", x => x.m >= 30 && Math.abs(x.d) >= 20); r("de 20 a 28 min, 20+", x => x.m < 28 && Math.abs(x.d) >= 20); r("4+ faltas", x => x.pf >= 4); }
