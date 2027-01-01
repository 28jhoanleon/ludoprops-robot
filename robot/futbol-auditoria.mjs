// Robot de auditoría: cada mañana compara lo que la app recomendó ayer con lo que pasó.
// Usa la foto del día (foto-AAAA-MM-DD.json, la lectura con más partidos con cuotas), las alineaciones
// (xi.json) y los resultados reales (res.json). Guarda el resumen en auditoria.json (últimos 90 días).
//
// AUDITAR_FECHA=AAAA-MM-DD fuerza un día; si no hay foto, la busca en el historial del gist.
import "../docs/comun.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gistId, leer, escribir } from "./lib.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
new Function(fs.readFileSync(path.join(RAIZ, "docs/futbol/logic.js"), "utf8"))();
const FB = globalThis.FB;
const { cobroTicket } = await import("./cobro.mjs");
const API = process.env.GH_API || "https://api.github.com";
const H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

const id = await gistId();
const AU = (await leer(id, "auditoria.json")) || { dias: {} };
// Calibración con todo: también las patas cerradas de los tickets registrados (retroactivo)
const RG = await leer(id, "reg.json").catch(() => null), LEGS = Object.values((RG && RG.r) || {}).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const F = (await leer(id, "fotos.json")) || {};
const RES = ((await leer(id, "res.json")) || {}).p || {};
const SEG = ((await leer(id, "res.json")) || {}).seg || {};
const XI = (await leer(id, "xi.json")) || {};

const forzada = process.env.AUDITAR_FECHA || "";
const fechas = forzada ? [forzada] : Object.keys(F).filter(f => f < hoyAR() && !AU.dias[f]).sort();
if (!fechas.length) console.log("Auditoría: nada pendiente.");

// Busca en el historial del gist la mejor versión de futbol.json de un día (solo para días sin foto)
async function desdeHistorial(fecha) {
  let mejor = null;
  for (let page = 1; page <= 4; page++) {
    const cs = await (await fetch(`${API}/gists/${id}/commits?per_page=100&page=${page}`, { headers: H })).json();
    if (!Array.isArray(cs) || !cs.length) break;
    for (const c of cs) {
      const t = c.committed_at.slice(0, 10), sig = new Date(Date.parse(fecha + "T00:00:00Z") + 86400e3).toISOString().slice(0, 10);
      if (t < fecha || t > sig) continue;
      const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json();
      const f = g.files && g.files["futbol.json"]; if (!f) continue;
      let d; try { d = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content); } catch { continue; }
      if (d.fecha !== fecha || d.v !== 2) continue;
      const nota = d.partidos.filter(p => Object.keys(p.q || {}).length).length * 1000 + d.partidos.length;
      if (!mejor || nota > mejor.nota) mejor = { d, nota };
    }
  }
  return mejor && mejor.d;
}

// Minuto de cada remate (ESPN) de los partidos de ese día y el siguiente, para medir cuánto daba cerrar
async function minutos(fecha) { const sig = new Date(Date.parse(fecha + "T00:00:00Z") + 864e5).toISOString().slice(0, 10); const o = []; for (const d of [fecha, sig]) { const r = await leer(id, `ritmo-${d}.json`).catch(() => null); if (r && r.ev) o.push(...Object.values(r.ev)); } return o; }

function auditar(D, evs = []) {
  FB.aplicarXI(D, XI);
  const A = FB.analizar(D, {}, FB.calibracion(AU, LEGS).f);
  const val = e => { const r = RES[e.p.id]; if (!r || r.e !== "terminado") return null; const j = r.j && r.j[e.j.id]; if (!j) return "nj"; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
  const salio = e => { const v = val(e); return v == null ? null : v === "nj" ? "nj" : v > e.L; };
  const cuota = e => (e.vale && e.vale.c) || e.cuota || e.betano;
  // Grupo de simples a 1u cada una: cerradas, salieron, esperado por la app, break-even, resultado
  const grupo = (lista, ch) => { // ch: chance que prometía la app (si no, el acierto calibrado)
    const g = { n: 0, h: 0, esp: 0, espRaw: 0, be: 0, u: 0, nj: 0 };
    for (const e of lista) { const s = salio(e), c = cuota(e); if (s == null || !c) continue; if (s === "nj") { g.nj++; continue; } g.n++; g.esp += ch ? ch(e) : e.hit; g.espRaw += ch ? ch(e) : e.hitRaw != null ? e.hitRaw : e.hit; g.be += 1 / c; if (s) { g.h++; g.u += c - 1; } else g.u -= 1; }
    g.esp = Math.round(g.esp * 1000) / 1000; g.espRaw = Math.round(g.espRaw * 1000) / 1000; g.be = Math.round(g.be * 1000) / 1000; g.u = Math.round(g.u * 100) / 100;
    return g;
  };
  const corto = e => ({ n: e.j.n, eq: e.p.eq[e.j.eq].n, sel: FB.sel(e.s, e.L), s: e.s, c: cuota(e) ? Math.round(cuota(e) * 100) / 100 : null, hit: Math.round(e.hit * 100) / 100, v: val(e), ok: salio(e) });
  // Desde el 23/12 Simples va por valor (chance × cuota). La regla anterior se sigue midiendo aparte (vieja), y con ella la calibración (st)
  const top = A.picks, V = A.picksV || [];
  const st = {};
  for (const k of ["remates", "al_arco", "recibidas", "faltas", "entradas", "atajadas", "tarjetas"]) { const g = grupo(V.filter(e => e.s === k)); if (g.n) st[k] = g; }
  const tks = (lista, cu) => {
    const out = { n: 0, h: 0, u: 0, det: [] }, co = { n: 0, v: 0, g: 0, t: 0 }; // co: cerrando al 60' (n medidos, v = vuelto por 1 apostado, g = quedaron arriba, t = mejor momento)
    for (const t of lista) {
      const ss = t.patas.map(salio); if (ss.some(x => x == null)) continue;
      const ok = ss.every(x => x === true || x === "nj"); out.n++; if (ok) { out.h++; out.u += cu(t) - 1; } else out.u -= 1;
      out.det.push({ t: t.titulo || null, pa: [...new Set(t.patas.map(e => e.p))].map(p => p.eq.map(q => q.n).join(" vs ")).join(" + "), c: Math.round(cu(t) * 10) / 10, ok, patas: t.patas.map(corto), falta: ss.filter(x => x === false).length });
      const z = cobroTicket(t.patas, cu(t), { evs, todos: A.todos, RES, chance: e => (e.vale && e.vale.pr) || e.hit }); if (z) { if (t.k === "sonadora" || t.k === "dosydos") z.v = z.x3; out.det[out.det.length - 1].co = z; co.n++; co.v += z.v; co.t += z.tope; if (z.v >= 1) co.g++; }
    }
    out.u = Math.round(out.u * 10) / 10; if (co.n) { co.v = Math.round(co.v * 100) / 100; co.t = Math.round(co.t * 100) / 100; out.co = co; } return out;
  };
  if (process.env.VER) { // solo mirar: cada recomendación de un mercado con su resultado
    const m = process.env.VER, li = (e, extra) => { const v = val(e); console.log(`VER ${extra} | ${e.j.n} (${e.p.eq[e.j.eq].n}) ${FB.sel(e.s, e.L)} | hit ${Math.round(e.hit * 100)}% | cuota ${cuota(e) || "-"} | hizo ${v} | ${salio(e) === "nj" ? "NO JUGÓ" : salio(e) == null ? "SIN RES" : salio(e) ? "✅" : "❌"} | ${e.p.eq.map(q => q.n).join(" v ")}`) };
    A.picks.filter(e => e.s === m).forEach(e => li(e, "PICK " + (e.clase || "")));
    A.todos.filter(e => e.s === m && e.clase === "valor" && !A.picks.includes(e)).forEach(e => li(e, "VALOR"));
    const AA = A.arqAlta || { lista: [], combos: [] };
    if (m === "atajadas") { AA.lista.forEach(x => li(x.e, `ALTA pr${Math.round(x.pr * 100)}% desde @${x.minC.toFixed(2)}`)); AA.combos.forEach((c, i) => c.patas.forEach(x => li(x.e, `ALTA-COMBO${i + 1} (${c.patas.length}) prob ${Math.round(c.prob * 100)}%`))); }
    for (const [k, L] of [["TICKET", A.tickets], ["TECHO", A.techo || []], ["COMB", A.comb || []]]) L.forEach((t, i) => { if (t.patas.some(e => e.s === m)) t.patas.forEach(e => li(e, `${k}${i + 1} @${(t.cuota || 0).toFixed(1)}`)) });
  }
  return {
    ts: Date.now(), partidos: D.partidos.length, conRes: D.partidos.filter(p => RES[p.id] && RES[p.id].e === "terminado").length,
    sv: grupo(A.picks, e => e.vale.pr), vieja: grupo(V), viejaTop10: grupo(V.slice(0, 10)), simples: grupo(A.picks, e => e.vale.pr), top10: grupo(top.slice(0, 10), e => e.vale.pr), top20: grupo(top.slice(0, 20), e => e.vale.pr), st,
    valor: grupo(A.todos.filter(e => e.clase === "valor")), mala: grupo(A.todos.filter(e => e.clase === "mala")),
    tickets: tks(A.tickets, t => t.cuota), techo: tks(A.techo || [], t => t.cuota), techitos: tks(A.techitos || [], t => t.cuota), cashout: tks(A.cashout || [], t => t.cuota), formatos: tks(A.formatos || [], t => t.cuota), rem3: tks((A.formatos || []).filter(t => t.fk === "rem3"), t => t.cuota), rem2: tks((A.formatos || []).filter(t => t.fk === "rem2"), t => t.cuota), arco3: tks((A.formatos || []).filter(t => t.fk === "arco3"), t => t.cuota), comb: tks(A.comb || [], t => t.cuota),
    // Para cobrar: dobles (sin cerrar) y las mismas patas sueltas
    cobrar: tks((A.cobrar && A.cobrar.dobles) || [], t => t.cuota), cobrarS: grupo(((A.cobrar && A.cobrar.sueltas) || []).map(x => x.e)),
    // Armados (24/12): los tickets con el método de Jhoan, por tipo
    ...Object.fromEntries(["remates", "al_arco", "atajadas", "mixto", "sonadora", "dosydos"].map(k => ["arm_" + k, tks((A.armados || []).filter(t => t.k === k), t => t.cuota)])),
    // Por liga (1/1): para ver con el tiempo si las de segunda rinden. Un ticket cuenta en cada liga que toca
    lig: (() => { const o = {}, arm = A.armados || [], nom = p => p.ligaId + "|" + p.liga; for (const k of new Set([...A.picks.map(e => nom(e.p)), ...arm.flatMap(t => t.ps.map(nom))])) {
      const g = grupo(A.picks.filter(e => nom(e.p) === k), e => e.vale.pr), t = tks(arm.filter(t => t.ps.some(p => nom(p) === k)), t => t.cuota), z = {}; if (g.n) z.s = { n: g.n, h: g.h, u: g.u }; if (t.n) z.a = { n: t.n, h: t.h, u: t.u, co: t.co }; if (z.s || z.a) o[k] = z; } return o; })(),
    // Las mismas patas de las combinadas jugadas como simples (1u cada una), para comparar
    combSueltas: grupo([...new Set((A.comb || []).flatMap(t => t.patas))]),
    // Arqueros: sueltas con cuota de bet365 (por línea) y combinadas del mismo horario (con cuota / seguras 3+ / altas)
    arqS: grupo(((A.arqAlta && A.arqAlta.lista) || []).filter(x => x.c).map(x => x.e)),
    arqC: tks(((A.arqAlta && A.arqAlta.combos) || []).map(c => ({ patas: c.patas.map(x => x.e), cuota: c.cuota || 0, titulo: c.segura === 2 ? "Arqueros con cuota" : c.segura ? "Arqueros seguros 3+" : "Arqueros cuota alta" })), t => t.cuota || 1),
    picks: top.slice(0, 20).map(e => ({ ...corto(e), pj: e.vale ? Math.round(e.vale.v * 100) : e.pj ? e.pj.v : null }))
  };
}

let cambios = 0;
for (const fecha of fechas) {
  let D = await leer(id, "foto-" + fecha + ".json");
  if (!D && forzada) { console.log(`Sin foto del ${fecha}: busco en el historial del gist…`); D = await desdeHistorial(fecha); }
  if (!D) { console.log(`Sin datos del ${fecha}.`); continue; }
  // Espero a que terminen (y tengan estadísticas) los partidos del día, salvo que haya pasado mucho
  const pend = D.partidos.filter(p => !(RES[p.id] && RES[p.id].e) && SEG[p.id]).length;
  const horas = (Date.now() - new Date(fecha + "T23:59:00-03:00")) / 3600e3;
  if (pend) console.log(`${fecha}: partidos sin resultado todavía: ${pend}`);
  if (pend && horas < 14 && !forzada) { console.log(`${fecha}: faltan ${pend} resultados, espero.`); continue; }
  const evs = await minutos(fecha), r = auditar(D, evs); r.coN = evs.filter(v => v.t).length;
  if (process.env.VER) { // resumen parcial, sin guardar
    console.log(`PARCIAL ${fecha}: ${r.conRes} de ${r.partidos} partidos con resultado`);
    for (const k of ["sv", "vieja", "viejaTop10", "simples", "top10", "top20", "cobrar", "cobrarS", "techo", "techitos", "cashout", "tickets", "comb", "arqS", "arqC", "rem3", "rem2", "arm_remates", "arm_al_arco", "arm_atajadas", "arm_mixto", "arm_sonadora", "arm_dosydos"]) if (r[k]) console.log(`PARCIAL ${k}: ${r[k].h}/${r[k].n} · ${r[k].u}u${r[k].co ? ` · cerrando 60': ${r[k].co.n} medidos, volvió ${r[k].co.v} (${r[k].co.g} arriba), tope ${r[k].co.t}` : ""}`);
    for (const k of ["cobrar", "arm_remates", "arm_al_arco", "arm_atajadas", "arm_mixto", "arm_sonadora", "arm_dosydos", "rem3", "rem2", "cashout", "techo", "techitos"]) for (const t of (r[k] && r[k].det) || []) if (t.co) console.log(`CO ${k} @${t.c} v${t.co.v} tope${t.co.tope} | ${t.patas.map(p => `${p.n} (${p.eq}) ${p.sel}=${p.v}`).join(" + ")}`);
    for (const [k, g] of Object.entries(r.st)) console.log(`PARCIAL mercado ${k}: ${g.h}/${g.n} · ${g.u}u`);
    continue;
  }
  AU.dias[fecha] = r; cambios++;
  console.log(`${fecha}: simples ${r.simples.h}/${r.simples.n} (esperado ${r.simples.n ? Math.round(r.simples.esp / r.simples.n * 100) : 0}%) ${r.simples.u >= 0 ? "+" : ""}${r.simples.u}u · tickets ${r.tickets.h}/${r.tickets.n} · techo ${r.techo.h}/${r.techo.n} · combinadas ${r.comb.h}/${r.comb.n} (${r.comb.u}u, sueltas ${r.combSueltas.u}u)`);
}
// El minuto de los remates llega más tarde que el resultado: completo el "si cerrabas" de los días que todavía tienen foto
if (!process.env.VER && !forzada) for (const f of Object.keys(AU.dias).sort().slice(-3)) { if (fechas.includes(f)) continue; const evs = await minutos(f), n = evs.filter(v => v.t).length; if (!n || n === AU.dias[f].coN) continue;
  const D = await leer(id, "foto-" + f + ".json").catch(() => null); if (!D) continue; const r = auditar(D, evs), X = AU.dias[f]; X.coN = n; cambios++;
  for (const k of Object.keys(r)) if (r[k] && r[k].co && X[k] && X[k].n === r[k].n) { X[k].co = r[k].co; (r[k].det || []).forEach((t, i) => { if (t.co && X[k].det && X[k].det[i]) X[k].det[i].co = t.co; }); } }
if (cambios) {
  const dias = Object.keys(AU.dias).sort(); dias.slice(0, -90).forEach(d => delete AU.dias[d]);
  AU.ts = Date.now();
  await escribir(id, { "auditoria.json": AU });
  console.log("auditoria.json actualizado.");
}
