import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), F = "2026-12-21", K = (casa, cuota, monto, patas) => ({ casa, cuota, monto, patas });
const nuevos = [
  K("Betano", 73.19, 5000, [P("Karl-Anthony Towns", "reb", 10.5), P("VJ Edgecombe", "ast", 3.5), P("VJ Edgecombe", "ra", 7.5), P("Matas Buzelis", "pts", 13.5),
    P("Donovan Clingan", "ra", 10.5), P("Deni Avdija", "pra", 35.5), P("Brayden Burries", "ast", 2.5), P("Stephon Castle", "ast", 6.5),
    P("Terrence Shannon Jr.", "pra", 13.5), P("Dejounte Murray", "fg3m", 0.5), P("Zion Williamson", "pts", 19.5), P("Jalen Green", "ra", 6.5)]),
  K("Betano", 68.14, 5000, [P("Deni Avdija", "reb", 7.5), P("Deni Avdija", "ast", 7.5), P("Josh Giddey", "reb", 7.5), P("Josh Giddey", "ast", 7.5), P("Stephon Castle", "ast", 7.5), P("Stephon Castle", "reb", 5.5)]),
  K("Betano", 62.47, 5000, [P("Karl-Anthony Towns", "reb", 10.5), P("Coby White", "pts", 17.5), P("LeBron James", "pts", 14.5), P("Moussa Diabaté", "reb", 8.5), P("LeBron James", "reb", 4.5),
    P("VJ Edgecombe", "ast", 2.5), P("Naz Reid", "ast", 1.5), P("Ja Morant", "pts", 17.5), P("Toumani Camara", "pts", 11.5), P("Julius Randle", "reb", 5.5), P("Deni Avdija", "reb", 5.5), P("Deni Avdija", "ast", 5.5)]),
  K("Betano", 39.76, 5000, [P("Jaden McDaniels", "ast", 2.5), P("LaMelo Ball", "ast", 5.5), P("Devin Booker", "reb", 2.5), P("Jaden McDaniels", "reb", 4.5), P("Devin Booker", "pts", 25.5),
    P("Terrence Shannon Jr.", "pts", 8.5), P("Zion Williamson", "pts", 19.5), P("Michael Porter Jr.", "reb", 4.5), P("Jalen Green", "reb", 2.5), P("Michael Porter Jr.", "ast", 1.5), P("Jeremiah Fears", "ast", 3.5)]),
  K("Betano", 5.04, 31934.28, [P("Moussa Diabaté", "1q_pts", 1.5), P("Jake LaRavia", "1q_pts", 0.5), P("Cameron Johnson", "1q_pts", 2.5)]),
  K("bet365", 7.25, 10000, [P("Dylan Harper", "reb", 6.5), P("Dylan Harper", "ast", 6.5)]),
  K("bet365", 25.5, 10000, [P("Josh Hart", "reb", 6.5), P("Josh Hart", "ast", 6.5), P("Stephon Castle", "reb", 6.5), P("Stephon Castle", "ast", 9.5)]),
  K("bet365", 272, 5000, [P("Josh Hart", "reb", 9.5), P("Josh Hart", "ast", 9.5), P("Stephon Castle", "reb", 9.5), P("Stephon Castle", "ast", 9.5)])];
let t0 = Date.now();
for (const x of nuevos) { const k = (t0++).toString(36); T.t[k] = Object.assign({ id: k, fecha: F, mod: Date.now() }, x); console.log("Agregado", k, x.casa, "@" + x.cuota, x.patas.length, "patas"); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
