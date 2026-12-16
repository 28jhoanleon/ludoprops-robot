import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }, tid = Date.now().toString(36);
T.t[tid] = { id: tid, fecha: "2026-12-16", casa: "bet365", cuota: 55.75, monto: 7500, mod: Date.now(), patas: [
  { n: "Miles Bridges", pk: "1q_reb", l: .5 }, { n: "Brandin Podziemski", pk: "1q_ast", l: .5 }, { n: "Aaron Nesmith", pk: "1q_ast", l: .5 }, { n: "Pascal Siakam", pk: "1q_ast", l: .5 },
  { n: "Desmond Bane", pk: "1q_ast", l: .5 }, { n: "Jeremiah Fears", pk: "1q_ast", l: .5 }, { n: "Landry Shamet", pk: "1q_pts", l: 2.5 }, { n: "Zion Williamson", pk: "1q_reb", l: .5 },
  { n: "Jabari Smith Jr.", pk: "1q_reb", l: .5 }, { n: "Kevin Durant", pk: "1q_pts", l: 4.5 }] };
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Agregado", tid);
