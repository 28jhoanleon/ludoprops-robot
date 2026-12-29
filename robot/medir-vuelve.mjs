// 📏 A mano: en los últimos DIAS días, ¿cuántas veces no volvió más…
//   1) el titular que no arrancó el 3º cuarto   2) los titulares de la 🧹 combinada de paliza, desde que habría avisado
// Solo datos públicos de ESPN. Imprime totales, no guarda nada.
import "../docs/comun.js";
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = +(process.env.DIAS || 40);
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("j:", e && e.message) } return {}; };
const S3 = [], PZ = [], G = {}; let n = 0, sin = 0;
const num = x => parseFloat(x) || 0, minPl = p => (((p.period || {}).number || 1) - 1) * 12 + 12 - (c => c.includes(":") ? +c.split(":")[0] + c.split(":")[1] / 60 : +c)(String((p.clock || {}).displayValue || "0"));
for (let d = DIAS; d >= 1; d--) {
  const f = new Date(Date.now() - 9 * 3600e3 - d * 864e5).toISOString().slice(0, 10), sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, ""));
  const E = (sb.events || []).filter(e => e.status.type.state === "post");
  for (let i = 0; i < E.length; i += 4) for (const S of await Promise.all(E.slice(i, i + 4).map(e => j(B + "summary?event=" + e.id)))) {
    const PL = S.plays || []; if (PL.length < 100) { sin++; continue; } n++;
    const dif = t => { let x = 0; for (const p of PL) { if (minPl(p) > t) break; if (p.awayScore != null) x = Math.abs(p.awayScore - p.homeScore); } return x; };
    const V = LP.vistos(S), pf = {}, ent = {};
    PL.forEach(p => { const q = (p.participants || []).map(x => (x.athlete || {}).id), t = minPl(p); if (/enters the game for/i.test(p.text || "") && q[0]) (ent[q[0]] = ent[q[0]] || []).push(t); if (t <= 24 && /foul/i.test((p.type || {}).text || "") && q[0]) pf[q[0]] = (pf[q[0]] || 0) + 1; });
    for (const a of V.J.filter(a => a.st)) {
      const seg = a.E.filter(e => e.t >= 24.001), pri = seg[0], antes = a.E.filter(e => e.t < 24.001); if (!antes.length) continue;
      const entra = (ent[a.id] || []).filter(t => t >= 24.001)[0], arranco = pri && !(entra != null && entra <= pri.t + .001); if (arranco) continue;
      S3.push({ v: entra == null ? null : entra - 24, d: dif(24), pf: pf[a.id] || 0, sale: antes[antes.length - 1].t });
    }
    // Paliza: primer minuto en que habría avisado. "active" al final del partido no dice nada de ese momento, así que solo cuentan los cambios
    ((S.boxscore || {}).players || []).forEach(t => (t.statistics || []).forEach(x => (x.athletes || []).forEach(a => { a.active = true; })));
    for (let t = 36; t < 47.5; t += .5) { const T = LP.titulares(S, t), x = LP.paliza(t, dif(t), T.J, {}); if (!x) continue;
      const vu = x.J.map(o => { const a = V.J.find(a => a.n === o.n); return a.E.some(e => e.t > t && !e.out); }); PZ.push({ t, d: x.d, n: vu.length, v: vu.filter(Boolean).length }); break; }
    // Grilla: en cada minuto, por diferencia y por cuánto hace que están sentados. eq = perdedor o ganador
    for (const t of [36, 37, 38, 39, 40, 41, 42, 43, 44]) { const D = dif(t), T = LP.titulares(S, t); if (D < 15) continue;
      for (const eq of new Set(T.J.map(o => o.eq))) for (const af of [2, 4, 6, 8, 10]) for (const min of [2, 3]) { const F = T.J.filter(o => o.eq === eq && o.fuera && o.af >= af); if (F.length < min) continue;
        const vu = F.filter(o => V.J.find(a => a.n === o.n).E.some(e => e.t > t && !e.out)).length;
        for (const m of [15, 20, 25, 30]) if (D >= m) { const k = [t, m, af, min].join(), g = G[k] = G[k] || [0, 0, 0, 0]; g[1]++; if (!vu) g[0]++; g[2] += F.length - vu; g[3] += F.length; } } }
  }
}
const pc = (a, b) => b ? `${a}/${b} (${Math.round(a / b * 100)}%)` : "0";
const no = L => pc(L.filter(x => x.v == null).length, L.length);
console.log(`» ${n} partidos (${sin} sin jugada a jugada)`);
for (const m of [.5, 1, 2, 3, 4, 6]) { const L = S3.filter(x => x.v == null || x.v > m); console.log(`» No arrancó el 3º y al min ${m} sigue afuera: no volvió ${no(L)}`); }
const L2 = S3.filter(x => x.v == null || x.v > 1);
console.log(`»   con 3+ faltas al descanso: ${no(L2.filter(x => x.pf >= 3))} · con menos: ${no(L2.filter(x => x.pf < 3))}`);
console.log(`»   partido con 20+ al descanso: ${no(L2.filter(x => x.d >= 20))} · menos de 20: ${no(L2.filter(x => x.d < 20))}`);
console.log(`»   había salido con más de 4 min del 2º por jugar: ${no(L2.filter(x => x.sale < 20))} · después: ${no(L2.filter(x => x.sale >= 20))}`);
const P = (t, L) => console.log(`» Paliza ${t}: no volvió NINGUNO ${pc(L.filter(x => !x.v).length, L.length)} · jugador por jugador ${pc(L.reduce((a, x) => a + x.n - x.v, 0), L.reduce((a, x) => a + x.n, 0))}`);
P("(todas)", PZ); P("min 38-41 con 30+", PZ.filter(x => x.t < 41)); P("min 41 en adelante", PZ.filter(x => x.t >= 41)); console.log("» Partidos con aviso: " + PZ.length + " de " + n + " · minuto medio " + (PZ.reduce((a, x) => a + x.t, 0) / PZ.length).toFixed(1)); const cua = PZ.filter((x, i) => i < PZ.length / 2), cub = PZ.filter((x, i) => i >= PZ.length / 2); P("primera mitad de los días", cua); P("segunda mitad", cub);
if (process.env.GRILLA) console.log("» GRILLA minuto | diferencia | sentados hace | cuántos → no volvió ninguno · jugador por jugador");
if (process.env.GRILLA) for (const min of [2, 3]) for (const m of [15, 20, 25, 30]) for (const af of [2, 4, 6, 8, 10]) { const L = [36, 37, 38, 39, 40, 41, 42, 43, 44].map(t => { const g = G[[t, m, af, min].join()]; return g ? `${t}: ${Math.round(g[0] / g[1] * 100)}/${Math.round(g[2] / g[3] * 100)} (${g[1]})` : `${t}: -`; }); console.log(`» ${min}+ dif ${m}+ hace ${af}+ → ${L.join(" · ")}`); }
