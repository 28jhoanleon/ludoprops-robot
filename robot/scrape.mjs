// Lee LudoProps como lo harías vos: todas las líneas del día + fichas de los mejores candidatos.
import { LP, gistId, escribir, leer, guardarConfig, navegador, URL_LP, calibrar } from "./lib.mjs";
import { extraer, fichas, leerDif, leerCuarto, leerPartidos } from "./extract.mjs";
import { minutos } from "./minutos.mjs";

const FICHAS = +(process.env.FICHAS || 40);

async function clic(page, sel) {
  const b = await page.$(sel);
  if (b) { await b.click().catch(() => {}); await page.waitForTimeout(1500); return true; }
  return false;
}

const id = await gistId();
await calibrar(id);
console.log("Gist de datos:", id);
if (guardarConfig(id)) console.log("config.js actualizado");

let { browser, page } = await navegador();
try {
  const fwd = pg => pg.on("console", m => { const t = m.text(); if (t.startsWith("[LP]")) console.log(t); });
  fwd(page);
  // Etapa 1: todas las líneas (sin fichas: con jornadas grandes la tabla pesa mucho)
  const abrir = async (pg, todo) => {
    await pg.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
    await pg.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
    if (todo) { await clic(pg, '#mercados button[data-m="todos"]'); await clic(pg, '#tablero-n button[data-n="20"]'); await pg.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 30000 }); }
  };
  const conCorte = (pr, ms) => { let t; return Promise.race([pr, new Promise((_, no) => { t = setTimeout(() => no(new Error("tardó demasiado")), ms); })]).finally(() => clearTimeout(t)); };
  let res;
  // 1800 líneas alcanza para todos los mercados con cuota y no satura el navegador en jornadas de 10+ partidos
  const intentos = [{ FICHAS: 0, LIMITE: 240000, MAXLINEAS: 1800 }, { FICHAS: 0, LIMITE: 200000, MAXLINEAS: 1200 }];
  for (let k = 0; k < intentos.length && !res && !process.env.SOLO_UNDERS; k++) {
    try { if (k) { await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page); }
      await abrir(page, true); res = await conCorte(page.evaluate(extraer, intentos[k]), intentos[k].LIMITE + 60000);
      if (!k && res && !LP.sana(res.r)) { const n = res.r.length; res = null; throw new Error(`solo ${n} líneas, casi ninguna firme`); } }
    catch (e) { console.log(`⚠️ Lectura de líneas falló (intento ${k + 1}: ${e.message}).`); }
  }
  /* Etapa 1b: ⬇️ unders. La tabla carga de mayor a menor %, así que las líneas que casi nunca se superan quedan afuera: las leo ordenando al revés */
  if (process.env.SOLO_UNDERS) res = res || { r: [], g: [], f: {} };
  try {
    await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page);
    await abrir(page, true);
    const ru = await conCorte(page.evaluate(extraer, { FICHAS: 0, LIMITE: 150000, MAXLINEAS: 700, ASC: 1 }), 210000);
    const ya = new Set(res.r.map(p => p.n + "|" + p.pk + "|" + p.l)), bajo = ru.r.filter(p => p.u <= 35 && !ya.has(p.n + "|" + p.pk + "|" + p.l));
    res.r.push(...bajo);
    console.log(`⬇️ Unders: ${ru.r.length} filas leídas al revés, ${bajo.length} líneas nuevas con 35% o menos. Ej: ` + bajo.slice(0, 8).map(p => p.n + " " + p.pk + " " + p.l + " u" + p.u + " t" + p.t).join(" | "));
  } catch (e) { console.log("⚠️ Unders no disponibles (" + e.message + ")."); }
  if (process.env.SOLO_UNDERS) { console.log("Solo prueba de unders: no guardo nada."); process.exit(0); }
  if (!res) {
    // LudoProps caído: si anoche dejé leída la jornada de hoy, la publico para que la app, el vivo y los tickets sigan con el día correcto
    try { const v = await leer(id, "data.json"), m = await leer(id, "manana.json"), hoyJ = LP.artParts(new Date(Date.now() - 6 * 36e5)).fecha;
      if (m && m.r && m.r.length && m.fecha === hoyJ && (!v || v.fecha < m.fecha)) { await escribir(id, { "data.json": { fecha: m.fecha, ts: m.ts, g: m.g, r: m.r.map(p => ({ ...p, al: undefined })), f: {}, un: 20, prov: 1 } }); console.log("📅 Publico lo leído anoche para hoy:", m.fecha, m.r.length, "líneas,", m.g.length, "partidos"); }
    } catch (e) { console.log("No pude usar lo de anoche: " + e.message); }
    throw new Error("No pude leer LudoProps en ningún intento"); }
  // Etapa 2: fichas en una página nueva y liviana
  try {
    await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page);
    await abrir(page, false);
    res.f = await conCorte(page.evaluate(fichas, { lista: res.cand || [], FICHAS, LIMITE: 300000 }), 400000);
  } catch (e) { console.log("⚠️ Fichas incompletas (" + e.message + "). Sigo sin ellas."); res.f = res.f || {}; }
  delete res.cand;
  // Etapa 3: cuotas de las tres casas ("Diferencias") y 1º cuarto con más y menos. Si falla, sigo con lo demás
  for (let k = 0; k < 2 && !res.q1; k++) try {
    await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page);
    await abrir(page, false); await page.waitForTimeout(1500);
    const pares = new Set(res.g.map(g => g[0] + " @ " + g[1]).concat(res.g.map(g => g[1] + " @ " + g[0])));
    const dif = await conCorte(page.evaluate(leerDif), 120000); res.dif = dif.filter(x => pares.has(x[7])).map(x => x.slice(0, 7));
    res.q1 = await conCorte(page.evaluate(leerCuarto), 60000);
    console.log(`🏠 Cuotas por casa: ${dif.length} líneas (${res.dif.length} de hoy, ${res.dif.filter(x => x[5]).length} con bet365) · 1º cuarto: ${res.q1.length} (${res.q1.filter(x => x.u).length} menos)`);
  } catch (e) { console.log("⚠️ Diferencias / 1º cuarto no disponibles (" + e.message + ")."); }
  // Cada bloque de cuotas lleva su propia hora. Si se reusa la lectura anterior, conserva la de esa lectura: la app avisa que es vieja
  if (res.dif) res.difTs = Date.now(); if (res.q1) res.q1Ts = Date.now();
  if (!res.q1 || !res.dif) try { const v = await leer(id, "data.json"); if (v && v.g && res.g[0] && v.g[0] && v.g[0][3] === res.g[0][3]) {
    if (!res.dif && v.dif) { res.dif = v.dif; res.difTs = v.difTs || v.ts; } if (!res.q1 && v.q1) { res.q1 = v.q1; res.q1Ts = v.q1Ts || v.ts; } console.log("🏠 Uso las cuotas de la lectura anterior de hoy, con su hora"); } } catch (e) { console.log("Cuotas anteriores no disponibles:", e.message); }
  // Etapa 4: página de cada partido ("Armar apuesta" y quién sube con las bajas)
  try {
    const xh = LP.artParts(), pend = res.g.filter(g => g[3] && /^\d{1,2}:\d{2}$/.test(g[2]));
    if (pend.length) { await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page); await abrir(page, false); await page.waitForTimeout(1500);
      const x = await conCorte(page.evaluate(leerPartidos, { lista: pend, LIMITE: 270000 }), 330000); res.arm = x.arm; res.sin = x.sin; }
    console.log(`🤖 Armar apuesta: ${(res.arm || []).length} líneas (${(res.arm || []).filter(x => x.u).length} menos) · 🚑 proyecciones con bajas: ${(res.sin || []).length} en ${pend.length} partidos`);
  } catch (e) { console.log("⚠️ Páginas de partido no disponibles (" + e.message + ")."); }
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
  const nov = (await leer(id, "nov.json").catch(() => null)) || {}, NOV = nov.fecha === fecha ? nov.e || {} : {}; // noticias de hoy (previa.mjs)
  /* ⚠️ Quién vuelve de lesión o viene con minutos recortados (ESPN). Solo se guardan los que tienen aviso */
  const mx = {}; let sx = {};
  try {
    const todo = await Promise.race([minutos(r, console.log, Object.keys(NOV).filter(n => NOV[n].k === "out")), new Promise((_, j) => setTimeout(() => j(new Error("tardó más de 120 s")), 120000))]);
    for (const [n, v] of Object.entries(todo)) if (LP.avisoMin({ mx: v })) mx[n] = v;
    sx = todo.__sx || {};
    console.log("⚠️ Minutos/lesión:", Object.entries(mx).map(([n, v]) => n + " " + JSON.stringify(v)).join(" | ") || "nadie");
  } catch (e) { console.log("Minutos ESPN no disponible (" + e.message + "). Sigo sin ese dato."); }
  const data = { ...res, r, fecha, ts: Date.now(), mx, sx };
  { const c = LP.aplicaNov(data, NOV); if (c.length) console.log("📣 Noticias aplicadas a " + c.length + " jugadores"); }
  let txt = JSON.stringify(data);
  // Si queda muy pesado, saca las líneas con peor acierto (no sirven para apostar igual)
  // Los gists cortan los archivos de más de 1 MB: si pasa de ~880 KB la web no lo puede leer. Recorto de a poco lo que menos sirve.
  const esUnder = p => p.u <= 30 && p.t <= 35 && p.tn >= 10;
  const q1 = p => /^1q_/.test(p.pk) && p.u >= 45; // el 1º cuarto no tiene cuotas en LudoProps: sin esto, el recorte por tamaño lo borraba casi todo
  data.r = data.r.filter(p => p.u > 30 || esUnder(p) || q1(p) || p.cb || p.c3);
  txt = JSON.stringify(data);
  for (const piso of [35, 40, 45, 50, 55, 60]) {
    if (txt.length < 880000) break;
    data.r = data.r.filter(p => p.u >= piso || esUnder(p) || q1(p) || p.cb || p.c3);
    txt = JSON.stringify(data);
  }
  for (const tope of [20, 15, 10]) { if (txt.length < 880000) break; data.r = data.r.filter(p => !(p.u <= 30) || p.u <= tope || q1(p) || p.cb || p.c3); txt = JSON.stringify(data); }
  while (txt.length >= 880000 && data.r.length > 500) { data.r.sort((a, b) => ((b.cb || b.c3 || q1(b)) ? 1 : 0) - ((a.cb || a.c3 || q1(a)) ? 1 : 0) || b.u - a.u); data.r = data.r.slice(0, Math.floor(data.r.length * .93)); txt = JSON.stringify(data); }
  /* Nunca pisar una jornada buena con una lectura vacía (LudoProps a veces responde sin la tabla) */
  if (data.r.length < 100) {
    let prev = null; try { prev = await leer(id, "data.json"); } catch (e) { console.log("No pude leer lo guardado:", e.message); }
    if (prev && prev.r && prev.r.length > data.r.length && prev.fecha === fecha) {
      console.log(`⚠️ Leí solo ${data.r.length} líneas y ya hay ${prev.r.length} guardadas de ${fecha}: no piso nada.`);
      process.exitCode = 1; throw new Error("lectura vacía");
    }
  }
  /* 23/12: LudoProps devolvió solo las líneas de 30% o menos y se pisaron las buenas. Si faltan las firmes, me quedo con las que ya tenía de hoy */
  if (!LP.sana(data.r)) {
    const prev = await leer(id, "data.json").catch(() => null);
    if (prev && prev.fecha === fecha && LP.sana(prev.r)) { data.r = LP.juntarLineas(prev.r, data.r); data.ts = prev.ts; if (!(data.dif || []).length) { data.dif = prev.dif; data.difTs = prev.difTs || prev.ts; } txt = JSON.stringify(data);
      if (txt.length > 900000) { data.r = prev.r; txt = JSON.stringify(data); }
      console.log(`⚠️ La lectura vino sin líneas firmes: conservo las ${prev.r.length} de antes.`); }
  }
  await escribir(id, { "data.json": data });
  // Etapa 5: la jornada de mañana, para tener las combinadas armadas con tiempo (Betano publica un día antes). Solo líneas firmes: archivo chico
  if (+LP.artParts().h >= 17 || +LP.artParts().h < 2) try {
    const man = new Date(Date.parse(fecha + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
    await browser.close().catch(() => {}); ({ browser, page } = await navegador()); fwd(page);
    await page.goto(URL_LP + "#d=" + man + "&v=lineas", { waitUntil: "domcontentloaded", timeout: 90000 }); await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 60000 });
    await clic(page, '#mercados button[data-m="todos"]'); await clic(page, '#tablero-n button[data-n="20"]'); await page.waitForTimeout(2500);
    const m = await conCorte(page.evaluate(extraer, { FICHAS: 0, LIMITE: 120000, MAXLINEAS: 900 }), 180000), dia = +((String(m.titulo).match(/(\d{1,2}) de/) || [])[1] || 0);
    if (dia === +man.slice(8)) { const rr = LP.expandir(m.r).filter(p => (p.cb > 1 || p.c3 > 1) && LP.crudo(p) >= .7).slice(0, 250); await escribir(id, { "manana.json": { fecha: man, ts: Date.now(), g: m.g, r: rr, n: m.r.length } }); console.log(`📅 Mañana ${man}: ${m.g.length} partidos, ${m.r.length} líneas leídas, ${rr.length} firmes`); }
    else console.log("📅 Mañana: LudoProps mostró", m.titulo, "→ no guardo nada");
  } catch (e) { console.log("📅 Mañana no disponible (" + e.message + ")."); }
  const R = LP.adjuntar(LP.expandir(data.r), data), cs2 = LP.casaSet(R), AN = LP.clasificar(R, "todas"), en = R.map(p => LP.isCasa(p, cs2, "todas"));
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
