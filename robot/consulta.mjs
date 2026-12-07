// Consulta puntual: historial de jugadores en LudoProps para revisar apuestas pasadas.
// PEDIDO: [["Kevin Durant","pts",14.5], ...]   HASTA: "2026-12-06" (no cuenta partidos desde esa fecha)
import { navegador, URL_LP } from "./lib.mjs";

const pedido = JSON.parse(process.env.PEDIDO || "[]");
const HASTA = process.env.HASTA || "";
const { browser, page } = await navegador();
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const ids = {};
const fechaISO = t => { const m = String(t).match(/(\d{1,2})\/(\d{1,2})\/(\d{2})/); return m ? `20${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""; };
try {
  await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("#buscar", { timeout: 60000 });
  for (const [nombre, prop, linea] of pedido) {
    try {
      if (!ids[nombre]) {
        await page.fill("#buscar", "");
        await page.type("#buscar", nombre.split(" ").slice(-1)[0], { delay: 40 });
        await page.waitForSelector("#sugerencias:not([hidden]) li", { timeout: 10000 });
        const opc = await page.$$eval("#sugerencias li", ls => ls.map(l => ({ t: l.textContent.trim(), h: (l.querySelector("a") || l).getAttribute("href") || l.getAttribute("data-j") || l.getAttribute("data-id") || "", html: l.outerHTML.slice(0, 300) })));
        const o = opc.find(x => norm(x.t).includes(norm(nombre))) || opc.find(x => norm(x.t).includes(norm(nombre).split(" ").slice(-1)[0])) || opc[0];
        let id = (String(o.h).match(/j=(\d+)/) || String(o.html).match(/(\d{5,8})/) || [])[1];
        if (!id) { await page.click("#sugerencias li"); await page.waitForTimeout(2500); id = (await page.evaluate(() => location.hash)).match(/j=(\d+)/)?.[1]; }
        ids[nombre] = id;
        await page.fill("#buscar", "");
      }
      const id = ids[nombre];
      await page.evaluate(h => { location.hash = h; }, `#j=${id}&prop=${prop}&linea=${linea}&rango=50`);
      await page.waitForTimeout(3500);
      const r = await page.evaluate(() => {
        const cols = s => [...document.querySelectorAll(s + " g.col")].map(g => g.getAttribute("aria-label") || "");
        const tx = id => (document.getElementById(id) || {}).textContent?.replace(/\s+/g, " ").trim() || "";
        return { nombre: tx("nombre"), graf: cols("#grafico"), mins: cols("#min-hist"), acierto: tx("acierto"), defensa: tx("defensa"), decl: tx("decl-cuerpo").slice(0, 400) };
      });
      const parse = a => a.map(x => { const m = x.match(/^(\S+)\s+(.*?):\s*([\d.,]+)/); return m ? { f: fechaISO(m[1]), riv: m[2], v: parseFloat(m[3].replace(",", ".")) } : null; }).filter(Boolean);
      const G = parse(r.graf), M = parse(r.mins);
      const antes = G.filter(x => !HASTA || x.f < HASTA), dia = G.find(x => x.f === HASTA);
      const pct = (arr) => arr.length ? Math.round(100 * arr.filter(x => x.v > linea).length / arr.length) : null;
      const ult = n => antes.slice(-n);
      const minAntes = M.filter(x => !HASTA || x.f < HASTA).slice(-10);
      console.log("RES " + JSON.stringify({ jugador: r.nombre || nombre, prop, linea, ult5: pct(ult(5)), ult10: pct(ult(10)), ult20: pct(ult(20)), n: antes.length, todo: pct(antes), min10: minAntes.length ? +(minAntes.reduce((a, b) => a + b.v, 0) / minAntes.length).toFixed(1) : null, valores10: ult(10).map(x => x.v), ese_dia: dia ? dia.v : null, defensa: r.defensa }));
    } catch (e) { console.log("RES " + JSON.stringify({ jugador: nombre, prop, linea, error: e.message.slice(0, 120) })); }
  }
} finally { await browser.close(); }
