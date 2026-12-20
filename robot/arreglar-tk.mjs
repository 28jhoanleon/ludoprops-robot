import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), k = Date.now().toString(36);
T.t[k] = { id: k, fecha: "2026-12-20", casa: "Betano", cuota: 5.30, monto: 10000, mod: Date.now(),
  patas: [P("Kevin Durant", "pts", 19.5), P("Jamal Shead", "ast", 6.5), P("Tari Eason", "ra", 6.5)] };
console.log("Agregado", k); T.ts = Date.now(); await escribir(id, { "tk.json": T });
