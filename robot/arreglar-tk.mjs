// Vuelve a calcular todas las patas (había un error que confundía jugadores con el mismo apellido e inicial)
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = await leer(id, "tk.json"); let n = 0;
for (const t of Object.values(T.t || {})) { let c = 0; t.patas.forEach(p => { if (p.res && !p.anul) { delete p.res; delete p.fin; c++; } }); if (c) { t.mod = Date.now(); n += c; } }
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("Patas para recalcular:", n);
