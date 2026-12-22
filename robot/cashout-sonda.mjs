// Solo lectura: ¿podríamos armar los tickets "de cash out" que le funcionan a Jhoan?
// Patas de línea baja (1+/2+) muy seguras en faltas cometidas, faltas recibidas, barridas, al arco y remates,
// bloques de 2 por partido y combinadas de 3 partidos del mismo horario. Se mide con los resultados reales.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const F = (await leer(id, "fotos.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const MS = ["faltas", "recibidas", "entradas", "al_arco", "remates"];
const val = e => { const r = RES[e.p.id]; if (!r || r.e !== "terminado") return null; const j = r.j && r.j[e.j.id]; if (!j || j.t === 0) return "nj"; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
const porM = {}, bloques = [], combos = [];
for (const f of Object.keys(F).filter(f => f < hoy).sort()) {
  const D = await leer(id, "foto-" + f + ".json"); if (!D) continue; FB.aplicarXI(D, XI);
  const A = FB.analizar(D, {}, null); if (!A) continue;
  const slot = {};
  for (const p of D.partidos) {
    const ev = A.todos.filter(e => e.p.id === p.id && MS.includes(e.s) && e.L <= (e.s === "remates" ? 1.5 : 1.5) && e.j.tit !== 0 && !e.j.baja
      && e.W[10].pct != null && e.W[40].pct != null && e.W[10].n >= 6 && e.W[10].pct >= 0.7 && e.W[40].pct >= 0.65);
    const leg = []; for (const e of ev) { const v = val(e); if (v == null || v === "nj") continue; const ok = v > e.L, pr = 0.5 * e.W[10].pct + 0.5 * e.W[40].pct, c = e.betano || e.b365 || null;
      const k = e.s + " " + (e.L + 0.5) + "+"; const m = porM[k] = porM[k] || { n: 0, h: 0, pr: 0, c: 0, nc: 0 }; m.n++; m.h += ok; m.pr += pr; if (c) { m.c += c; m.nc++; }
      leg.push({ e, ok, pr, c: c || Math.max(1.15, 0.93 / pr), v }); }
    // bloque: las patas más seguras de jugadores distintos (hasta 4) hasta llegar a @1.8 (como tus Crear Apuesta 1.8–5.6)
    leg.sort((a, b) => b.pr - a.pr); let best = null; { const ps = [], vis = new Set(); let cu = 1;
      for (const x of leg) { if (vis.has(x.e.j.id)) continue; vis.add(x.e.j.id); ps.push(x); cu *= x.c; if (ps.length === 3) break; }
      if (ps.length === 3) best = { p, ps, cu: cu * 0.9, pr: ps.reduce((a, x) => a * x.pr, 1) * 1.05 }; }
    if (best) { best.ok = best.ps.every(x => x.ok); best.f = f; bloques.push(best); const k = f + "|" + Math.round(Date.parse(p.hora) / 1800e3); (slot[k] = slot[k] || []).push(best); }
  }
  for (const L of Object.values(slot)) if (L.length >= 4) { L.sort((a, b) => b.pr - a.pr); const t = L.slice(0, 4); combos.push({ f, t, cu: t.reduce((a, x) => a * x.cu, 1), ok: t.filter(x => x.ok).length }); }
}
console.log("=== Patas de línea baja muy seguras (hit real vs lo que decía el historial) ===");
for (const [k, m] of Object.entries(porM).sort((a, b) => b[1].n - a[1].n)) console.log(`${k.padEnd(16)} ${m.n} patas · salió ${Math.round(100 * m.h / m.n)}% · historial decía ${Math.round(100 * m.pr / m.n)}% · cuota media ${m.nc ? (m.c / m.nc).toFixed(2) + " (" + m.nc + " con cuota)" : "sin cuotas"}`);
console.log(`\n=== Bloques por partido (las 3 patas más seguras) === ${bloques.filter(b => b.ok).length}/${bloques.length} salieron`);
console.log(`\n=== Combinadas de 4 bloques del mismo horario === ${combos.length}`);
const cnt = [0, 0, 0, 0, 0]; combos.forEach(c => cnt[c.ok]++);
console.log(`4/4 bloques: ${cnt[4]} · 3/4 (zona de cash out): ${cnt[3]} · 2/4: ${cnt[2]} · 1/4: ${cnt[1]} · 0/4: ${cnt[0]} · cuota media ~@${(combos.reduce((a, c) => a + c.cu, 0) / (combos.length || 1)).toFixed(0)}`);
for (const c of combos.filter(c => c.ok >= 3).slice(0, 12)) console.log(` ${c.ok === 4 ? "✅" : "🟡"} ${c.f} ~@${c.cu.toFixed(0)} · ` + c.t.map(b => `[${b.p.eq.map(q => q.n).join("-")}: ${b.ps.map(x => `${x.e.j.n} (${b.p.eq[x.e.j.eq].n}) ${x.e.L + 0.5}+ ${FB.CORTO ? "" : ""}${x.e.s} [${x.v}]`).join(", ")} ${b.ok ? "✔" : "✘"}]`).join(" + "));

// ---- La sección 🧲 Cash out de la app, día por día, con el minuto en que se cumplió cada bloque (ritmo de ESPN) ----
const CU = { remates: ["R", "A", "G"], al_arco: ["A", "G"], faltas: ["F"], recibidas: ["W"] };
console.log("\n=== 🧲 Cash out (lógica de la app) con resultados y minuto de cada bloque ===");
const tot = { n: 0, ent: 0, n1: 0, b: 0, bok: 0, mins: [] };
for (const f of Object.keys(F).filter(f => f < hoy).sort()) {
  const D = await leer(id, "foto-" + f + ".json"); if (!D) continue; FB.aplicarXI(D, XI);
  const A = FB.analizar(D, {}, null); if (!A || !A.cashout) continue;
  const RIT = (await leer(id, "ritmo-" + f + ".json")) || { ev: {} };
  const tl = p => { const ns = p.eq.map(q => FB.normT(q.n)); let b = null, bp = 0; for (const x of Object.values(RIT.ev || {})) { if (x.sin || !x.f) continue; const pt = x.e.filter(n => ns.some(m => FB.normT(n).split(" ").some(w => w.length > 3 && m.includes(w)))).length; if (pt > bp) { bp = pt; b = x; } } return bp >= 2 ? b : null; };
  for (const t of A.cashout) {
    let okB = 0; const det = [];
    for (const b of t.bloques) {
      const ps = t.patas.filter(e => e.p.id === b.p.id), vs = ps.map(val); if (vs.some(v => v == null)) { det.push("sin resultado"); continue; }
      const ok = ps.every((e, i) => vs[i] === "nj" || vs[i] > e.L); tot.b++; if (ok) { okB++; tot.bok++; }
      // minuto en que se cumplió el bloque: el máximo de los minutos en que cada pata llegó a su línea
      const T = tl(b.p); let mx = 0, sabe = !!T;
      if (ok && T) for (const e of ps) { if (!CU[e.s]) { sabe = false; break; } const ev = T.t.filter(x => CU[e.s].includes(x[3]) && FB.mismoJugador(e.j.n, x[1])).map(x => x[0]).sort((a, b) => a - b); const m = ev[Math.ceil(e.L + 0.5) - 1]; if (m == null) { sabe = false; break; } mx = Math.max(mx, m); }
      if (ok && sabe) tot.mins.push(mx);
      det.push(`${b.p.eq.map(q => q.n).join("-")}: ${ps.map((e, i) => `${e.j.n} ${e.L + 0.5}+ ${FB.CORTO[e.s]} [${vs[i]}]`).join(", ")} ${ok ? "✔" + (sabe ? " al " + Math.round(mx) + "'" : "") : "✘"}`);
    }
    tot.n++; if (okB === t.bloques.length) tot.ent++; if (okB === t.bloques.length - 1) tot.n1++;
    console.log(`${f} · ${okB}/${t.bloques.length} bloques · cuota est. @${t.cuota.toFixed(1)}`); det.forEach(d => console.log("   " + d));
  }
}
const ms = tot.mins.sort((a, b) => a - b), med = ms.length ? ms[Math.floor(ms.length / 2)] : null;
console.log(`TOTAL: ${tot.n} tickets · enteros ${tot.ent} · a un bloque (cash out) ${tot.n1} · bloques ${tot.bok}/${tot.b} · bloques cumplidos con minuto conocido: ${ms.length}, mediana ${med != null ? Math.round(med) + "'" : "-"} · antes del 45': ${ms.filter(m => m <= 45.9).length} · antes del 60': ${ms.filter(m => m <= 60).length}`);
// Minuto de la primera falta cometida / recibida de cada jugador (toda la base de ritmo)
const pf = { F: [], W: [] };
for (const f of Object.keys(F).sort()) { const RIT = await leer(id, "ritmo-" + f + ".json"); for (const x of Object.values((RIT && RIT.ev) || {})) { if (!x.f) continue; const vis = new Set(); for (const [m, n, , ty] of x.t) { if (!pf[ty] || vis.has(ty + n)) continue; vis.add(ty + n); pf[ty].push(m); } } }
for (const [k, L] of Object.entries(pf)) { L.sort((a, b) => a - b); if (L.length) console.log(`Primera ${k === "F" ? "falta cometida" : "falta recibida"} de cada jugador que tuvo alguna: ${L.length} casos · mediana ${Math.round(L[Math.floor(L.length / 2)])}' · antes del 30': ${Math.round(100 * L.filter(m => m <= 30).length / L.length)}% · antes del 45': ${Math.round(100 * L.filter(m => m <= 45.9).length / L.length)}%`); }
