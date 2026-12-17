import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} }; T.del = T.del || {};
// Queta/Gafford (Betsson @25,52, Betsson @2,37, bet365 @26,25) son del 16/12
for (const k of ["mxpdag4x", "mxpjakqt", "mxpjakqu"]) { const t = T.t[k]; if (!t) continue; t.fecha = "2026-12-16"; t.patas.forEach(p => { delete p.anul; delete p.dnp; delete p.res; delete p.fin; delete p.f; }); t.mod = Date.now() + 120000; console.log("16/12:", k); }
// Copias repetidas del @22 Nuggets-Blazers (queda mxpm6adt)
for (const k of ["mxqeqfv7", "mxqerwxr", "mxqetbp1"]) if (T.t[k]) { delete T.t[k]; T.del[k] = Date.now() + 120000; console.log("borrado:", k); }
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("listo");
