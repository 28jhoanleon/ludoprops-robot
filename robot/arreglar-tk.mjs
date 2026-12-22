import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const t = T.t["mxxwkwn0"]; if (t) { t.monto = 30000; t.mod = Date.now() + 60000; console.log("Corregido", t.id, t.casa, "@" + t.cuota, "$" + t.monto); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
