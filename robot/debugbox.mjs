import { navegador, URL_LP } from "./lib.mjs";
const GID = process.env.GID || "0022601212";
const { browser, page } = await navegador();
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(4000);
  await page.evaluate(h => { location.hash = h; }, "#box=" + GID);
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => {
    const q = id => document.getElementById(id);
    const limpio = el => el ? el.outerHTML.replace(/<path[^>]*>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "<svg/>").replace(/\s+/g, " ") : null;
    const cand = [...document.querySelectorAll("[id*=box],[class*=box]")].map(e => e.tagName + "#" + e.id + "." + e.className).slice(0, 40);
    return { hash: location.hash, cabeza: limpio(q("box-cabeza")), cuerpo: limpio(q("box-cuerpo")), box: q("box") ? limpio(q("box")).slice(0, 600) : null, cand, texto: (q("box-cuerpo") || document.body).innerText.slice(0, 3000) };
  });
  console.log("HASH", r.hash); console.log("CAND", JSON.stringify(r.cand));
  console.log("CABEZA", (r.cabeza || "null").slice(0, 3000));
  console.log("BOX", r.box);
  const c = r.cuerpo || "null";
  for (let i = 0; i < Math.min(c.length, 24000); i += 3000) console.log("CUERPO" + i, c.slice(i, i + 3000));
  console.log("TEXTO", r.texto);
} finally { await browser.close(); }
