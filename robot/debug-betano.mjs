// Toca una cuota de Betano de la tabla (como un usuario) y muestra qué aparece: ¿hay link al partido en Betano?
import { navegador, URL_LP } from "./lib.mjs";
const { browser, page } = await navegador();
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
  const cand = await page.evaluate(() => { const r = [...document.querySelectorAll("#tablero tbody tr")].find(w => /Betano/.test(w.textContent));
    if (!r) return null; const els = [...r.querySelectorAll("*")].filter(e => /Betano/.test(e.textContent) && e.children.length <= 2);
    const e = els[els.length - 1]; e.setAttribute("data-dbg", "1"); return { tag: e.tagName, cls: e.className, html: e.outerHTML.slice(0, 300) }; });
  console.log("CUOTA", JSON.stringify(cand));
  if (cand) { await page.click("[data-dbg]").catch(e => console.log("click", e.message)); await page.waitForTimeout(3000);
    const v = await page.evaluate(() => { const c = document.getElementById("cuotas-casas");
      return { html: c ? c.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/\s+/g, " ").slice(0, 3000) : null, links: [...document.querySelectorAll("a[href]")].map(a => a.href).filter(h => /betano/i.test(h)).slice(0, 8), url: location.href }; });
    console.log("TRAS_CLIC", JSON.stringify(v)); }
} finally { await browser.close(); }
