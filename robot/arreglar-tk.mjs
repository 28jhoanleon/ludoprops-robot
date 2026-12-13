import { gistId, leer } from "./lib.mjs";
const T = await leer(await gistId(), "tk.json");
console.log("tickets", Object.keys(T.t || {}).length, "ts", new Date(T.ts || 0).toISOString());
for (const t of Object.values(T.t || {})) if (t.fecha >= "2026-12-11") console.log("TK", t.id, t.fecha, t.casa, t.cuota, t.monto, t.borrado ? "BORRADO" : "", t.patas.map(p => p.n).join(", "));
