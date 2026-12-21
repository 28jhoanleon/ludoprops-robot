import { gistId, leer } from "./lib.mjs";
const T = (await leer(await gistId(), "tk.json")) || { t: {} };
for (const k of (process.env.NOMBRES || "").split(",")) { const t = T.t[k]; if (!t) { console.log("TK", k, "no está"); continue; }
  console.log("TK", k, t.casa, "@" + t.cuota, t.patas.map(p => p.n + " " + p.pk + " " + p.l + " → " + (p.res || "?") + (p.fin != null ? "(" + p.fin + ")" : "")).join(" | ")); }
