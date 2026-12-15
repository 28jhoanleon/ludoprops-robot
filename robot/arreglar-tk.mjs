// Agrega a mano un ticket (uso puntual)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.t = T.t || {};
const tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-14", casa: "bet365", cuota: 10.25, monto: 20000, vivo: 1, mod: Date.now(), patas: [
  { n: "Quentin Grimes", pk: "fg3m", l: 6.5 }, { n: "Michael Porter Jr.", pk: "fg3m", l: 3.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid, Object.keys(T.t).length, "tickets");
