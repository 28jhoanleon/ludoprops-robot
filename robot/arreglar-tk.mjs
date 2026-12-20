import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const k = Date.now().toString(36);
// @3,30 con 25% de aumento de ganancias → cobra $116.250 (cuota efectiva 3,875)
T.t[k] = { id: k, fecha: "2026-12-19", casa: "bet365", cuota: 3.875, monto: 30000, mod: Date.now(),
  patas: [{ n: "Cameron Johnson", pk: "1q_pts", l: 2.5 }, { n: "Jamal Murray", pk: "1q_ast", l: 0.5 }, { n: "Nikola Jokić", pk: "1q_ast", l: 2.5 }] };
console.log("Agregado", k); T.ts = Date.now(); await escribir(id, { "tk.json": T });
