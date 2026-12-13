// Corrige a mano un dato mal leído de un ticket (cuota) — uso puntual
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = await leer(id, "tk.json"); let n = 0;
for (const t of Object.values(T.t || {})) { if (t.fecha === "2026-12-12" && t.monto === 25000 && Math.abs((t.cuota || 0) - 1.83) < .01) { t.cuota = 7.06; t.mod = Date.now(); n++; console.log("Corregido", t.id, t.casa, t.patas.map(p => p.n).join(", ")); } }
if (n) { T.ts = Date.now(); await escribir(id, { "tk.json": T }); } console.log("Tickets corregidos:", n);
