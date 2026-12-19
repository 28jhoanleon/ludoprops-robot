import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l) => ({ n, pk, l }), F = "2026-12-18", S = (cuota, monto, patas) => ({ casa: "Stake", cuota, monto, patas });
const nuevos = [
  S(23, 15000, [P("Walker Kessler", "reb", 7.5), P("Luka Doncic", "pts", 33.5), P("Bones Hyland", "pts", 13.5), P("LaMelo Ball", "fg3m", 1.5), P("LaMelo Ball", "ast", 4.5)]),
  S(14, 15000, [P("Devin Vassell", "pts", 9.5), P("Tobias Harris", "reb", 8.5), P("Stephon Castle", "pts", 22.5), P("Carter Bryant", "fg3m", 1.5)]),
  S(14, 15000, [P("Michael Porter Jr.", "pts", 21.5), P("Jalen Green", "pts", 20.5), P("Precious Achiuwa", "pts", 16.5), P("Maxime Raynaud", "pts", 9.5)]),
  S(19, 10000, [P("Collin Murray-Boyles", "pts", 14.5), P("Jakob Poeltl", "pts", 13.5), P("Immanuel Quickley", "pts", 27.5), P("Charles Bassey", "pra", 22.5), P("Stephen Curry", "pts", 13.5)]),
  S(15, 10000, [P("AJ Dybantsa", "reb", 6.5), P("Deandre Ayton", "reb", 9.5), P("Will Riley", "fg3m", 2.5), P("OG Anunoby", "pts", 15.5)]),
  S(19, 10000, [P("Christian Anderson", "pts", 9.5), P("Aday Mara", "pts", 7.5), P("Jared McCain", "fg3m", 4.5), P("Bennett Stirtz", "pts", 5.5)]),
  // 12 patas: la de "triples del equipo Warriors 14+" no se puede seguir y queda afuera
  S(78.69, 10000, [P("Stephen Curry", "pts", 22.5), P("Aday Mara", "pts", 7.5), P("Jared McCain", "fg3m", 1.5), P("Landry Shamet", "pts", 6.5), P("OG Anunoby", "pts", 14.5),
    P("Julius Randle", "pts", 19.5), P("Desmond Bane", "pts", 16.5), P("Jaren Jackson Jr.", "pts", 7.5), P("Baylor Scheierman", "pr", 10.5), P("Daniss Jenkins", "pts", 12.5), P("James Harden", "fg3m", 1.5)])];
let t0 = Date.now();
for (const x of nuevos) { const k = (t0++).toString(36); T.t[k] = Object.assign({ id: k, fecha: F, mod: Date.now() }, x); console.log("Agregado", k, "@" + x.cuota, x.patas.length, "patas"); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
