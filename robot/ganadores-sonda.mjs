// Solo lectura: tus tickets con ganancia (ganados o cash out mayor a lo apostado), con sus patas
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const n = v => typeof v === "number" ? v : +String(v || "").replace(/\./g, "").replace(",", ".") || 0;
const L = Object.values(R.r).filter(t => !R.del[t.id] && t.stake && ["ganada", "cashout"].includes(t.estado)).map(t => {
  const cob = n(t.cobro) || (t.estado === "ganada" ? n(t.stake) * n(t.cuota) : 0); return { t, cob, gan: cob - n(t.stake) }; }).filter(x => x.gan > 0).sort((a, b) => b.gan - a.gan);
const tot = Object.values(R.r).filter(t => !R.del[t.id] && t.stake && ["ganada", "cashout", "perdida"].includes(t.estado));
console.log("CERRADOS", tot.length, "CON GANANCIA", L.length);
for (const { t, cob, gan } of L.slice(0, 40)) {
  const ps = t.patas || [], eqs = [...new Set(ps.map(p => p.eq).filter(Boolean))], parts = [...new Set(ps.map(p => (p.eqn || []).join(" vs ") || p.mid || p.cal || "?"))];
  console.log(`GAN | ${new Date(t.ts - 3 * 3600e3).toISOString().slice(0, 10)} | ${t.casa} ${t.tipo || ""} | $${n(t.stake)} @${t.cuota} | ${t.estado} cobro $${Math.round(cob)} | +$${Math.round(gan)} | ${ps.length} patas, ${parts.length} partido(s), ${eqs.length} equipo(s) | ${t.partido || parts.join(" + ")}`);
  for (const p of ps) console.log(`   ${p.jug} (${p.eq || "?"}) ${p.s} ${p.L + 0.5}+ → ${p.nulo ? "anulada" : p.res === 1 ? "✅" : p.res === 0 ? "❌" : "·"} ${p.val ?? ""} ${p.pos || ""}`);
}
