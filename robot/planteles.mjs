// Chequeo a mano: de los partidos de hoy, qué jugadores tienen línea de Betano (antes del partido y en el entretiempo). Solo nombres y totales
import { gistId, leer, LP } from "./lib.mjs";
const id = await gistId(), d = await leer(id, "data.json"), v = (await leer(id, "live.json", true)) || {}, R = LP.expandir(d.r);
for (const g of d.g) { const A = [...new Set(R.filter(p => [g[0], g[1]].includes(p.eq) && p.cb).map(p => p.n))], M = Object.keys((v.lin || {})[g[3]] || {}); console.log("»", g[0], g[1], g[2], "· antes:", A.length, A.join(", "), "· entretiempo:", M.length, M.join(", ")); }
