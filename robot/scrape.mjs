// Lee LudoProps como lo harías vos: todas las líneas del día + fichas de los mejores candidatos.
import { LP, gistId, escribir, guardarConfig, navegador, URL_LP } from "./lib.mjs";
import { extraer } from "./extract.mjs";

const FICHAS = +(process.env.FICHAS || 40);

async function clic(page, sel) {
  const b = await page.$(sel);
  if (b) { await b.click().catch(() => {}); await page.waitForTimeout(1500); return true; }
  return false;
}

const id = await gistId();
console.log("Gist de datos:", id);
if (guardarConfig(id)) console.log("config.js actualizado");

const { browser, page } = await navegador();
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
  await clic(page, '#mercados button[data-m="todos"]');
  await clic(page, '#tablero-n button[data-n="20"]');
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 30000 });
  const res = await page.evaluate(extraer, { FICHAS, LIMITE: 420000, MAXLINEAS: 3000 });

  const { fecha } = LP.artParts();
  const cs = LP.casaSet(res.r);
  let r = res.r.filter(p => LP.isCasa(p, cs, "todas"));
  const data = { ...res, r, fecha, ts: Date.now() };
  let txt = JSON.stringify(data);
  // Si queda muy pesado, saca las líneas con peor acierto (no sirven para apostar igual)
  for (const piso of [30, 40, 50]) {
    if (txt.length < 900000) break;
    data.r = data.r.filter(p => p.u >= piso || p.cb || p.c3);
    txt = JSON.stringify(data);
  }
  await escribir(id, { "data.json": data });
  const R = LP.expandir(data.r), cs2 = LP.casaSet(R), ok = LP.clasificar(R, "bet365").filter((a, i) => a.k === "ok" && LP.isCasa(R[i], cs2, "bet365")).length;
  console.log(`Listo ${fecha}: ${res.r.length} líneas leídas, ${data.r.length} guardadas, ${Object.keys(data.f).length} fichas, ${data.g.length} partidos, ${ok} jugables. Tamaño ${Math.round(txt.length / 1024)} KB`);
} finally {
  await browser.close();
}
