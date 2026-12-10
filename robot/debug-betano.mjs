// Revisa qué muestra LudoProps NBA sobre Betano en la página (links visibles), sin usar funciones internas.
import { navegador, URL_LP } from "./lib.mjs";
const { browser, page } = await navegador();
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
  const a = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map(x => x.href).filter(h => /betano|bet365/i.test(h)).slice(0, 10));
  console.log("LINKS TABLA", JSON.stringify(a));
  const href = await page.evaluate(() => { const x = document.querySelector("#tablero tbody tr a.tb-jugador"); return x && x.getAttribute("href"); });
  await page.evaluate(h => { location.hash = h; }, href); await page.waitForTimeout(5000);
  const f = await page.evaluate(() => { const c = document.getElementById("cuotas-casas"); return { html: c ? c.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").slice(0, 3000) : null,
    links: [...document.querySelectorAll("a[href]")].map(x => x.href).filter(h => /betano|bet365/i.test(h)).slice(0, 10),
    botones: [...document.querySelectorAll("button,a")].map(x => (x.textContent || "").trim()).filter(t => /betano|apost|armar|crear/i.test(t)).slice(0, 15) }; });
  console.log("FICHA", JSON.stringify(f));
} finally { await browser.close(); }
