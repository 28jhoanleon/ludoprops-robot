import { gistId, leer } from "./lib.mjs";
const T = await leer(await gistId(), "tk.json");
console.log("tickets", Object.keys(T.t || {}).length, "borr", JSON.stringify(Object.keys(T.del || T.b || {}).length));
for (const t of Object.values(T.t || {}).sort((a, b) => (a.fecha + a.id < b.fecha + b.id ? -1 : 1)))
  console.log("TK", t.id, t.fecha, t.casa, "@" + t.cuota, "$" + t.monto, t.cash != null ? "CASH " + t.cash : "", t.bono ? "BONO" : "", t.aj ? "AJ" : "", t.vivo ? "VIVO" : "", "|", t.patas.map(p => p.n + " " + p.pk + " " + p.l + (p.u ? "U" : "") + (p.res ? "[" + p.res + (p.fin != null ? ":" + p.fin : "") + "]" : "") + (p.anul ? "[anul]" : "")).join(" ; "));
