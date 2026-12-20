// Solo lectura: los Techo de hoy (foto del día, lógica actual) y cómo van con los resultados de res.json.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const D = (await leer(id, "foto-" + hoy + ".json")) || (await leer(id, "futbol.json"));
FB.aplicarXI(D, XI);
const A = FB.analizar(D, {}, FB.calibracion(AU, LEGS).f);
const val = e => { const r = RES[e.p.id]; if (!r) return null; const j = r.j && r.j[e.j.id]; if (!j) return r.e === "terminado" ? "nj" : null; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
const hora = h => new Date(Date.parse(h) - 3 * 3600e3).toISOString().slice(11, 16);
console.log("foto", D.fecha, "techo", (A.techo || []).length);
for (const t of A.techo || []) {
  const est = t.patas.map(e => { const v = val(e), r = RES[e.p.id] || {}; const ok = v === "nj" ? "nula" : v == null ? "?" : v > e.L ? "✅" : r.e === "terminado" ? "❌" : "…"; return { ok, txt: `${e.j.n} (${e.p.eq[e.j.eq].n}) ${FB.sel(e.s, e.L)} → ${v ?? "-"} ${ok}`, e: r.e }; });
  const fin = est.every(x => x.e === "terminado"), gan = est.every(x => x.ok === "✅" || x.ok === "nula"), perd = est.some(x => x.ok === "❌");
  const n = est.filter(x => x.ok === "✅").length;
  console.log(`TECHO | ${t.titulo} | ${[...new Set(t.patas.map(e => e.p))].map(p => p.eq.map(q => q.n).join(" vs ") + " " + hora(p.hora)).join(" + ")} | @${t.cuota.toFixed(1)} | ${fin ? (gan ? "GANADO" : "PERDIDO") : perd ? "PERDIDO (en juego)" : "EN JUEGO/POR JUGAR"} | ${n}/${t.patas.length} salieron`);
  for (const x of est) console.log("   ", x.txt, "·", x.e || "sin dato");
}
