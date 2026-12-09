// Arma en Betano un ticket pedido desde la web (botón "🔗 Armar en Betano").
// PATAS = "mid|pid|stat|linea,mid|pid|stat|linea,..." → busca la selección de Betano de cada pata
// (cuotas de LudoProps), arma el ticket con la API "apuesta" y lo guarda en bk.json del gist.
import { gistId, leer, escribir } from "./lib.mjs";

const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const REGION = process.env.BETANO_REGION || "pba";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const get = async ruta => {
  const r = await fetch(URL_FUTBOL + "api/" + ruta, { headers: { "User-Agent": UA, Accept: "application/json", Referer: URL_FUTBOL } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
};
const dormir = ms => new Promise(r => setTimeout(r, ms));

const pedidos = String(process.env.PATAS || "").split(";").map(t => t.trim()).filter(Boolean); // varios tickets separados por ";"
if (!pedidos.length) { console.log("Sin patas."); process.exit(0); }
const id = await gistId();
const BK = (await leer(id, "bk.json")) || {};
let cambios = 0;
for (const ticket of pedidos.slice(0, 10)) {
  const patas = ticket.split(",").map(x => { const [mid, pid, s, L] = x.split("|"); return { mid, pid, s, L: +L }; });
  const clave = patas.map(p => `${p.mid}|${p.pid}|${p.s}|${p.L}`).sort().join(",");
  try {
    const sels = [];
    for (const p of patas) {
      const c = await get(`cuotas?id=${p.mid}&stat=${p.s}&linea=${p.L}`);
      const ev = c && c.casas && c.casas.betano && c.casas.betano.ev;
      const j = c && c.jugadores && c.jugadores[p.pid];
      if (!ev || !j || !j.betano_sel) throw new Error(`Betano no ofrece ${p.s} ${p.L + 0.5}+ de ese jugador ahora`);
      sels.push(ev + ":" + j.betano_sel);
      await dormir(500);
    }
    const r = await get(`apuesta?patas=${encodeURIComponent(sels.join(","))}&region=${REGION}`);
    if (!r || !r.url || (r.errores || []).length) throw new Error("Betano rechazó el ticket: " + JSON.stringify((r && (r.errores || r.error)) || r).slice(0, 120));
    BK[clave] = { u: r.url, c: r.total ? Math.round(r.total * 100) / 100 : null, ts: Date.now() };
    console.log(`Armado: ${clave} → ${r.url} @${r.total}`);
  } catch (e) {
    BK[clave] = { err: e.message, ts: Date.now() };
    console.log(`No pude: ${clave}: ${e.message}`);
  }
  cambios++;
}
// Poda: lo de más de 2 días
for (const [k, v] of Object.entries(BK)) if (Date.now() - (v.ts || 0) > 2 * 86400e3) delete BK[k];
// Releo justo antes de guardar para no pisar otro pedido que haya terminado mientras tanto
if (cambios) { const ahora = (await leer(id, "bk.json")) || {}; for (const [k, v] of Object.entries(BK)) if (!ahora[k] || (v.ts || 0) >= (ahora[k].ts || 0)) ahora[k] = v; await escribir(id, { "bk.json": ahora }); }
