import { gistId, leer } from "./lib.mjs";
const a = await leer(await gistId(), "audit.json"), T = {};
for (const [f, d] of Object.entries(a.dias).sort()) {
  const g = k => d.G[k] ? `${d.G[k].g}/${d.G[k].n}` + (d.G[k].nq ? ` ${d.G[k].u.toFixed(1)}u` : "") : "-";
  console.log("D", f, "💎", g("top"), "✅", g("ok"), "T10", g("t10"), "🟡", g("dud"), "⬇️", g("under"), "❌", g("no"), "cmb", (d.cmb || []).filter(c => c.g).length + "/" + (d.cmb || []).length, (d.cmb || []).reduce((s, c) => s + c.u, 0).toFixed(1) + "u");
  console.log("TK", f, JSON.stringify(d.TK), JSON.stringify(d.TKM));
  for (const [k, v] of Object.entries(d.G)) { const o = T[k] = T[k] || { n: 0, g: 0, sp: 0, u: 0, nq: 0 }; o.n += v.n; o.g += v.g; o.sp += v.sp; o.u += v.u; o.nq += v.nq; }
}
for (const [k, o] of Object.entries(T)) console.log("T", k, o.g + "/" + o.n, Math.round(o.g / o.n * 100) + "%", "prom", Math.round(o.sp / o.n * 100) + "%", o.nq ? o.u.toFixed(1) + "u en " + o.nq : "");
console.log("cal", JSON.stringify(a.cal));
