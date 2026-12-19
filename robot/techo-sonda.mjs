// Sonda: cada Techo de la auditoría, por cuántas patas quedó
import { gistId, leer } from "./lib.mjs";
const AUD = (await leer(await gistId(), "auditoria.json")) || {};
for (const d of Object.keys(AUD.dias || {}).sort()) for (const t of (AUD.dias[d].techo && AUD.dias[d].techo.det) || [])
  console.log("T " + JSON.stringify({ d, t: t.t, pa: t.pa, c: t.c, ok: t.ok, falta: t.falta, n: t.patas.length, patas: t.patas.map(p => `${p.n}|${p.sel}|${p.v}|${p.ok === true ? 1 : p.ok === false ? 0 : p.ok}|${p.c}`) }));
