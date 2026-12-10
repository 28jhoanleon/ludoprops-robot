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
  await page.evaluate(() => { location.hash = "#"; }); await page.waitForTimeout(1500);
  const b = await page.evaluateHandle(() => [...document.querySelectorAll("button,a")].find(x => /códigos betano/i.test(x.textContent || "")));
  const info = await page.evaluate(x => x ? { tag: x.tagName, id: x.id, cls: x.className, html: x.outerHTML.slice(0, 400) } : null, b);
  console.log("BOTON", JSON.stringify(info));
  if (info) { await b.asElement().click(); await page.waitForTimeout(4000);
    const v = await page.evaluate(() => { const d = [...document.querySelectorAll("dialog[open],[role=dialog]:not([hidden]),.popover:not([hidden]),.modal:not([hidden])")];
      return { n: d.length, html: d.map(x => x.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/\s+/g, " ").slice(0, 4000)), url: location.href }; });
    console.log("DIALOGO", JSON.stringify(v).slice(0, 8000)); }
} finally { await browser.close(); }
