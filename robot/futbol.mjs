// Robot de fútbol: lee la API de LudoProps Fútbol y guarda futbol.json en el gist de datos.
// Primero intenta con pedidos directos (rápido). Si LudoProps lo bloquea, sale con código 42
// y el workflow lo vuelve a correr con NAVEGADOR=1 (Chromium de Playwright, como el robot de NBA).
import "../docs/comun.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gistId, escribir, leer, borrar, navegador, COMUN } from "./lib.mjs";
import { recolectar, cuidar } from "./futbol-core.mjs";
import { completarB365 } from "./oddsapi.mjs";

// La misma lógica que usa la web (para elegir qué tickets reservar en Betano)
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
new Function(fs.readFileSync(path.join(RAIZ, "docs", "futbol", "logic.js"), "utf8"))();
const FB = globalThis.FB;
const REGION = process.env.BETANO_REGION || "pba";
const MAX_RESERVAS = +(process.env.MAX_RESERVAS || 10);

const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const FECHA = process.env.FECHA || "";              // AAAA-MM-DD: lee un día que viene (Próximos días) en vez de hoy
const MAX = +(process.env.MAX_PARTIDOS || (FECHA ? 30 : 45));
const ULTIMOS = +(process.env.ULTIMOS || 60);
const LIMITE = 950000; // bytes: el gist se lee mejor por debajo de ~1 MB
const dormir = ms => new Promise(r => setTimeout(r, ms));

async function conFetch() {
  return async ruta => {
    let ultimo = "";
    for (let i = 0; i < 3; i++) {
      try {
        const r = await COMUN.pedir(URL_FUTBOL + "api/" + ruta, { ms: 20000, intentos: 1, headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "es-AR,es;q=0.9", Referer: URL_FUTBOL } });
        if (r.ok) return await r.json();
        if (r.status === 403 || r.status === 429 || r.status === 503) { const e = new Error("LudoProps bloqueó el pedido directo (" + r.status + ")"); e.bloqueado = true; throw e; }
        ultimo = "HTTP " + r.status;
      } catch (e) { if (e.bloqueado) throw e; ultimo = e.message; }
      await dormir(1500 * (i + 1));
    }
    throw new Error("Sin respuesta de " + ruta.split("?")[0] + ": " + ultimo);
  };
}

async function conNavegador() {
  const { browser, page } = await navegador();
  await page.goto(URL_FUTBOL, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(3000);
  const get = ruta => page.evaluate(async r => {
    const x = await fetch("api/" + r, { cache: "no-store" });
    if (!x.ok) throw new Error("HTTP " + x.status);
    return x.json();
  }, ruta);
  return { get, cerrar: () => browser.close() };
}

// Reserva en Betano (vía LudoProps) los tickets y las mejores simples: devuelve el link con el ticket armado
// y la cuota real que Betano le pone al Crear Apuesta. Los identificadores de Betano no se guardan.
async function reservarBetano(data, get) {
  const limpio = JSON.parse(JSON.stringify(data, (k, v) => k === "_sel" ? undefined : v));
  // Calibración con todo: auditoría + todas las patas cerradas de los tickets registrados (retroactivo)
  let cal = {}; try { const gid = await gistId(), [au, rg] = await Promise.all([leer(gid, "auditoria.json"), leer(gid, "reg.json").catch(() => null)]);
    const legs = Object.values((rg && rg.r) || {}).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
    cal = FB.calibracion(au, legs).f; } catch (e) { console.log("reservarBetano:", e && e.message) }
  const A = FB.analizar(limpio, {}, cal);
  if (!A) return {};
  const porId = Object.fromEntries(data.partidos.map(p => [p.id, p]));
  const objetivos = [...A.tickets.map(t => t.patas), ...(A.comb || []).map(t => t.patas), ...(A.techo || []).map(t => t.patas), ...A.picks.slice(0, MAX_RESERVAS).map(e => [e])];
  const bk = {};
  let ok = 0, sinBetano = 0, errores = 0; const motivos = [];
  for (const patas of objetivos) {
    // Cada pata con el evento de Betano de su propio partido (los tickets Techo de arqueros cruzan partidos)
    const sels = patas.map(e => { const p = porId[e.p.id], ev = p && p.casas && p.casas.betano && p.casas.betano.ev, x = p && p._sel && p._sel[e.s + "|" + e.L + "|" + e.j.id]; return ev && x ? ev + ":" + x : null; });
    if (sels.some(x => !x)) { sinBetano++; continue; }
    const clave = FB.claveBk(patas);
    if (bk[clave]) continue;
    const ruta = `apuesta?patas=${encodeURIComponent(sels.join(","))}&region=${REGION}`;
    for (let intento = 0; intento < 3; intento++) {
      try {
        const r = await get(ruta);
        if (r && r.url && !(r.errores || []).length) { bk[clave] = { u: r.url, c: r.total ? Math.round(r.total * 100) / 100 : null, ts: Date.now() }; ok++; }
        else { errores++; motivos.push(JSON.stringify((r && (r.errores || r.error)) || r).slice(0, 140)); }
        break;
      } catch (e) {
        // Betano/LudoProps frena si vamos rápido: espero y reintento
        if (intento < 2) { await dormir(7000 * (intento + 1)); continue; }
        errores++; motivos.push(e.message);
      }
    }
    await dormir(1500);
  }
  console.log(`Betano ${REGION}: ${ok} tickets armados, ${sinBetano} sin todas las líneas en Betano, ${errores} con error.`);
  if (motivos.length) console.log("Motivos de error (primeros):", [...new Set(motivos)].slice(0, 4).join(" | "));
  return bk;
}

function achicar(data) {
  let txt = JSON.stringify(data);
  const pasos = [
    // 1) Series a 40 partidos (el "total" pasa a ser los últimos 40)
    d => { d.ultimos = 40; d.partidos.forEach(p => { p.eq.forEach(e => { e.loc = e.loc.slice(0, 40); if (e.c) e.c = e.c.slice(0, 12); }); p.j.forEach(j => {
      for (const k of Object.keys(j.s)) j.s[k] = j.s[k].slice(0, 40);
      for (const k of Object.keys(j.v)) j.v[k] = j.v[k].slice(0, 40);
      j.min = j.min.slice(0, 80); j.ti = j.ti.slice(0, 40);
    }); }); },
    // 2) Sin la serie "sin Suplente+" fuera de remates y atajadas
    d => { d.vParcial = 1; d.partidos.forEach(p => p.j.forEach(j => { for (const k of Object.keys(j.v)) if (k !== "remates") delete j.v[k]; })); },
    // 3) Sin los habituales que no figuran en el XI
    d => d.partidos.forEach(p => { const ids = new Set(p.j.filter(j => j.tit).map(j => String(j.id))); p.j = p.j.filter(j => j.tit); for (const k of Object.keys(p.q)) for (const pid of Object.keys(p.q[k])) if (!ids.has(pid)) delete p.q[k][pid]; }),
    // 4) Menos partidos (los de ligas menores quedan al final de la lista)
    d => { while (JSON.stringify(d).length > LIMITE && d.partidos.length > 10) { d.partidos.pop(); d.saltados++; } }
  ];
  for (const paso of pasos) {
    if (txt.length <= LIMITE) break;
    paso(data);
    txt = JSON.stringify(data);
  }
  return txt;
}

const modoNavegador = process.env.NAVEGADOR === "1";
let get, cerrar = async () => {};
if (modoNavegador) { ({ get, cerrar } = await conNavegador()); console.log("Modo navegador (Chromium)"); }
else get = await conFetch();

try {
  const t0 = Date.now();
  let pedidos = 0;
  const contar = async r => { pedidos++; return get(r); };
  let data;
  try {
    data = await recolectar(contar, { fecha: FECHA || undefined, maxPartidos: MAX, ultimos: ULTIMOS, pausa: modoNavegador ? 80 : 150, log: (...a) => console.log(...a) });
  } catch (e) {
    if (e.bloqueado && !modoNavegador) { console.log(e.message, "→ pruebo con el navegador"); process.exit(42); }
    throw e;
  }
  if (!FECHA) { // antes de gastar pedidos de cuotas: ¿esta lectura sirve para reemplazar a la que está?
    const R = cuidar(data, await leer(await gistId(), "futbol.json").catch(() => null)); if (!R.ok) throw new Error(R.por + ": dejo lo que estaba guardado.");
    if (R.por) console.log("⚠️ " + R.por); data = R.data;
  }
  if (!data.partidos.length) {
    // Si había partidos y no pude leer ninguno, no piso los datos buenos del gist
    if (data.pendientes) throw new Error(`Había ${data.pendientes} partidos y no pude leer ninguno: dejo el gist como estaba.`);
    console.log("No hay partidos pendientes para leer ahora.");
  }
  await completarB365(data); // cuotas de bet365 de Odds-API (props que LudoProps no trae o trae tarde, como atajadas)
  try { data.bk = await reservarBetano(data, contar); data.bkRegion = REGION; }
  catch (e) { console.log("No pude reservar en Betano:", e.message); data.bk = {}; }
  data.partidos.forEach(p => { delete p._sel; });
  const crudo = JSON.stringify(data).length;
  const txt = achicar(data);
  const id = await gistId();
  if (FECHA) {
    // Próximos días: archivo aparte, sin foto ni nada más
    if (!data.partidos.length) { console.log(`Sin partidos para el ${FECHA}.`); process.exit(0); }
    data.futuro = true;
    await escribir(id, { [`futuro-${FECHA}.json`]: data });
    console.log(`Listo ${FECHA} (próximos días): ${data.partidos.length} partidos, ${data.partidos.filter(p => Object.keys(p.q).length).length} con cuotas, ${Math.round(txt.length / 1024)} KB.`);
    process.exit(0);
  }
  await escribir(id, { "futbol.json": data });
  // Foto del día para la auditoría: guardo la lectura con más partidos con cuotas (las de la tarde
  // ya no traen los partidos que empezaron). Se conservan 3 días.
  try {
    const conQ = data.partidos.filter(p => Object.keys(p.q || {}).length).length, nota = conQ * 1000 + data.partidos.length;
    const F = (await leer(id, "fotos.json")) || {};
    if (data.fecha && data.partidos.length && (!F[data.fecha] || nota > F[data.fecha])) {
      F[data.fecha] = nota;
      const viejas = Object.keys(F).sort().slice(0, -3);
      viejas.forEach(f => delete F[f]);
      await escribir(id, { ["foto-" + data.fecha + ".json"]: data, "fotos.json": F });
      await borrar(id, viejas.map(f => "foto-" + f + ".json")).catch(() => {});
      console.log(`Foto del ${data.fecha} actualizada (${conQ} partidos con cuotas).`);
    }
  } catch (e) { console.log("No pude guardar la foto del día:", e.message); }
  const conCuotas = data.partidos.filter(p => Object.keys(p.q).length).length;
  console.log(`Listo ${data.fecha}: ${data.partidos.length} partidos (${conCuotas} con cuotas), ${pedidos} pedidos en ${Math.round((Date.now() - t0) / 1000)} s, ${Math.round(crudo / 1024)} KB leídos → ${Math.round(txt.length / 1024)} KB guardados (series de ${data.ultimos}).`);
} finally {
  await cerrar();
}
