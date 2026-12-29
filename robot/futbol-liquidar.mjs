// Cierra tus tickets sin que abras la app: usa los resultados de LudoProps (res.json) y, si faltan, el final de ESPN.
// Es la misma lógica de la web (docs/futbol/registro.js). Corre cada 10 minutos, después de futbol-res.
import "../docs/comun.js";
import { gistId, leer, cambiarReg } from "./lib.mjs";
globalThis.window = globalThis;
await import("../docs/futbol/vivo.js");
const { FBR, VIVO } = globalThis;
const id = await gistId(), REG0 = await leer(id, "reg.json"), RES = ((await leer(id, "res.json")) || {}).p || {}, CAL = await leer(id, "calendario.json");
const abierto = t => t.estado === "pendiente" || (t.estado === "cashout" && !t.sinCO);
const info = p => { // partido de la pata: su vínculo de ESPN o, si solo tiene el de LudoProps, el del calendario a esa hora
  if (!p.hora || p.res != null || p.nulo) return null; const h = Date.parse(p.hora), hace = Date.now() - h; if (!(hace > 105 * 60e3 && hace < 10 * 864e5)) return null;
  const nom = [p.eq, ...(p.eqn || [])].filter(Boolean);
  const c = p.cal ? { id: p.cal, s: p.calS } : ((CAL && CAL.p) || []).find(e => Math.abs(Date.parse(e.h) - h) < 3 * 3600e3 && (p.eqn && p.eqn.length === 2 ? p.eqn.every(n => e.e.some(q => FBR.eqParecido(n, q[1]) || FBR.eqParecido(n, q[2]))) : nom.some(n => e.e.some(q => FBR.eqParecido(n, q[1])))));
  return { mid: p.mid || (p.cal ? "c" + p.cal : null), liga: p.liga, hora: p.hora, eq: p.eqn || [], espn: c && c.id, slug: c && c.s }; };
const clave = p => p.mid || (p.cal ? "c" + p.cal : null), VIV = {}, pedir = new Map();
for (const t of Object.values((REG0 && REG0.r) || {})) if (abierto(t) && !((REG0.del || {})[t.id])) for (const p of t.patas || []) { const x = p.mid && RES[p.mid]; if (p.pid && x && Object.keys(x.j || {}).length >= 10) continue; const i = info(p); if (i && i.mid) pedir.set(i.mid, i); }
for (const [k, i] of pedir) { try { VIV[k] = await VIVO.partido(i); } catch (e) { console.log("ESPN:", e.message); } }
const n = await cambiarReg(id, R => { const ids = FBR.liquidar(Object.values(R.r).filter(t => !R.del[t.id] && (abierto(t) || t.autoEst)), RES, p => VIV[clave(p)], VIVO); for (const i of ids) R.r[i].mod = Date.now(); return ids; });
const Q = await leer(id, "reg.json"), quedan = Object.values((Q && Q.r) || {}).filter(t => abierto(t) && (t.patas || []).every(p => p.res != null || p.nulo || (p.hora && Date.now() - Date.parse(p.hora) > 3 * 3600e3))).length;
console.log(`Liquidador: ${n} tickets actualizados · ${pedir.size} partidos pedidos a ESPN · ${quedan} terminados que siguen sin cerrar`);
