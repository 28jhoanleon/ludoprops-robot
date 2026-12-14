// Carga inicial del buscador de jugadores: lee los partidos de los últimos días (ya jugados) en LudoProps
// y guarda la serie de TODOS los jugadores con minutos, aunque no sean titulares habituales (lesionados que
// vuelven, suplentes). Sin cuotas, solo estadísticas. Se corre a mano desde Actions (DIAS, por defecto 21).
import { gistId } from "./lib.mjs";
import { recolectar } from "./futbol-core.mjs";
import { base } from "./futbol-jugadores.mjs";
const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const DIAS = +(process.env.DIAS || 21), DESDE = +(process.env.DESDE || 1);
const dormir = ms => new Promise(r => setTimeout(r, ms));
const get = async ruta => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(URL_FUTBOL + "api/" + ruta, { headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "es-AR,es;q=0.9", Referer: URL_FUTBOL } });
      if (r.ok) return await r.json();
      if (r.status === 403 || r.status === 429 || r.status === 503) await dormir(20000 * (i + 1)); // frenó: espero y sigo
    } catch (e) { await dormir(3000) }
    await dormir(1500 * (i + 1));
  }
  throw new Error("Sin respuesta de " + ruta.split("?")[0]);
};
const id = await gistId(), B = await base(id);
const dia = k => new Date(Date.now() - 3 * 3600e3 - k * 864e5).toISOString().slice(0, 10);
for (let k = DESDE; k < DESDE + DIAS; k++) {
  const f = dia(k);
  try {
    const D = await recolectar(get, { fecha: f, historial: true, maxPartidos: 250, pausa: 150, ultimos: 40, log: () => {} });
    await B.mezclar(D, "hora");
    console.log(`${f}: ${D.partidos.length} partidos, ${D.partidos.reduce((a, p) => a + p.j.length, 0)} jugadores`);
  } catch (e) { console.log(`${f}: no pude leer (${e.message})`) }
  if ((k - DESDE) % 3 === 2) { const r = await B.guardar(); console.log(`  guardado: ${r.n} actualizados, ${r.total} en total`) }
}
const r = await B.guardar();
console.log(`Listo: ${r.total} jugadores en el buscador.`);
