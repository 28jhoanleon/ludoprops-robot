// Agrega a mano un ticket (uso puntual)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.t = T.t || {};
const tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-14", casa: "bet365", cuota: 47.6, monto: 12114.52, vivo: 1, mod: Date.now(), patas: [
  { n: "Devin Booker", pk: "fg3m", l: 2.5 }, { n: "Aaron Wiggins", pk: "fg3m", l: 3.5 }, { n: "Dyson Daniels", pk: "ra", l: 19.5 }, { n: "Collin Gillespie", pk: "pts", l: 9.5 },
  { n: "Landry Shamet", pk: "pts", l: 19.5 }, { n: "Amen Thompson", pk: "ra", l: 17.5 }, { n: "OG Anunoby", pk: "pts", l: 19.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid, Object.keys(T.t).length, "tickets");
