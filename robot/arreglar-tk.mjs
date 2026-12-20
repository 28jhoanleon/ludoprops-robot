import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), k = Date.now().toString(36);
T.t[k] = { id: k, fecha: "2026-12-20", casa: "Betano", cuota: 85.81, monto: 10613, mod: Date.now(),
  patas: [P("Trey Murphy III", "ast", 1.5), P("Fred VanVleet", "pa", 14.5), P("Giannis Antetokounmpo", "pts", 26.5), P("Zach LaVine", "pts", 14.5), P("Ace Bailey", "pa", 14.5),
    P("Donovan Mitchell", "reb", 3.5), P("Stephon Castle", "fg3m", 1.5), P("Duncan Robinson", "fg3m", 2.5), P("Jayson Tatum", "ra", 13.5)] };
console.log("Agregado", k); T.ts = Date.now(); await escribir(id, { "tk.json": T });
