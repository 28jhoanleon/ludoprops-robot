// Sincroniza el Registro entre dispositivos: la web manda los cambios (CAMBIOS = {up:[apuestas], del:[ids]})
// y este robot los mezcla en reg.json del gist (gana la versión con "mod" más nuevo; los borrados quedan anotados).
import { gistId, leer, escribir } from "./lib.mjs";
let C; try { C = JSON.parse(process.env.CAMBIOS || "{}"); } catch { console.log("CAMBIOS inválido"); process.exit(0); }
const id = await gistId();
// Suscripción de avisos de la app de fútbol (la manda la web al tocar "Activar avisos")
if (C.sub && C.sub.endpoint) { const S = (await leer(id, "subs.json")) || {}; S.futbol = C.sub; S.ts = Date.now(); await escribir(id, { "subs.json": S }); console.log("Suscripción de avisos de fútbol guardada."); if (!(C.up || []).length && !(C.del || []).length) process.exit(0); }
const R = (await leer(id, "reg.json")) || { r: {}, del: {} };
R.r = R.r || {}; R.del = R.del || {};
let n = 0;
for (const x of C.up || []) { if (!x || !x.id || R.del[x.id]) continue; if (!R.r[x.id] || (x.mod || 0) >= (R.r[x.id].mod || 0)) { R.r[x.id] = x; n++; } }
for (const d of C.del || []) { R.del[d] = Date.now(); delete R.r[d]; n++; }
// Borrados de más de 30 días ya no hacen falta
for (const [k, t] of Object.entries(R.del)) if (Date.now() - t > 30 * 86400e3) delete R.del[k];
R.ts = Date.now();
if (n) { await escribir(id, { "reg.json": R }); console.log(`Registro: ${n} cambios, ${Object.keys(R.r).length} apuestas.`); }
