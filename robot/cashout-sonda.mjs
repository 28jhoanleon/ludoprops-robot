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
      for (const x of leg) { if (vis.has(x.e.j.id)) continue; vis.add(x.e.j.id); ps.push(x); cu *= x.c; if (ps.length >= 2 && cu * 0.9 >= 1.8 || ps.length === 4) break; }
      if (ps.length >= 2 && cu * 0.9 >= 1.6) best = { p, ps, cu: cu * 0.9, pr: ps.reduce((a, x) => a * x.pr, 1) * 1.05 }; }
    if (best) { best.ok = best.ps.every(x => x.ok); best.f = f; bloques.push(best); const k = f + "|" + Math.round(Date.parse(p.hora) / 1800e3); (slot[k] = slot[k] || []).push(best); }
  }
  for (const L of Object.values(slot)) if (L.length >= 4) { L.sort((a, b) => b.pr - a.pr); const t = L.slice(0, 4); combos.push({ f, t, cu: t.reduce((a, x) => a * x.cu, 1), ok: t.filter(x => x.ok).length }); }
}
console.log("=== Patas de línea baja muy seguras (hit real vs lo que decía el historial) ===");
for (const [k, m] of Object.entries(porM).sort((a, b) => b[1].n - a[1].n)) console.log(`${k.padEnd(16)} ${m.n} patas · salió ${Math.round(100 * m.h / m.n)}% · historial decía ${Math.round(100 * m.pr / m.n)}% · cuota media ${m.nc ? (m.c / m.nc).toFixed(2) + " (" + m.nc + " con cuota)" : "sin cuotas"}`);
console.log(`\n=== Bloques por partido (2–4 patas, @1.8 aprox) === ${bloques.filter(b => b.ok).length}/${bloques.length} salieron`);
console.log(`\n=== Combinadas de 4 bloques del mismo horario === ${combos.length}`);
const cnt = [0, 0, 0, 0, 0]; combos.forEach(c => cnt[c.ok]++);
console.log(`4/4 bloques: ${cnt[4]} · 3/4 (zona de cash out): ${cnt[3]} · 2/4: ${cnt[2]} · 1/4: ${cnt[1]} · 0/4: ${cnt[0]} · cuota media ~@${(combos.reduce((a, c) => a + c.cu, 0) / (combos.length || 1)).toFixed(0)}`);
for (const c of combos.filter(c => c.ok >= 3).slice(0, 12)) console.log(` ${c.ok === 4 ? "✅" : "🟡"} ${c.f} ~@${c.cu.toFixed(0)} · ` + c.t.map(b => `[${b.p.eq.map(q => q.n).join("-")}: ${b.ps.map(x => `${x.e.j.n} (${b.p.eq[x.e.j.eq].n}) ${x.e.L + 0.5}+ ${FB.CORTO ? "" : ""}${x.e.s} [${x.v}]`).join(", ")} ${b.ok ? "✔" : "✘"}]`).join(" + "));
