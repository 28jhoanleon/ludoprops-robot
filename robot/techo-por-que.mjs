// Solo lectura: por qué un partido no tiene Techo. Para cada atacante (remates 3+ o más) dice qué filtro lo saca.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId(); if (process.env.ALARCO) globalThis.FB_OPC = { alArco: true };
const Q = (process.env.Q || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
for (const arch of (process.env.ARCH || "futbol.json").split(",")) {
  const D = await leer(id, arch.trim()); if (!D) { console.log("sin", arch); continue; }
  FB.aplicarXI(D, (await leer(id, "xi.json")) || {});
  const A = FB.analizar(D, {}, null); if (!A) { console.log("no analiza", arch); continue; }
  console.log(`== ${arch} fecha=${D.fecha} partidos=${(D.partidos || []).length} techo=${A.techo.length} techitos=${(A.techitos || []).length}`);
  for (const t of A.techitos || []) console.log("  TECHITO", t.bloques.map(b => b.p.eq.map(q => q.n).join("-") + " @" + b.cuota.toFixed(1)).join(" + "), "| " + t.patas.map(e => e.j.n + " (" + e.p.eq[e.j.eq].n + ") " + (e.L + 0.5) + "+").join(", "));
  for (const p of D.partidos || []) {
    const nom = p.eq.map(q => q.n).join(" vs "); if (Q.length && !Q.some(q => nom.toLowerCase().includes(q))) continue;
    const ev = A.todos.filter(e => e.p.id === p.id);
    const lec = A.lecturas[p.id] || {};
    console.log(`\n## ${nom} ${p.hora} · evs=${ev.length} · abierto=${!!lec.abierto} · techos=${A.techo.filter(t => t.ps.some(x => x.id === p.id)).map(t => t.titulo + " @" + t.cuota.toFixed(0)).join(", ") || "ninguno"}`);
    { const c = FB.candTecho(ev, e => FB.atacanteT(0)(e) || FB.atacanteT(1)(e)); console.log("   CAND " + p.hora + " " + c.map(x => `${x.e.j.n} ${x.e.L + 0.5}+ @${x.c} pr${x.pr.toFixed(2)}`).join(" | ")); }
    const conCuota = ev.filter(e => e.s === "remates").length, b = ev.filter(e => e.s === "remates" && (e.betano || e.b365)).length;
    console.log(`   remates: ${conCuota} líneas, con cuota ${b}`);
    for (const e of ev.filter(e => e.s === "remates" && e.L >= 2.5).sort((a, b) => a.j.n.localeCompare(b.j.n) || a.L - b.L)) {
      const c = e.betano || e.b365, w10 = e.W[10].pct, w40 = e.W[40].pct, mot = [];
      if (!(e.j.pos === "DEL" || e.j.pos === "MED")) mot.push("pos " + e.j.pos);
      if (!e.j.tit) mot.push("no titular"); if (e.j.baja) mot.push("baja"); if (e.n < 10) mot.push("n=" + e.n);
      if (!c) mot.push("sin cuota"); else if (c < 1.6 || c > 9) mot.push("cuota " + c);
      if (w10 != null && w40 != null && w10 < w40 - 0.05) mot.push(`en baja ${Math.round(w10 * 100)}<${Math.round(w40 * 100)}`);
      if (e.cr && e.cr.lado === "under") mot.push("rival lo frena");
      if (c && w10 != null && w40 != null) { const pr = (0.45 * w10 + 0.3 * (e.W[20].pct ?? w40) + 0.25 * w40) * (e.cr && e.cr.f ? Math.min(1.3, Math.max(0.75, Math.sqrt(e.cr.f))) : 1) * (e.j.pos === "MED" ? 0.85 : 1); if (pr * c < 0.85) mot.push(`valor ${(pr * c).toFixed(2)}`); }
      console.log(`   ${e.j.n} (${p.eq[e.j.eq].n}) ${e.L + 0.5}+ @${c || "-"} b365=${e.b365 || "-"} betano=${e.betano || "-"} L10 ${w10 == null ? "-" : Math.round(w10 * 100)}% L40 ${w40 == null ? "-" : Math.round(w40 * 100)}% → ${mot.length ? "FUERA: " + mot.join(", ") : "ENTRA"}`);
    }
  }
}
