// Interruptor día / noche (docs/eclipse.js) en las dos apps: tocar, arrastrar, seguir al celular en vivo y que lo elegido a mano venza cuando el celular cambia
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict"; import { chromium } from "playwright";
const TIPO = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".png": "image/png" };
const web = http.createServer((q, r) => { const f = path.join("docs", decodeURI(q.url.split("?")[0]).replace(/\/$/, "/index.html")); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", TIPO[path.extname(f)] || "application/octet-stream"); r.end(b); }); }).listen(8793);
const nav = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] }), F = process.env.FOTOS;
for (const [app, url] of [["nba", "/"], ["futbol", "/futbol/"]]) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "light", serviceWorkers: "block" }), p = await c.newPage(), err = []; p.on("pageerror", e => err.push(e.message));
  await p.route(u => !u.href.startsWith("http://127.0.0.1:8793"), r => r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" })); await p.goto("http://127.0.0.1:8793" + url); await p.waitForSelector("#tema.ecl .bo");
  const est = () => p.evaluate(() => ({ v: document.documentElement.dataset.theme || "auto", g: JSON.parse(localStorage.getItem("tema") || '"auto"'), n: document.getElementById("tema").getAttribute("aria-checked"), a: getComputedStyle(document.getElementById("apagon")).display })), fin = async n => { await p.waitForFunction(n => document.getElementById("tema").getAttribute("aria-checked") === n && getComputedStyle(document.getElementById("apagon")).display === "none", n, { timeout: 5000 }); return est(); };
  assert.deepEqual(await est(), { v: "auto", g: "auto", n: "false", a: "none" }); if (F) await p.screenshot({ path: `${F}/${app}-dia.png` });
  const caja = await p.locator("#tema").boundingBox(); assert.ok(caja.x + caja.width <= 390 && caja.x > 0, "se sale de la pantalla"); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "ensancha la página");
  await p.click("#tema"); if (F) for (let i = 0; i < 6; i++) { await p.screenshot({ path: `${F}/${app}-m${i}.png` }); }
  let e = await fin("true"); assert.deepEqual([e.v, e.g], ["dark", "dark"], "tocar: noche a mano"); if (F) await p.screenshot({ path: `${F}/${app}-noche.png` });
  await p.reload(); await p.waitForSelector("#tema.ecl .bo"); e = await est(); assert.deepEqual([e.v, e.n], ["dark", "true"], "se acuerda al recargar");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(200); e = await est(); assert.equal(e.g, "auto", "lo elegido vence cuando cambia el celular"); assert.equal(e.n, "true");
  await p.emulateMedia({ colorScheme: "light" }); e = await fin("false"); assert.deepEqual([e.v, e.g], ["auto", "auto"], "sin tocar, sigue al celular en vivo");
  // Ida y vuelta rápida del iPhone al salir y volver: el botón no puede quedar en la luna con la pantalla en claro
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(150); await p.emulateMedia({ colorScheme: "light" }); await p.waitForTimeout(1500);
  assert.deepEqual(await p.evaluate(() => [document.getElementById("tema").getAttribute("aria-checked"), new DOMMatrix(document.querySelector("#tema .bo").style.transform).e]), ["false", 0], "cambio de modo a medias");
  await p.click("#tema"); await fin("true"); await p.click("#tema"); e = await fin("false"); assert.deepEqual([e.v, e.g], ["auto", "auto"], "volver a lo del celular lo deja en automático");
  const y = caja.y + caja.height / 2; await p.mouse.move(caja.x + 18, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(caja.x + 18 + i * 4, y); if (F) await p.screenshot({ path: `${F}/${app}-a${i}.png` }); }; await p.mouse.up(); e = await fin("true"); assert.equal(e.g, "dark", "arrastrar");
  await p.mouse.move(caja.x + 50, y); await p.mouse.down(); await p.mouse.move(caja.x + 44, y); await p.mouse.move(caja.x + 43, y); await p.mouse.up(); e = await fin("true"); assert.equal(e.g, "dark", "si no llega a la mitad, vuelve"); assert.deepEqual(err, []); console.log("✓ " + app); await c.close();
}
await nav.close(); web.close();
