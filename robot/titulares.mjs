// Prueba: lee la tabla de LudoProps y muestra el estado de titulares
import { navegador, URL_LP } from "./lib.mjs";
import { extraer } from "./extract.mjs";
const { browser, page } = await navegador();
page.on("console", m => { const t = m.text(); if (t.startsWith("[LP]")) console.log(t); });
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
  for (const sel of ['#mercados button[data-m="todos"]', '#tablero-n button[data-n="20"]']) { const b = await page.$(sel); console.log(sel, !!b); if (b) { await b.click().catch(() => {}); await page.waitForTimeout(1500); } }
  const r = await page.evaluate(extraer, { FICHAS: 0, LIMITE: 100000, MAXLINEAS: 600 });
  console.log("filas", (r.r || []).length, "keys", Object.keys(r));
  const c = {}; (r.r || []).forEach(p => { const k = p.eq + " " + String(p.mn).replace(/\d+/g, "#"); c[k] = (c[k] || 0) + 1; });
  Object.entries(c).slice(0, 40).forEach(([k, v]) => console.log("MN", v, k));
} finally { await browser.close(); }
