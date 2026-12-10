// Lee LudoProps como lo harías vos: todas las líneas del día + fichas de los mejores candidatos.
import { LP, gistId, escribir, guardarConfig, navegador, URL_LP } from "./lib.mjs";
import { extraer } from "./extract.mjs";

const FICHAS = +(process.env.FICHAS || 40);

async function clic(page, sel) {
  const b = await page.$(sel);
  if (b) { await b.click().catch(() => {}); await page.waitForTimeout(1500); return true; }
  return false;
}

const id = await gistId();
console.log("Gist de datos:", id);
if (guardarConfig(id)) console.log("config.js actualizado");

const { browser, page } = await navegador();
try {
  page.on("console", m => { const t = m.text(); if (t.startsWith("[LP]")) console.log(t); });
  // Lectura completa con límite de tiempo; si se traba (jornadas enormes), plan B más liviano
  const leer1 = async (opts, etiqueta) => {
    console.log(etiqueta, JSON.stringify(opts));
    await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
    await clic(page, '#mercados button[data-m="todos"]');
    await clic(page, '#tablero-n button[data-n="20"]');
    await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 30000 });
    let t; const corte = new Promise((_, no) => { t = setTimeout(() => no(new Error("tardó demasiado")), opts.LIMITE + 120000); });
    try { return await Promise.race([page.evaluate(extraer, opts), corte]); } finally { clearTimeout(t); }
  };
  let res;
  try { res = await leer1({ FICHAS, LIMITE: 420000, MAXLINEAS: 3000 }, "Lectura completa"); }
  catch (e) {
    console.log("⚠️ La lectura completa falló (" + e.message + "). Plan B: menos líneas y fichas.");
    await page.goto("about:blank").catch(() => {});
    res = await leer1({ FICHAS: 12, LIMITE: 200000, MAXLINEAS: 1500 }, "Plan B");
  }

  const hoyArt = LP.artParts().fecha;
  /* La fecha sale del título de LudoProps ("Lunes, 7 de diciembre"), no del reloj: a la madrugada todavía muestra la jornada anterior */
  const MES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
  const mt = String(res.titulo || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/(\d{1,2}) de ([a-z]+)/);
  let fecha = hoyArt;
  if (mt && MES[mt[2]]) { const y = +hoyArt.slice(0, 4), m = MES[mt[2]], yy = m == 12 && hoyArt.slice(5, 7) == "01" ? y - 1 : m == 1 && hoyArt.slice(5, 7) == "12" ? y + 1 : y;
    fecha = yy + "-" + String(m).padStart(2, "0") + "-" + String(+mt[1]).padStart(2, "0"); }
  if (fecha !== hoyArt) console.log("Ojo: LudoProps muestra", res.titulo, "→ guardo la jornada", fecha);
  const cs = LP.casaSet(res.r);
  let r = res.r.filter(p => LP.isCasa(p, cs, "todas"));
  const data = { ...res, r, fecha, ts: Date.now() };
  let txt = JSON.stringify(data);
  // Si queda muy pesado, saca las líneas con peor acierto (no sirven para apostar igual)
  for (const piso of [30, 40, 50]) {
    if (txt.length < 900000) break;
    data.r = data.r.filter(p => p.u >= piso || p.cb || p.c3);
    txt = JSON.stringify(data);
  }
  await escribir(id, { "data.json": data });
  const R = LP.expandir(data.r), cs2 = LP.casaSet(R), AN = LP.clasificar(R, "todas"), en = R.map(p => LP.isCasa(p, cs2, "todas"));
  const ok = AN.filter((a, i) => a.k === "ok" && en[i]).length;
  // Diagnóstico: qué frena a las que están cerca de ✅
  const cerca = AN.filter((a, i) => en[i] && a.k !== "ok" && a.cons >= 65), motivos = {};
  cerca.forEach(a => a.no.forEach(m => { const k = m.replace(/[\d.,]+%?/g, "#").replace(/\s*\(.*\)/, ""); motivos[k] = (motivos[k] || 0) + 1; }));
  console.log("Cerca de ✅ (consistencia 65+):", cerca.length, JSON.stringify(Object.entries(motivos).sort((a, b) => b[1] - a[1]).slice(0, 12)));
  const unico = AN.map((a, i) => ({ a, i })).filter(x => en[x.i] && x.a.k !== "ok" && x.a.no.length === 1).map(x => x.a.no[0].replace(/[\d.,]+%?/g, "#").replace(/\s*\(.*\)/, "")), u1 = {};
  unico.forEach(k => u1[k] = (u1[k] || 0) + 1);
  console.log("Les falta UNA sola condición:", unico.length, JSON.stringify(u1));
  console.log(`💎 top: ${AN.filter((a, i) => a.top && en[i]).length}`);
  console.log(`Listo ${fecha}: ${res.r.length} líneas leídas, ${data.r.length} guardadas, ${Object.keys(data.f).length} fichas, ${data.g.length} partidos, ${ok} jugables. Tamaño ${Math.round(txt.length / 1024)} KB`);
} finally {
  await browser.close();
}
