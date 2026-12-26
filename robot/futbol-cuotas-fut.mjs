// Cuotas de bet365 de los PRÓXIMOS DÍAS al día: toma lo ya leído (futuro-AAAA-MM-DD.json) y le renueva solo las cuotas con Odds-API,
// sin esperar la próxima lectura de LudoProps (cada varias horas). Corre dentro de futbol-xi; trabaja cada ~30 min y solo guarda lo que cambió.
import { gistId, leer, escribir } from "./lib.mjs"; import { completarB365 } from "./oddsapi.mjs";
const ahora = Date.now(), min = 60000, CADA = 28 * min;
if (!(process.env.ODDSAPI_KEY || "").trim()) { console.log("Próximos días: sin clave de Odds-API."); process.exit(0); }
const id = await gistId(), I = await leer(id, "futuro.json"), hoy = new Date(ahora - 3 * 3600e3).toISOString().slice(0, 10);
const dias = ((I && I.dias) || []).map(d => d.fecha).filter(f => f > hoy);
const firma = D => JSON.stringify(D.partidos.map(p => [p.id, p.ml || 0, p.q || {}]));
let n = 0;
for (const f of dias) {
  const a = `futuro-${f}.json`, D = await leer(id, a).catch(() => null); if (!D || D.v !== 2 || !(D.partidos || []).length) continue;
  const edad = ahora - Math.max(D.ts || 0, (D.oa && D.oa.ts) || 0); if (edad < CADA && !process.env.YA) { console.log(`${f}: al día (hace ${Math.round(edad / min)} min).`); continue; }
  const antes = firma(D), orig = D.ts, r = await completarB365(D, t => console.log(f + ":", t), { limpiar: true });
  if (!r || !r.cuotas) { console.log(f + ": sin respuesta útil, no toco nada."); continue; }
  if (firma(D) === antes) { console.log(f + ": ninguna cuota cambió."); continue; }
  const N = await leer(id, a, true).catch(() => null); if (!N || N.ts !== orig) { console.log(f + ": entró una lectura nueva, la dejo."); continue; } // vale la nueva
  await escribir(id, { [a]: D }); n++;
}
console.log(`Próximos días: ${n} de ${dias.length} con cuotas nuevas.`);
