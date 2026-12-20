import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), F = "2026-12-20", B = (cuota, monto, patas) => ({ casa: "Betano", cuota, monto, patas });
const nuevos = [
  B(6.00, 10000, [P("Fred VanVleet", "fg3m", 1.5), P("Marcus Smart", "reb", 1.5), P("Alperen Sengun", "fg3m", 0.5), P("Fred VanVleet", "pa", 14.5)]),
  B(39.84, 10000, [P("Giannis Antetokounmpo", "pts", 26.5), P("Zach LaVine", "pts", 14.5), P("Ace Bailey", "pa", 14.5), P("Donovan Mitchell", "reb", 3.5),
    P("Stephon Castle", "fg3m", 1.5), P("Duncan Robinson", "fg3m", 2.5), P("Jayson Tatum", "ra", 13.5)]),
  B(6.10, 10000, [P("Trey Murphy III", "ast", 1.5), P("Danny Wolf", "ast", 1.5), P("Anthony Davis", "ra", 12.5), P("Noah Clowney", "pts", 7.5)])];
let t0 = Date.now();
for (const x of nuevos) { const k = (t0++).toString(36); T.t[k] = Object.assign({ id: k, fecha: F, mod: Date.now() }, x); console.log("Agregado", k, "@" + x.cuota, x.patas.length, "patas"); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
