// 👕 Qué camiseta usa cada equipo en cada partido: LockerVision, el calendario oficial de uniformes de la NBA (público).
// Lee la portada una vez por día y guarda en camisetas.json: {ts, img:{archivo:[fondo,número]}, d:{"AAAA-MM-DD|EQ":[fondo,número,edición]}}
import { gistId, leer, escribir, navegador, LP } from "./lib.mjs";
const MES = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const TRI = { PHO: "PHX", BRK: "BKN", CHO: "CHA", NOH: "NOP", UTH: "UTA", GS: "GSW", SA: "SAS", NY: "NYK", NO: "NOP" };

const id = await gistId(), A = (await leer(id, "camisetas.json")) || {}; A.d = A.d || {}; if (A.v !== 2) { A.img = {}; A.v = 2; } A.img = A.img || {};
const hoy = new Date(Date.now() - 9 * 3600e3).toISOString().slice(0, 10); // jornada: la madrugada cuenta como el día anterior
if (Date.now() - (A.ts || 0) < 20 * 3600e3 && !process.env.FORZAR) { console.log("Camisetas: ya leídas hoy"); process.exit(0); }
let browser;
try {
  const nav = await navegador(); browser = nav.browser; const page = nav.page;
  await page.goto("https://lockervision.nba.com/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector('.cardRoot img[alt*="Edition"]', { timeout: 45000 }); await page.waitForTimeout(4000);
  const T = await page.evaluate(() => [...document.querySelectorAll(".cardRoot")].map(c => ({ t: c.innerText, i: [...c.querySelectorAll('img[alt*="Edition"]')].map(x => x.src) })));
  let n = 0;
  for (const c of T) {
    const m = c.t.match(/([A-Z]{3})[A-Z]*\s+(\d{1,2}),\s*(\d{4})/); if (!m || !MES[m[1]] || c.i.length !== 2) continue;
    const f = `${m[3]}-${String(MES[m[1]]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    for (const u of c.i) {
      const a = decodeURIComponent(u).split("/").pop(), k = a.match(/^([A-Z]{2,3})_([A-Z0-9]+)/); if (!k) continue;
      const eq = TRI[k[1]] || k[1]; if (!LP.COL[eq]) { console.log("Camisetas: equipo desconocido", a); continue; }
      const clave = u.replace(/^.*\/uniform\//, "").replace(/^.*\//, "") + "|" + (u.match(/\/(20\d\d)\//) || [])[1];
      if (!A.img[clave]) { const px = await pixeles(nav.page.context(), u); if (px) A.img[clave] = LP.colorCamiseta(px); }
      if (A.img[clave]) { A.d[f + "|" + eq] = [...A.img[clave], k[2]]; n++; }
    }
  }
  const lim = new Date(Date.now() - 12 * 86400e3).toISOString().slice(0, 10); for (const k of Object.keys(A.d)) if (k.slice(0, 10) < lim) delete A.d[k];
  if (n) { A.ts = Date.now(); await escribir(id, { "camisetas.json": A }); }
  console.log(`Camisetas: ${n / 2} partidos leídos (hoy ${hoy})`); for (const [k, v] of Object.entries(A.d)) console.log(" ", k, v.map(x => x || 'equipo').join(" "));
} catch (e) { console.log("Camisetas: no pude leer, quedan las de antes.", e.message); }
finally { if (browser) await browser.close(); }

// Colores del pecho de la foto (zona de la camiseta), como lista [r,g,b]
async function pixeles(ctx, u) {
  const p = await ctx.newPage();
  try { await p.goto(u, { timeout: 30000 });
    return await p.evaluate(() => { const i = document.images[0], k = document.createElement("canvas"), W = k.width = 152, H = k.height = 190, g = k.getContext("2d"); g.drawImage(i, 0, 0, W, H);
      const o = []; for (let y = Math.round(H * .34); y < H * .56; y++) for (let x = Math.round(W * .38); x < W * .54; x++) o.push([...g.getImageData(x, y, 1, 1).data].slice(0, 3)); return o; });
  } catch (e) { return null; } finally { await p.close(); }
}
