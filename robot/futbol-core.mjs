// Recolector de LudoProps Fútbol: lee la API JSON de la página (la misma que usa la web)
// y arma un archivo compacto con lo necesario para analizar props de jugador, arquero y equipo.
// No depende de Node: recibe una función get(ruta) que devuelve el JSON de /futbol/api/<ruta>.
//
// Formato v2 (compacto):
// - Series por jugador y estadística como texto, un carácter por partido del equipo (más nuevo primero):
//   "0"-"9", "a"-"z" = 10-35, "." = no jugó. Alineadas con eq.loc (1 = local, 0 = visitante).
// - s = con Suplente+ (él más su reemplazo si lo cambiaron), v = solo él (cuando difiere).
// - min = minutos en base 36 (2 caracteres por partido, ".." = no jugó); ti = "1" titular, "0" suplente.

export const STATS = ["remates", "al_arco", "recibidas", "faltas", "entradas", "atajadas", "tarjetas"];
export const STATS_CUOTA = ["remates", "al_arco", "recibidas", "faltas", "entradas", "tarjetas"];
export const LINEAS = {
  remates: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5],
  al_arco: [0.5, 1.5, 2.5],
  recibidas: [0.5, 1.5, 2.5, 3.5],
  faltas: [0.5, 1.5, 2.5],
  entradas: [0.5, 1.5, 2.5, 3.5, 4.5],
  tarjetas: [0.5]
};
const RES_EQUIPO = ["goles", "remates", "al_arco", "corners", "faltas", "tarjetas", "recibidas", "entradas", "atajadas", "pases", "xg", "offsides"];

export const enc = a => a.map(x => x == null ? "." : Math.max(0, Math.min(35, Math.round(x))).toString(36)).join("");
export const encMin = a => a.map(m => m == null ? ".." : Math.max(0, Math.min(1295, Math.round(m))).toString(36).padStart(2, "0")).join("");

/* ¿Se puede guardar esta lectura encima de la anterior? Nunca una vacía si quedaban partidos por jugarse; si falló alguno, conserva el que
   había (vts = de cuándo es). Si ni así llega a la mitad de los que había que leer, no se toca nada.
   Devuelve { ok, por, data } sin modificar la lectura anterior. */
export function cuidar(data, prev, ahora = Date.now()) {
  const antes = ((prev && prev.partidos) || []).filter(p => new Date(p.hora).getTime() > ahora), malos = new Set((data.fallidos || []).map(String));
  if (!data.partidos.length && (data.pendientes || antes.length)) return { ok: false, por: `lectura vacía (había ${data.pendientes || 0} por leer y ${antes.length} guardados sin jugarse)`, data };
  const ya = new Set(data.partidos.map(p => String(p.id))), suma = antes.filter(p => malos.has(String(p.id)) && !ya.has(String(p.id))).map(p => ({ ...p, vts: p.vts || prev.ts }));
  const D = { ...data, partidos: [...data.partidos, ...suma].sort((a, b) => a.hora.localeCompare(b.hora)) }; delete D.fallidos;
  if (data.pendientes && data.partidos.length < data.pendientes / 2 && antes.length > data.partidos.length) return { ok: false, por: `lectura a medias (${data.partidos.length} de ${data.pendientes})`, data: D };
  return { ok: true, por: suma.length ? `${suma.length} partido(s) no se pudieron leer: conservo los de antes` : "", data: D };
}

export async function recolectar(get, opciones = {}) {
  const { log = console.log, maxPartidos = 70, pausa = 120, ahora = Date.now(), soloLigas = null, ultimos = 60, historial = false, saltar = null } = opciones;
  // historial: para el buscador de jugadores. Lee también partidos ya jugados, todos los jugadores con datos y sin cuotas.
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const pedir = async ruta => { const d = await get(ruta); if (pausa) await dormir(pausa); return d; };

  const dia = await pedir(opciones.fecha ? "dia?fecha=" + opciones.fecha : "dia"); // fecha: días que vienen (modo Próximos días)
  const ligasInfo = {};
  try { const L = await pedir("ligas"); (L.ligas || []).forEach(l => { ligasInfo[l.id] = l; }); } catch (e) { log("No pude leer las ligas:", e.message); }

  // Una respuesta sin la lista de ligas no es "hoy no hay partidos": es que LudoProps contestó mal
  if (!dia || !Array.isArray(dia.ligas)) throw new Error("LudoProps contestó sin la lista de ligas");
  let lista = []; const fallidos = [];
  for (const l of dia.ligas || []) for (const p of l.partidos || []) lista.push({ ...p, ligaId: l.id, liga: l.nombre });
  if (!historial) lista = lista.filter(p => p.estado === "pendiente" && new Date(p.fecha).getTime() > ahora - 15 * 60000);
  if (soloLigas) lista = lista.filter(p => soloLigas.includes(p.ligaId));
  if (saltar) lista = lista.filter(p => !saltar(p));
  const prioridad = p => { const i = ligasInfo[p.ligaId] || {}; return i.destacada ? 0 : i.principal ? 1 : 2; };
  lista.sort((a, b) => prioridad(a) - prioridad(b) || new Date(a.fecha) - new Date(b.fecha));
  const saltados = Math.max(0, lista.length - maxPartidos);
  lista = lista.slice(0, maxPartidos);
  log(`Jornada ${dia.fecha}: ${lista.length} partidos por leer${saltados ? ` (${saltados} quedaron afuera por el límite)` : ""}`);

  const partidos = [];
  for (const p of lista) {
    try { const r = await leerPartido(p); if (r) partidos.push(r); else fallidos.push(p.id); }
    catch (e) {
      if (e.bloqueado) throw e; fallidos.push(p.id);
      log("No pude leer", p.local && p.local.nombre, "vs", p.visita && p.visita.nombre, "→", e.message);
    }
  }
  partidos.sort((a, b) => a.hora.localeCompare(b.hora));
  return { v: 2, ts: Date.now(), fecha: dia.fecha, ultimos, pendientes: lista.length, ligas: dia.ligas.length, saltados, partidos, fallidos };

  async function leerPartido(p) {
    const jug = {}, crudo = {}, eqs = [];
    let meta = null;
    for (const s of STATS) {
      const d = await pedir(`partido?id=${p.id}&stat=${s}&linea=0.5&ultimos=${ultimos}&supersub=1`);
      if (!meta) {
        meta = d.partido || {};
        for (const e of d.equipos || []) eqs.push(resumenEquipo(e, e.id === (meta.local && meta.local.id)));
      }
      const sinXI = !(d.equipos || []).some(e => (e.jugadores || []).some(j => j.titular)); // a varios días todavía no hay XI probable: igual guardo a los arqueros habituales
      (d.equipos || []).forEach((e, ie) => {
        for (const j of e.jugadores || []) {
          const esArq = j.posicion === "POR";
          if ((s === "atajadas") !== esArq) continue;
          const celdas = j.celdas || [];
          const arranco = celdas.slice(0, 10).filter(c => c && c.tit).length;
          // Titulares del XI (probable o confirmado) y los que alternan (3+ titularidades en los últimos 10; antes 5: así entran jugadores como Gomis o Doak, marcados como no titulares)
          if (!historial && !j.titular && ((esArq && !sinXI) || arranco < 3)) continue;
          if (!historial && j.baja && !j.titular) continue;
          if (historial && !celdas.some(c => c && c.min)) continue; // sin ningún partido jugado: nada que mostrar
          const k = String(j.id);
          if (!jug[k]) {
            jug[k] = {
              id: j.id, n: j.nombre, pos: j.posicion, eq: ie, tit: j.titular ? 1 : 0,
              baja: j.baja ? { t: j.baja.tipo, v: j.baja.vuelta } : null,
              minp: j.min_prom || 0,
              min: encMin(celdas.map(c => c ? c.min : null)),
              ti: celdas.map(c => c ? (c.tit ? "1" : "0") : ".").join(""),
              s: {}, v: {}
            };
            crudo[k] = {};
          }
          const t = celdas.map(c => c ? c.t : null), v = celdas.map(c => c ? c.v : null);
          jug[k].s[s] = enc(t);
          crudo[k][s] = t;
          if (celdas.some(c => c && c.t !== c.v)) jug[k].v[s] = enc(v);
        }
      });
    }
    if (!meta) return null;

    // Cuotas de bet365 y Betano por línea (LudoProps no publica atajadas). Primero una prueba.
    const q = {}, casas = {}, sel = {}; // sel: identificadores de Betano por línea (solo para reservar tickets; no se guardan)
    const prueba = historial ? null : await pedir(`cuotas?id=${p.id}&stat=remates&linea=1.5`).catch(() => null);
    const casaOk = c => c && c.casas && Object.values(c.casas).some(x => x && x.estado === "ok");
    if (prueba && prueba.casas) for (const [k, c] of Object.entries(prueba.casas)) casas[k] = { e: c.estado, u: c.url || null, ev: c.ev || undefined };
    if (prueba && prueba.soporta && casaOk(prueba)) {
      guardarCuotas(q, "remates", 1.5, prueba.jugadores, sel);
      for (const s of STATS_CUOTA) for (const L of lineasUtiles(s)) {
        if (s === "remates" && L === 1.5) continue;
        const c = await pedir(`cuotas?id=${p.id}&stat=${s}&linea=${L}`).catch(() => null);
        if (c && c.jugadores) guardarCuotas(q, s, L, c.jugadores, sel);
      }
    }
    for (const k of Object.keys(q)) {
      for (const pid of Object.keys(q[k])) if (!jug[pid]) delete q[k][pid];
      if (!Object.keys(q[k]).length) delete q[k];
    }
    const a = meta.arbitro || null;
    return {
      id: p.id, ligaId: p.ligaId, liga: p.liga, hora: meta.fecha || p.fecha, ronda: meta.ronda || null,
      xi: (x => x === "standard" ? "confirmed" : x)(meta.xi || p.xi || null), // "standard" = XI oficial
      arb: a ? { n: a.nombre, pj: a.partidos, am: a.amarillas_pj, aml: a.amarillas_liga, f: a.faltas_pj } : null,
      eq: eqs, j: Object.values(jug), q, casas, _sel: sel
    };

    function lineasUtiles(s) {
      // Pido cuotas de las líneas donde algún titular tiene entre 8% y 97% (las bajas sirven para el modo Techo) en sus últimos 40 (con Suplente+)
      const out = [];
      for (const L of LINEAS[s]) {
        const sirve = Object.keys(jug).some(k => {
          if (!jug[k].tit || !crudo[k][s]) return false;
          const xs = crudo[k][s].filter(x => x != null).slice(0, 40);
          if (xs.length < 6) return false;
          const pct = xs.filter(x => x > L).length / xs.length;
          return pct >= 0.08 && pct <= 0.97;
        });
        if (sirve) out.push(L);
      }
      return out.slice(0, 6);
    }
  }

  function guardarCuotas(q, s, L, jugadores, sel) {
    const m = {};
    for (const [pid, o] of Object.entries(jugadores || {})) {
      const b = +o.b365 || 0, t = +o.betano || 0;
      if (b || t) m[pid] = [b ? Math.round(b * 100) / 100 : 0, t ? Math.round(t * 100) / 100 : 0];
      if (sel && o.betano_sel) sel[s + "|" + L + "|" + pid] = String(o.betano_sel);
    }
    if (Object.keys(m).length) q[s + "|" + L] = m;
  }

  function resumenEquipo(e, esLocal) {
    const cols = e.columnas || [];
    const validas = cols.filter(c => !c.este && c.stats);
    const prom = (lista, k, lado) => {
      const xs = lista.map(c => lado ? c.stats_rival && c.stats_rival[k] : c.stats[k]).filter(x => x != null);
      return xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
    };
    const ult10 = validas.slice(0, 10);
    const res = {};
    for (const k of RES_EQUIPO) { const a = prom(ult10, k, 0); if (a != null) res[k] = [a, prom(ult10, k, 1)]; }
    // En la misma condición de hoy (local o visitante), últimos 20 del equipo
    const enSede = validas.slice(0, 20).filter(c => c.local === (esLocal ? 1 : 0));
    const sede = {};
    if (enSede.length >= 3) for (const k of RES_EQUIPO) { const a = prom(enSede, k, 0); if (a != null) sede[k] = [a, prom(enSede, k, 1)]; }
    const ult = validas.slice(0, 5).map(c => ({
      r: c.rival && c.rival.nombre, l: c.local, gf: c.gf, gc: c.gc,
      rem: [c.stats.remates, c.stats_rival && c.stats_rival.remates], arco: [c.stats.al_arco, c.stats_rival && c.stats_rival.al_arco]
    }));
    return {
      id: e.id, n: e.nombre, local: esLocal ? 1 : 0, forma: e.forma || [], pj: ult10.length,
      loc: cols.map(c => c.local ? "1" : "0").join(""),
      // Partido por partido (alineado con las series de los jugadores): fecha MMDD, local, rival, resultado
      c: cols.slice(0, 20).map(c => [String(c.fecha || "").slice(5, 10).replace("-", ""), c.local ? 1 : 0, (c.rival && c.rival.nombre) || "", c.gf != null && c.gc != null ? c.gf + "-" + c.gc : ""]),
      res, sede, nSede: enSede.length, ult,
      bajas: (e.bajas_sin_datos || []).map(b => ({ n: b.nombre, t: b.tipo, v: b.vuelta }))
    };
  }
}

function r1(x) { return Math.round(x * 10) / 10; }
