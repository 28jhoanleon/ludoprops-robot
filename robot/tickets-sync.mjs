// Sincroniza los tickets de NBA entre dispositivos: la web manda los cambios (CAMBIOS = {up:[tickets], del:[ids]})
// y este robot los mezcla en tk.json del gist (gana la versión con "mod" más nuevo; los borrados quedan anotados).
import { gistId, leer, escribir } from "./lib.mjs";
let C; try { C = JSON.parse(process.env.CAMBIOS || "{}"); } catch { console.log("CAMBIOS inválido"); process.exit(0); }
const id = await gistId();
const T = (await leer(id, "tk.json")) || { t: {}, del: {} };
T.t = T.t || {}; T.del = T.del || {};
let n = 0;
for (const x of C.up || []) {
  if (!x || !x.id) continue;
  if (T.del[x.id] && (x.mod || 0) <= T.del[x.id]) continue; // borrado después de esta versión
  delete T.del[x.id];
  if (!T.t[x.id] || (x.mod || 0) >= (T.t[x.id].mod || 0)) { T.t[x.id] = x; n++; }
}
for (const d of C.del || []) { T.del[d] = Date.now(); delete T.t[d]; n++; }
// Borrados de más de 30 días y tickets de más de 120 días ya no hacen falta
for (const [k, t] of Object.entries(T.del)) if (Date.now() - t > 30 * 86400e3) delete T.del[k];
const lim = new Date(Date.now() - 120 * 86400e3).toISOString().slice(0, 10);
for (const [k, t] of Object.entries(T.t)) if ((t.fecha || "") < lim) delete T.t[k];
T.ts = Date.now();
if (n) { await escribir(id, { "tk.json": T }); console.log(`Tickets: ${n} cambios, ${Object.keys(T.t).length} guardados.`); } else console.log("Sin cambios.");
