import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const P = (n, pk, l, u) => Object.assign({ n, pk, l }, u ? { u: 1 } : {}), F = "2026-12-19", B = (cuota, monto, patas) => ({ casa: "Betano", cuota, monto, patas });
const nuevos = [
  B(112.10, 2500, [P("Deni Avdija", "reb", 7.5), P("Deni Avdija", "ast", 6.5), P("Dyson Daniels", "reb", 8.5), P("Dyson Daniels", "ast", 8.5), P("Cooper Flagg", "reb", 8.5), P("Cooper Flagg", "ast", 8.5)]),
  B(133.02, 2500, [P("Toumani Camara", "fg3m", 2.5), P("Brandon Miller", "fg3m", 2.5, 1), P("Dyson Daniels", "reb", 7.5), P("Dyson Daniels", "pra", 24.5), P("Jalen Suggs", "ra", 8.5),
    P("Caleb Martin", "ast", 1.5), P("Santi Aldama", "pts", 9.5), P("Santi Aldama", "reb", 4.5), P("Cooper Flagg", "ast", 7.5), P("Rui Hachimura", "fg3m", 1.5), P("Christian Braun", "fg2m", 2.5)])];
let t0 = Date.now();
for (const x of nuevos) { const k = (t0++).toString(36); T.t[k] = Object.assign({ id: k, fecha: F, mod: Date.now() }, x); console.log("Agregado", k, "@" + x.cuota, x.patas.length, "patas"); }
T.ts = Date.now(); await escribir(id, { "tk.json": T });
