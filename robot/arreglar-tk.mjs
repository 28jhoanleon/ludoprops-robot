// Tickets de Queta/Gafford del 16/12: la app les había cambiado la fecha al 15/12 y anulado las patas
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = await leer(id, "tk.json"); let n = 0;
for (const t of Object.values(T.t || {})) {
  if (!["mxpdag4x", "mxpjakqt", "mxpjakqu"].includes(t.id)) continue;
  t.fecha = "2026-12-16"; t.patas.forEach(p => { delete p.anul; delete p.dnp; delete p.res; delete p.fin; }); t.mod = Date.now() + 60000; n++;
  console.log("Arreglado", t.id, t.casa, t.cuota, t.patas.map(p => p.n + " " + p.pk).join(", "));
}
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Total arreglados", n);
