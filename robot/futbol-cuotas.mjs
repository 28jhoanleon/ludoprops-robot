// Cuotas al día sin depender de LudoProps: toma la última lectura (historiales y planteles) y le renueva las cuotas de bet365
// con Odds-API. Corre cada 10 min dentro de futbol-xi, pero solo trabaja si las cuotas ya están viejas y hay partidos cerca.
// Si LudoProps no dio la jornada de hoy, arranca de lo que se había leído por adelantado (futuro-AAAA-MM-DD.json).
import { gistId, leer, escribir } from "./lib.mjs"; import { completarB365 } from "./oddsapi.mjs";
const ahora = Date.now(), min = 60000, hoy = new Date(ahora - 3 * 3600e3).toISOString().slice(0, 10), hm = new Date(ahora - 3 * 3600e3).getUTCHours();
if (!(process.env.ODDSAPI_KEY || "").trim()) { console.log("Cuotas: sin clave de Odds-API."); process.exit(0); }
const id = await gistId(); let D = await leer(id, "futbol.json"), base = "";
if ((!D || D.fecha < hoy) && hm >= 6) { const F = await leer(id, "futuro-" + hoy + ".json"); if (F && F.v === 2 && F.partidos.length) { delete F.futuro; D = F; base = "adelantada"; } }
if (!D || D.v !== 2) { console.log("Cuotas: sin lectura base."); process.exit(0); }
const queda = D.partidos.map(p => Date.parse(p.hora) - ahora).filter(t => t > 0), prox = queda.length ? Math.min(...queda) : Infinity;
const edad = ahora - Math.max(D.ts || 0, (D.oa && D.oa.ts) || 0), cada = prox < 2 * 3600e3 ? 18 * min : prox < 8 * 3600e3 ? 38 * min : 170 * min;
if (!base && (prox === Infinity || edad < cada) && !process.env.YA) { console.log(`Cuotas: al día (hace ${Math.round(edad / min)} min).`); process.exit(0); }
const orig = D.ts, r = await completarB365(D, console.log, { limpiar: true, betanoVieja: ahora - orig > 5 * 3600e3 });
if (!r) { console.log("Cuotas: Odds-API no respondió, no toco nada."); process.exit(0); }
// Partidos que no se pudieron renovar: una cuota de hace más de 5 h ya no sirve para decidir
if (ahora - orig > 5 * 3600e3) for (const p of D.partidos) if (p.oaTs !== D.oa.ts && Date.parse(p.hora) > ahora) p.q = {};
// Si mientras tanto entró una lectura nueva de LudoProps, vale esa
const N = await leer(id, "futbol.json", true); if (!base && N && N.ts !== orig) { console.log("Cuotas: entró una lectura nueva, la dejo."); process.exit(0); }
const sale = { "futbol.json": D }, conQ = D.partidos.filter(p => Object.keys(p.q || {}).length).length, F = (await leer(id, "fotos.json")) || {}, nota = conQ * 1000 + D.partidos.length;
if (D.fecha && nota > (F[D.fecha] || 0)) { F[D.fecha] = nota; sale["foto-" + D.fecha + ".json"] = D; sale["fotos.json"] = F; }
await escribir(id, sale);
if (process.env.GITHUB_OUTPUT) (await import("node:fs")).appendFileSync(process.env.GITHUB_OUTPUT, "nuevas=true\n");
console.log(`Cuotas renovadas${base ? " sobre la lectura " + base : ""}: ${r.partidos} partidos, ${r.cuotas} cuotas. Historiales de hace ${Math.round((ahora - orig) / 3600e3)} h.`);
