// Agrega a mano un ticket (uso puntual)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.t = T.t || {};
const tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-14", casa: "bet365", cuota: 24.06, monto: 10000, vivo: 1, mod: Date.now(), patas: [
  { n: "Collin Gillespie", pk: "pts", l: 24.5 }, { n: "Dyson Daniels", pk: "ra", l: 25.5 }, { n: "Miles Bridges", pk: "ra", l: 13.5 },
  { n: "LaMelo Ball", pk: "pr", l: 29.5 }, { n: "Jaden McDaniels", pk: "ra", l: 13.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid, Object.keys(T.t).length, "tickets");
