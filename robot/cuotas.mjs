// Cada ~30 minutos, mientras queden partidos por empezar: lee una sola pestaña de LudoProps ("Diferencias") para tener al día
// las cuotas de Betano y bet365 y las sure bets. Guarda cuotas.json.
import { LP, gistId, leer, escribir, navegador, URL_LP } from "./lib.mjs"; import { leerDif, leerSure } from "./extract.mjs"; import { execSync } from "node:child_process"; import { fileURLToPath } from "node:url";
export async function cuotas(forzar) {
  const id = await gistId(), d = await leer(id, "data.json"), a = await leer(id, "cuotas.json").catch(() => null), h = +LP.artParts().h; if (!d || !d.g) return;
  const quedan = d.g.filter(g => { const t = LP.startOf(d.fecha, g[2]); return t && Date.now() < +t; });
  if (!forzar && (!quedan.length || (h >= 2 && h < 10) || (a && Date.now() - a.ts < 25 * 60000))) { console.log("Cuotas: no toca todavía"); return; }
  if (process.env.CI) execSync("npx playwright install --with-deps chromium", { stdio: "ignore" });
  const { browser, page } = await navegador();
  try {
    await page.goto(URL_LP + "#v=dif", { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForSelector('button[data-v="dif"]', { timeout: 60000 }); await page.waitForTimeout(3000);
    const corte = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error("tardó demasiado")), ms))]), pares = new Set(quedan.flatMap(g => [g[0] + " @ " + g[1], g[1] + " @ " + g[0]]));
    const dif = await corte(page.evaluate(leerDif), 90000), sure = await corte(page.evaluate(leerSure), 30000);
    await escribir(id, { "cuotas.json": { fecha: d.fecha, ts: Date.now(), dif: dif.filter(x => pares.has(x[7])).map(x => x.slice(0, 7)), sure } });
    console.log(`Cuotas: ${dif.length} líneas · ${sure.length} sure bets${sure.length ? " (la mejor " + Math.max(...sure.map(x => x.r)) + "%)" : ""}`);
  } finally { await browser.close(); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await cuotas(process.env.FORZAR).catch(e => console.log("Cuotas no disponibles: " + e.message));
