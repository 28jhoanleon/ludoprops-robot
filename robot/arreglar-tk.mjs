import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }, tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-15", casa: "bet365", cuota: 22, monto: 10000, mod: Date.now(), patas: [
  { n: "Deni Avdija", pk: "reb", l: 6.5 }, { n: "Robert Williams III", pk: "reb", l: 4.5 }, { n: "Aaron Gordon", pk: "ast", l: 2.5 }, { n: "Toumani Camara", pk: "fg3m", l: 1.5 },
  { n: "Scoot Henderson", pk: "fg3m", l: 1.5 }, { n: "Toumani Camara", pk: "pts", l: 14.5 }, { n: "Scoot Henderson", pk: "ast", l: 2.5 }, { n: "Scoot Henderson", pk: "reb", l: 2.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid);
