import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = await leer(id, "tk.json"), t = T.t["mxoyfevt"];
if (t) { t.cash = 187500; t.mod = Date.now(); T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("ok", t.casa, t.cuota, t.cash); }
