// Solo lectura: backtest "desde siempre" con el archivo de jugadores (últimos ~40 partidos de cada uno).
// Para cada partido pasado de cada jugador titular miro SOLO lo que sabía antes (sus partidos anteriores) y veo si
// la pata salió. Patas de línea baja (1+/2+) en faltas, recibidas, barridas, al arco y remates; bloques de 3 del
// mismo equipo en el mismo partido; combinadas de 4 bloques. También arqueros y los remates altos del Techo.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const HEX = "0123456789abcdef";
const MS = { faltas: [0.5, 1.5], recibidas: [0.5, 1.5], entradas: [0.5, 1.5], al_arco: [0.5, 1.5], remates: [0.5, 1.5, 2.5, 3.5], atajadas: [2.5, 3.5, 4.5, 5.5] };
const legs = [], porM = {}, porEq = {};
let jug = 0;
for (const k of HEX) {
  const P = (await leer(id, `jug-${k}.json`)) || {};
  for (const [pid, x] of Object.entries(P)) {
    const D = { partidos: [{ id: "h", hora: new Date(x.ts).toISOString(), eq: [{ n: x.eq, id: x.eqId }, { n: "-" }], j: [{ id: pid, n: x.n, pos: x.pos, eq: "0", min: x.min, ti: x.ti, s: x.s, v: x.v }] }] };
    try { FB.prep(D); } catch { continue; }
    const j = D.partidos[0].j[0]; jug++;
    const ti = j._ti || [], mn = j._min || [];
    for (const [s, Ls] of Object.entries(MS)) {
      const serie = j._s[s]; if (!serie) continue;
      if (s === "atajadas" ? x.pos !== "POR" : x.pos === "POR") continue;
      for (let g = 0; g < serie.length; g++) {
        if (serie[g] == null || ti[g] !== true) continue; // solo titulares (la app usa titulares)
        const prev = []; for (let h = g + 1; h < serie.length && prev.length < 40; h++) if (serie[h] != null) prev.push(serie[h]);
        if (prev.length < 10) continue;
        for (const L of Ls) {
          const w10 = prev.slice(0, 10).filter(v => v > L).length / 10, w40 = prev.filter(v => v > L).length / prev.length;
          const pr = 0.5 * w10 + 0.5 * w40, ok = serie[g] > L;
          const k2 = `${s} ${L + 0.5}+`, m = porM[k2] = porM[k2] || { n: 0, h: 0, pr: 0, seg: { n: 0, h: 0 } };
          m.n++; m.h += ok; m.pr += pr;
          const seguro = w10 >= 0.7 && w40 >= 0.65;
          if (seguro) { m.seg.n++; m.seg.h += ok; }
          if (seguro && L <= 1.5 && s !== "atajadas") { const key = x.eqId + "|" + g; (porEq[key] = porEq[key] || []).push({ pid, n: x.n, eq: x.eq, s, L, pr, ok }); }
        }
      }
    }
  }
}
console.log(`Jugadores leídos: ${jug}`);
console.log("\n=== Cada línea: cuánto salió (todas) y cuánto salió cuando el historial decía 'muy segura' (≥70% últ.10 y ≥65% últ.40) ===");
for (const [k, m] of Object.entries(porM).sort()) console.log(`${k.padEnd(14)} ${String(m.n).padStart(6)} patas · salió ${Math.round(100 * m.h / m.n)}% (el historial decía ${Math.round(100 * m.pr / m.n)}%) · seguras: ${m.seg.n} → ${m.seg.n ? Math.round(100 * m.seg.h / m.seg.n) : "-"}%`);
// Bloques de 3: las 3 patas más seguras de jugadores distintos del mismo equipo en ese partido
const bl = [];
for (const [key, L] of Object.entries(porEq)) {
  L.sort((a, b) => b.pr - a.pr); const ps = [], vis = new Set();
  for (const x of L) { if (vis.has(x.pid)) continue; vis.add(x.pid); ps.push(x); if (ps.length === 3) break; }
  if (ps.length === 3) bl.push({ key, ps, ok: ps.every(x => x.ok), pr: ps.reduce((a, x) => a * x.pr, 1), mix: new Set(ps.map(x => x.s)).size });
}
const hb = bl.filter(b => b.ok).length;
console.log(`\n=== Bloques de 3 patas seguras del mismo equipo === ${bl.length} bloques · salieron ${hb} (${Math.round(100 * hb / bl.length)}%) · el historial decía ${Math.round(100 * bl.reduce((a, b) => a + b.pr, 0) / bl.length)}% (si fueran independientes)`);
for (const mx of [1, 2, 3]) { const b = bl.filter(x => x.mix === mx); if (b.length) console.log(`  con ${mx} mercado(s) distinto(s): ${b.length} · ${Math.round(100 * b.filter(x => x.ok).length / b.length)}%`); }
const tipos = {}; for (const b of bl) for (const x of b.ps) { const k = x.s + " " + (x.L + 0.5) + "+"; const t = tipos[k] = tipos[k] || { n: 0, h: 0 }; t.n++; t.h += x.ok; }
console.log("  patas que entran en los bloques:", Object.entries(tipos).sort((a, b) => b[1].n - a[1].n).map(([k, t]) => `${k} ${t.n} (${Math.round(100 * t.h / t.n)}%)`).join(" · "));
// Combinadas de 4 bloques (partidos distintos, al azar): cuántas enteras y cuántas 3 de 4 (zona de cash out)
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const N = 20000, c = [0, 0, 0, 0, 0];
for (let i = 0; i < N; i++) { const t = new Set(); while (t.size < 4) t.add(Math.floor(rnd() * bl.length)); c[[...t].filter(q => bl[q].ok).length]++; }
console.log(`\n=== Combinada de 4 bloques (4 partidos, 12 patas) · ${N} simuladas con bloques reales ===`);
console.log(`4/4 enteras: ${(100 * c[4] / N).toFixed(1)}% · 3/4 (cash out): ${(100 * c[3] / N).toFixed(1)}% · 2/4: ${(100 * c[2] / N).toFixed(1)}% · ≤1/4: ${(100 * (c[1] + c[0]) / N).toFixed(1)}%`);
const c3 = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const t = new Set(); while (t.size < 3) t.add(Math.floor(rnd() * bl.length)); c3[[...t].filter(q => bl[q].ok).length]++; }
console.log(`Combinada de 3 bloques: 3/3 ${(100 * c3[3] / N).toFixed(1)}% · 2/3 ${(100 * c3[2] / N).toFixed(1)}%`);
