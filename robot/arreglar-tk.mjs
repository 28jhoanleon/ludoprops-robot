import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), F = "2026-12-18";
const nuevos = [
  { casa: "bet365", cuota: 3.14, monto: 12000, patas: [P("Luka Doncic", "pr", 34.5), P("Walker Kessler", "reb", 9.5), P("Miles Bridges", "pts", 9.5), P("Dejounte Murray", "fg3m", 0.5)] },
  { casa: "bet365", cuota: 443.95, monto: 5000, patas: [P("Mikal Bridges", "1q_reb", .5), P("Kyshawn George", "1q_ast", .5), P("Immanuel Quickley", "1q_reb", .5), P("Brandin Podziemski", "1q_ast", .5),
    P("Grayson Allen", "1q_reb", .5), P("Anthony Black", "1q_ast", .5), P("Jalen Suggs", "1q_reb", .5), P("Ace Bailey", "1q_pts", 2.5), P("Jayson Tatum", "1q_reb", 2.5),
    P("De'Andre Hunter", "1q_reb", .5), P("Michael Porter Jr.", "1q_pts", 2.5), P("Devin Vassell", "1q_reb", .5), P("Josh Giddey", "1q_ast", .5), P("Pelle Larsson", "1q_ast", .5), P("Cedric Coward", "1q_ast", .5)] },
  { casa: "bet365", cuota: 24.85, monto: 20000, patas: [P("Kyshawn George", "1q_ast", .5), P("Mikal Bridges", "1q_reb", .5), P("Jalen Suggs", "1q_reb", .5), P("Anthony Black", "1q_ast", .5),
    P("Michael Porter Jr.", "1q_pts", 4.5), P("De'Andre Hunter", "1q_reb", .5), P("Cedric Coward", "1q_ast", .5), P("Immanuel Quickley", "1q_reb", .5)] },
  { casa: "bet365", cuota: 7.61, monto: 15000, patas: [P("Jaren Jackson Jr.", "1q_pts", 2.5), P("Jalen Duren", "1q_pts", 2.5), P("Domantas Sabonis", "1q_ast", .5), P("Nah'Shon Hyland", "1q_pts", 2.5)] }];
let t0 = Date.now();
for (const x of nuevos) { const k = (t0++).toString(36); T.t[k] = Object.assign({ id: k, fecha: F, mod: Date.now() }, x); console.log("Agregado", k, "@" + x.cuota, x.patas.length, "patas"); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
