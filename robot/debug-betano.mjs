// Toca una cuota de Betano de la tabla (como un usuario) y muestra qué aparece: ¿hay link al partido en Betano?
import { navegador, URL_LP } from "./lib.mjs";
const { browser, page } = await navegador();
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
  const cand = await page.evaluate(() => { const els = [...document.querySelectorAll("body *")].filter(e => /Betano\s*\d/.test(e.textContent || "") && ![...e.children].some(c => /Betano\s*\d/.test(c.textContent || "")));
    if (!els.length) return null; const e = els[0]; e.setAttribute("data-dbg", "1"); let x = e, ruta = []; while (x && ruta.length < 6) { ruta.push(x.tagName + (x.id ? "#" + x.id : "") + (x.className && typeof x.className == "string" ? "." + x.className.split(" ").join(".") : "")); x = x.parentElement; }
    return { n: els.length, ruta, html: e.outerHTML.slice(0, 300), padre: e.parentElement.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").slice(0, 600) }; });
  console.log("CUOTA", JSON.stringify(cand));
  if (cand) { await page.click("[data-dbg]").catch(e => console.log("click", e.message)); await page.waitForTimeout(3000);
    const v = await page.evaluate(() => { const c = document.getElementById("cuotas-casas");
      return { html: c ? c.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/\s+/g, " ").slice(0, 3000) : null, links: [...document.querySelectorAll("a[href]")].map(a => a.href).filter(h => /betano/i.test(h)).slice(0, 8), url: location.href }; });
    console.log("TRAS_CLIC", JSON.stringify(v)); }
} finally { await browser.close(); }
