import { gistId, leer } from "./lib.mjs";
const T = await leer(await gistId(), "tk.json");
for (const t of Object.values(T.t || {}).sort((a, b) => (a.fecha + a.id < b.fecha + b.id ? -1 : 1))) if (t.fecha >= "2026-12-13")
  console.log("TK", t.id, t.fecha, t.casa, "@" + t.cuota, "|", t.patas.map(p => p.n + " " + p.pk + " " + p.l + (p.res ? "[" + p.res + ":" + p.fin + "]" : "") + (p.anul ? "[anul]" : "")).join(" ; "));
