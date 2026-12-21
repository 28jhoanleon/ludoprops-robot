import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), k = Date.now().toString(36);
T.t[k] = { id: k, fecha: "2026-12-20", casa: "Stake", cuota: 12, monto: 30000, mod: Date.now(),
  patas: [P("Duncan Robinson", "fg3m", 4.5), P("Baylor Scheierman", "pts", 2.5), P("Jayson Tatum", "pts", 32.5), P("Ausar Thompson", "pts", 11.5)] };
console.log("Agregado", k); T.ts = Date.now(); await escribir(id, { "tk.json": T });
