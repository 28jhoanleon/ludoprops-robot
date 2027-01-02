// Robot de alineaciones de fútbol: cada 10 minutos mira los partidos que empiezan pronto
// y guarda en xi.json del gist si el XI pasó de probable a confirmado (y quién es titular).
// Si se confirma, avisa al iPhone qué jugadores con edge quedaron en el banco o pasaron a titular.
import "../docs/comun.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gistId, leer, escribir, avisar } from "./lib.mjs";
import { xiEspn, cruzar } from "./futbol-espn.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
new Function(fs.readFileSync(path.join(RAIZ, "docs", "futbol", "logic.js"), "utf8"))();
const FB = globalThis.FB;

const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const ANTES = 100 * 60000, DESPUES = 15 * 60000; // ventana: de 100 min antes a 15 min después del inicio
const ahora = Date.now();

async function get(ruta) {
  const r = await fetch(URL_FUTBOL + "api/" + ruta, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "es-AR,es;q=0.9", Referer: URL_FUTBOL } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

const id = await gistId();
const D = await leer(id, "futbol.json");
if (!D || D.v !== 2) { console.log("Todavía no hay futbol.json v2: nada que revisar."); process.exit(0); }
const XI = (await leer(id, "xi.json")) || {}, IG = (await leer(id, "xi-ig.json").catch(() => null)) || {};

// Borro lo de partidos de hace más de 2 días
for (const k of Object.keys(XI)) if (ahora - (XI[k].ts || 0) > 2 * 86400000) delete XI[k];

const enVentana = D.partidos.filter(p => { const t = new Date(p.hora).getTime(); return t - ahora <= ANTES && ahora - t <= DESPUES; });
if (!enVentana.length) { console.log("Ningún partido en los próximos 100 minutos."); process.exit(0); }

// Jugadores con edge (simples o tickets), para decidir qué vale la pena avisar
const A = FB.analizar(JSON.parse(JSON.stringify(D)), {});
const conEdge = new Set([...A.picks.map(e => e.p.id + "|" + e.j.id), ...A.tickets.flatMap(t => t.patas.map(e => e.p.id + "|" + e.j.id))]);

let cambios = 0;
for (const p of enVentana) {
  const prev = XI[p.id];
  if (prev && prev.xi === "confirmed" && (prev.tit || []).length >= 22) continue; // incompleto: se vuelve a leer
  let d;
  try { d = await get(`partido?id=${p.id}&stat=remates&linea=0.5&ultimos=5&supersub=1`); }
  catch (e) { console.log("No pude leer", p.id, e.message); continue; }
  // LudoProps usa "standard" para el XI oficial ya anunciado (verificado contra StatsHub): lo trato como confirmado
  const xiRaw = (d.partido && d.partido.xi) || null;
  let xi = xiRaw === "standard" ? "confirmed" : xiRaw, src = "ludoprops", extra = [];
  let tit = [], nom = {};
  (d.equipos || []).forEach((e, ie) => (e.jugadores || []).forEach(j => { if (j.titular) { tit.push(j.id); nom[j.id] = [j.nombre, j.posicion, ie]; } }));
  // Si LudoProps todavía no lo confirmó, pruebo con ESPN (suele publicar el XI oficial antes)
  if (xi !== "confirmed" || tit.length < 22) {
    try {
      const es = await xiEspn(p);
      if (!es) console.log(`  ${p.eq[0].n} vs ${p.eq[1].n}: ESPN no tiene este partido`);
      else if (!es.confirmado) console.log(`  ${es.nombre}: ESPN todavía sin XI (${es.local.length}/${es.visita.length} titulares)`);
      else {
        const eqs = d.equipos || [], porLado = [eqs.find(e => e.id === p.eq[0].id) || eqs[0], eqs.find(e => e.id === p.eq[1].id) || eqs[1]];
        const r = [cruzar(es.local, (porLado[0].jugadores || []).map(j => ({ id: j.id, nombre: j.nombre }))), cruzar(es.visita, (porLado[1].jugadores || []).map(j => ({ id: j.id, nombre: j.nombre })))];
        if (r[0].ids.length >= 9 && r[1].ids.length >= 9 && (xi !== "confirmed" || r[0].ids.length + r[1].ids.length > tit.length)) {
          tit = []; nom = {};
          r.forEach((x, ie) => x.ids.forEach(id => { const j = porLado[ie].jugadores.find(y => y.id === id); tit.push(id); nom[id] = [j.nombre, j.posicion, p.eq.findIndex(e => e.id === porLado[ie].id)]; }));
          extra = [...r[0].sinMatch, ...r[1].sinMatch];
          xi = "confirmed"; src = "espn";
          console.log(`  ${es.nombre}: XI confirmado por ESPN (${r[0].ids.length}+${r[1].ids.length} cruzados${extra.length ? ", sin cruzar: " + extra.join(", ") : ""})`);
        } else console.log(`  ${es.nombre}: ESPN tiene XI pero crucé pocos nombres (${r[0].ids.length}/${r[1].ids.length}): sigo con LudoProps`);
      }
    } catch (e) { console.log("  ESPN no respondió:", e.message); }
  }
  // Ni LudoProps ni ESPN: si ya leí la foto oficial de los dos clubes, vale como confirmado
  if (xi !== "confirmed") { const c = FB.unirXI({}, { [p.id]: IG[p.id] })[p.id]; if (c && c.xi === "confirmed") { xi = "confirmed"; src = "club"; tit = c.tit; nom = c.nom; extra = c.extra; console.log("  XI confirmado por las fotos de los clubes"); } }
  const previo = prev ? new Set(prev.tit) : null;
  if (prev && prev.xi === xi && tit.length === prev.tit.length && tit.every(x => previo.has(x))) continue;
  XI[p.id] = { xi, ts: Date.now(), tit, nom, src, extra };
  cambios++;
  const partido = p.eq.map(e => e.n).join(" vs ");
  console.log(`${partido}: XI ${xi} (${src}), ${tit.length} titulares`);
  if (xi !== "confirmed") continue;
  // Solo aviso de partidos donde hay jugadores con edge (los demás no te interesan para apostar)
  if (!p.j.some(j => conEdge.has(p.id + "|" + j.id))) continue;
  // Comparo contra lo que usó el análisis (XI probable o último XI)
  const titSet = new Set(tit), base = new Set(p.j.filter(j => j.tit).map(j => j.id));
  const fuera = p.j.filter(j => base.has(j.id) && !titSet.has(j.id) && conEdge.has(p.id + "|" + j.id)).map(j => j.n);
  const entran = [...tit.filter(x => !base.has(x)).map(x => nom[x][0]), ...extra];
  const siguen = p.j.filter(j => base.has(j.id) && titSet.has(j.id) && conEdge.has(p.id + "|" + j.id)).map(j => j.n.split(" ").slice(-1)[0]);
  const lineas = [];
  if (fuera.length) lineas.push("❌ Arrancan en el banco: " + fuera.join(", "));
  if (entran.length) lineas.push("⬆ Pasan a titulares: " + entran.slice(0, 4).join(", "));
  if (siguen.length) lineas.push("✅ Titulares confirmados: " + siguen.slice(0, 6).join(", ") + (siguen.length > 6 ? ` y ${siguen.length - 6} más` : ""));
  const hora = FB.hora(p.hora);
  await avisar(`Formaciones oficiales · ${partido}`, `Empieza ${hora}.\n` + (lineas.join("\n") || "Sin cambios en los jugadores recomendados."), "xi-" + p.id, "./futbol/", "futbol");
}

if (cambios) { await escribir(id, { "xi.json": XI }); console.log(`xi.json actualizado (${cambios} partido(s)).`); }
else console.log("Sin cambios en las alineaciones.");
