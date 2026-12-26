// 📏 A mano: cómo salieron las combinadas que arma la app (no los tickets de nadie). Imprime solo totales de audit.json
import { gistId, leer } from "./lib.mjs";
const a = await leer(await gistId(), "audit.json"), T = {}, G = {}, F = Object.keys(a.dias).sort();
for (const f of F) { const d = a.dias[f]; for (const c of d.cmb || []) { const k = c.t + " · " + c.casa, t = T[k] = T[k] || { n: 0, g: 0, u: 0, q: 0 }; t.n++; t.g += c.g; t.u += c.u; t.q += c.q; } for (const k in d.G) { const x = d.G[k], t = G[k] = G[k] || { n: 0, g: 0, nq: 0, u: 0 }; t.n += x.n; t.g += x.g; t.nq += x.nq; t.u += x.u; } }
console.log("» " + F.length + " días: " + F[0] + " a " + F[F.length - 1]);
for (const [k, t] of Object.entries(T).sort()) console.log(`» ${k}: ${t.g} de ${t.n} · cuota media ${(t.q / t.n).toFixed(1)} · cada $100 vuelven $${Math.round(100 + 100 * t.u / t.n)}`);
for (const [k, t] of Object.entries(G)) if (t.nq > 20) console.log(`» suelta ${k}: ${t.g} de ${t.n} · cada $100 vuelven $${Math.round(100 + 100 * t.u / t.nq)}`);
