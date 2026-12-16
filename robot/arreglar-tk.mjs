// Agrega a mano un ticket (uso puntual)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.t = T.t || {};
const tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-16", casa: "Betsson", cuota: 25.52, monto: 37068.63, mod: Date.now(), patas: [
  { n: "Daniel Gafford", pk: "fg3m", l: 0.5 }, { n: "Neemias Queta", pk: "fg3m", l: 0.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid, Object.keys(T.t).length, "tickets");
