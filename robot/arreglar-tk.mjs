// Agrega tickets a mano (uso puntual)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.t = T.t || {};
const nuevos = [
  { fecha: "2026-12-15", casa: "bet365", cuota: 9.5, monto: 20000, vivo: 1, patas: [{ n: "Tobias Harris", pk: "reb", l: 6.5 }, { n: "Meleek Thomas", pk: "pa", l: 14.5 }, { n: "Stephon Castle", pk: "pa", l: 39.5 }] },
  { fecha: "2026-12-16", casa: "Betsson", cuota: 2.37, monto: 41482, patas: [{ n: "Neemias Queta", pk: "fg3a", l: 0.5 }, { n: "Daniel Gafford", pk: "fg3a", l: 0.5 }] },
  { fecha: "2026-12-16", casa: "bet365", cuota: 26.25, monto: 50000, patas: [{ n: "Neemias Queta", pk: "fg3m", l: 0.5 }, { n: "Daniel Gafford", pk: "fg3m", l: 0.5 }] }];
nuevos.forEach((t, i) => { const tid = (Date.now() + i).toString(36); T.t[tid] = Object.assign({ id: tid, mod: Date.now() }, t); console.log("Agregado", tid, t.casa, t.cuota); });
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Total", Object.keys(T.t).length);
