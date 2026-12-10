// Registra los pedidos que hace la propia página de LudoProps NBA (para replicar el "armar en Betano" de fútbol).
import { navegador, URL_LP } from "./lib.mjs";
const { browser, page } = await navegador();
const vistos = new Set();
page.on("request", r => { const u = r.url(); if (/ludoprops\.com/.test(u) && !/\.(png|svg|css|woff2?|ico|jpg|webp)(\?|$)/.test(u)) { const k = u.replace(/\d{5,}/g, "#"); if (!vistos.has(k)) { vistos.add(k); console.log("REQ", r.method(), u.slice(0, 300)); } } });
page.on("response", async r => { const u = r.url(); if (/ludoprops\.com\/.*api/.test(u)) { try { const t = await r.text(); console.log("RES", u.slice(0, 200), t.slice(0, 700).replace(/\s+/g, " ")); } catch (e) { } } });
try {
  await page.goto(URL_LP, { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForTimeout(3000);
  const href = await page.evaluate(() => { const x = document.querySelector("#tablero tbody tr a.tb-jugador"); return x && x.getAttribute("href"); });
  await page.evaluate(h => { location.hash = h; }, href); await page.waitForTimeout(6000);
  // abrir el popover de cuotas si existe un botón
  const btn = await page.$("[aria-controls='cuotas-casas'], [data-pop='cuotas-casas'], .ver-cuotas, button.cuotas");
  if (btn) { await btn.click().catch(() => {}); await page.waitForTimeout(3000); }
  const js = await page.evaluate(() => [...document.scripts].map(s => s.src).filter(Boolean));
  console.log("SCRIPTS", JSON.stringify(js));
} finally { await browser.close(); }
