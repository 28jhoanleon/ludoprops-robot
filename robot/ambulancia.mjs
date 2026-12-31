// 🚑 Mientras hay partidos de NBA, mira cada 20 segundos las noticias de RotoWire (Bluesky, público) y avisa al celular apenas alguien no vuelve o está en duda.
// También avisa cuando hay una 🧹 combinada de paliza. (apagado) Y los 🧪 menos del descanso. Quedan dos avisos de NBA: 🚑 y 🧪. Dura 25 minutos y el tick vuelve a pedirlo, así queda siempre una corrida mirando.
import { LP, gistId, leer, leerTk, escribir, avisar } from "./lib.mjs";
import "./ambulancia-lib.js"; import { enlacesBetano } from "./enlaces.mjs"; import { leerBluesky, leerTelegram } from "./noticias.mjs"; import { anota, vacio, poda, clave } from "./solos.mjs";
const BETANO = "https://www.betano.bet.ar/live/"; // si no hay enlace del partido
// El aviso abre nuestra página con el botón: un aviso no puede abrir la app de Betano solo, un toque en un enlace sí
// k = clave en el registro de unders: con eso la página pregunta ahí mismo si la línea estaba abierta
const boton = (t, c, u, k) => "https://28jhoanleon.github.io/ludoprops-robot/abrir.html?" + new URLSearchParams({ u, t, c, ...(k ? { k } : {}) });
const manda = (t, c, tag, u, k) => avisar(t, c, tag, boton(t, c, u, k));
/* ⏸ Avisos de los unders de un solo jugador en pausa (Jhoan, 30/12): Betano los suele cerrar antes. El del descanso sigue. Se sigue anotando y corrigiendo todo igual; para volver, PAUSA = false.
   Solo queda el 🚑 de un jugador que está en un ticket suyo, por el cash out. */
const PAUSA = true, mandaM = (...a) => PAUSA ? true : manda(...a), mandaNV = (a, tag, k) => !PAUSA ? manda(a.titulo, a.cuerpo, tag, LK[a.eq] || BETANO, k) : a.mios ? manda(a.titulo, a.corto, tag, LK[a.eq] || BETANO) : true;
let LK = {}, lkT = 0; // equipo → enlace del partido en Betano
async function enlaces() { if (Date.now() - lkT < 4 * 60e3) return; lkT = Date.now(); try { for (const x of await enlacesBetano()) for (const t of [LP.triDe(x.h), LP.triDe(x.a)]) if (t) LK[t] = x.u; } catch (e) { console.log("Enlaces: " + e.message); } }
if (process.env.PRUEBA === "1") { const x = (await enlacesBetano().catch(() => [])).sort((a, b) => b.vivo - a.vivo)[0]; console.log("Prueba:", await manda("🚑 Prueba: tocame", x ? `${x.a} - ${x.h}` : "Betano en vivo", "amb-prueba", x ? x.u : BETANO)); process.exit(0); }
if (!process.env.PUSH_SUB) { console.log("Sin suscripción de avisos."); process.exit(0); }
const id = await gistId(), data = await leer(id, "data.json"); if (!data) process.exit(0);
const G = (data.g || []).map(g => ({ a: g[0], b: g[1], st: +LP.startOf(data.fecha, g[2]) })).filter(g => g.st);
const enJuego = () => G.filter(g => Date.now() >= g.st && Date.now() < g.st + 3.3 * 36e5);
/* 🧹 Paliza: una vez por partido, apenas los titulares están sentados con el partido definido */
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba", trae = async u => { const r = await fetch(ESPN + u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
async function palizas(E, hasta, probar) {
  const sb = await trae("/scoreboard?dates=" + data.fecha.replace(/-/g, "")); let lin = null, k = 0;
  for (const ev of sb.events || []) {
    const c = (ev.competitions || [])[0] || {}, ty = ((c.status || {}).type) || {}, q = h => (c.competitors || []).find(x => x.homeAway === h) || {}, A = q("away"), B = q("home"), m = { a: LP.triEspn(A.team && A.team.abbreviation), b: LP.triEspn(B.team && B.team.abbreviation), pa: A.score, pb: B.score }, d = Math.abs(+m.pa - +m.pb), g = (data.g || []).find(x => x[0] === m.a && x[1] === m.b);
    // 🧪 Descanso con 15 o más: espera las líneas de Betano hasta 5 minutos y avisa una sola vez
    if (g && (probar ? ty.state === "in" : ty.name === "STATUS_HALFTIME" && d >= 15) && !hasta) { const Y = E.ds = E.ds || {}, w = Y[g[3]] = Y[g[3]] || { t: Date.now() }; if (w.ok) continue;
      const eq = +m.pa < +m.pb ? m.a : m.b, L = ((await leer(id, "live.json", true).catch(() => null)) || {}).lin || {}, x = LP.descanso(probar ? 15 : d, LP.titulares(await trae("/summary?event=" + ev.id)).J.filter(j => j.eq === eq), L[g[3]]);
      if (!x || x.J.length < 2 || (!x.lineas && !probar && Date.now() - w.t < 5 * 60e3)) { k += .001; continue; } const [ti, cu] = LP.descansoTxt(x, m, eq);
      if (await manda((probar ? "Prueba · " : "") + ti, cu, "ds-" + g[3], LK[eq] || BETANO)) { w.ok = 1; k++; if (probar) { console.log("Enlace del partido:", LK[eq] ? "sí" : "no"); return k; } } continue; }
    if (!hasta) continue; // 🧹 apagado el 25/12: cuando avisa, Betano ya sacó a los sentados. Queda la tarjeta en Vivo
    if (probar || !g || d < 20 || (E.pz || {})[g[3]] || (hasta ? ty.state !== "post" : ty.state !== "in" || (c.status || {}).period < 3)) continue;
    const { t, J } = LP.titulares(await trae("/summary?event=" + ev.id), hasta); if (!lin) lin = ((await leer(id, "live.json", true).catch(() => null)) || {}).lin || {};
    const x = LP.paliza(t, d, J, lin[g[3]]); if (!x) continue; const [ti, cu] = LP.palizaTxt(x, m);
    if (await manda((hasta ? "Prueba · " : "") + ti, cu, "pz-" + g[3], LK[x.eq] || BETANO)) { (E.pz = E.pz || {})[g[3]] = Date.now(); k++; }
    if (hasta) break;
  }
  return k;
}
if (process.env.PRUEBA === "3") { console.log("Prueba de paliza:", await palizas({}, 38)); process.exit(0); }
if (process.env.PRUEBA === "4") { await enlaces(); console.log("Prueba del descanso:", await palizas({}, 0, 1)); process.exit(0); }
const fin = Date.now() + 25 * 60e3, espera = ms => new Promise(r => setTimeout(r, ms));
if (!enJuego().length) { console.log("Sin partidos en juego."); process.exit(0); }
const ROT = (await leer(id, "rot.json").catch(() => null)) || {}, med = ROT.med || {}, rot = Object.fromEntries(Object.entries(ROT.j || {}).map(([i, x]) => [i, LP.rotP(x.h)])), E0 = (await leer(id, "ambulancia.json")) || {}, E = E0.fecha === data.fecha ? E0 : { fecha: data.fecha, d: {} };
let LIN = {}, tks = [], tT = 0, eqs = [], n = 0, mal = 0, vueltas = 0, pz = 0;
async function contexto() { // tickets abiertos y equipos: se releen cada 3 minutos. Nada de los tickets va al registro
  if (Date.now() - tT < 180e3) return; tT = Date.now();
  try { tks = Object.values((await leerTk(id, true)).t).filter(t => t.cash == null && t.fecha >= data.fecha && !(t.patas || []).some(p => p.res === "p" && !p.anul)); } catch (e) { console.log("contexto:", e && e.message) }
  try { const lv = await leer(id, "live.json", true); LIN = (lv || {}).lin || {}; eqs = (data.r || []).map(p => [p.n, p.eq]).concat(((lv || {}).games || []).flatMap(g => (g.tablas || []).flatMap(t => (t.rows || []).map(r => [String(r[0]).replace(/\s+(PG|SG|SF|PF|C|G|F)$/, ""), t.eq])))); } catch (e) { console.log("contexto:", e && e.message) }
}
/* ⏱ Raro que no juegue: lleva afuera mucho más de lo normal y nadie lo informó. Se avisa una vez por jugador */
const linDe = eq => LIN[((data.g || []).find(g => g[0] === eq || g[1] === eq) || [])[3]];
/* 🧊 Under de uno solo: hasta 2 avisos por partido, uno por minutos cortados y otro por partido roto */
const vale = eq => (e, q) => LP.ofrecido(data.r, linDe(eq), e, q);
const SOL = new Set();
async function solos(S, C) {
  const T = Object.fromEntries((C || []).map(c => [LP.triEspn(c.team.abbreviation), +c.score])), eqs2 = Object.keys(T); let k = 0; E.li = E.li || {};
  const V = LP.vistos(S), X = LP.limitados(V, LP.jugadasDe(S), rot, eq => T[eq] - T[eqs2.find(e => e !== eq)], vale(eqs2[0]));
  // ❄️ al registro: cada uno, la primera vez que aparece
  const nue = X.filter(x => !SOL.has(clave(x))); if (nue.length) try { const D = vacio(await leer(id, "solos.json", true)); if (anota(D, data.fecha, nue, V.ahora, linDe(eqs2[0]))) await escribir(id, { "solos.json": poda(D) }); nue.forEach(x => SOL.add(clave(x))); } catch (e) { mal++; }
  for (const x of X) { const g = eqs2.slice().sort().join("-") + (x.corto ? "-c" : "-r"); if (E.li[g]) continue; const [ti, cu] = LP.limTxt(x); if (await mandaM(ti, cu, "li-" + g, LK[x.eq] || BETANO, data.fecha + "|" + clave(x))) { E.li[g] = Date.now(); k++; } }
  return k;
}
/* 🚑 también queda anotado: si volvió o no, y si la línea estaba abierta */
async function anotaNV(a, t) { try { if (t == null) { const sb = await trae("/scoreboard?dates=" + data.fecha.replace(/-/g, "")), c = (sb.events || []).map(e => e.competitions[0]).find(c => c.competitors.some(x => LP.triEspn(x.team.abbreviation) === a.eq)), [m, s] = String(c.status.displayClock || "0").split(":"), q = c.status.period || 1; t = q <= 4 ? q * 12 - (s == null ? +m / 60 : +m + s / 60) : 48; }
  const D = vacio(await leer(id, "solos.json", true)), d = D.d[data.fecha] = D.d[data.fecha] || {}, k = LP.nvClave(a.n); if (d[k]) return; d[k] = LP.nvEntrada(a.n, a.eq, t, a.p); await escribir(id, { "solos.json": poda(D) }); } catch (e) { console.log("Registro 🚑:", e && e.message); } }
async function raros() {
  const sb = await trae("/scoreboard?dates=" + data.fecha.replace(/-/g, "")); let k = 0; E.r = E.r || {};
  for (const ev of sb.events || []) { const c = (ev.competitions || [])[0] || {}; if ((((c.status || {}).type) || {}).state !== "in" || c.status.period < 2) continue;
    const S = await trae("/summary?event=" + ev.id), d = Math.abs((c.competitors || []).reduce((s, x) => s + (x.homeAway === "home" ? +x.score : -x.score), 0));
    try { k += await solos(S, c.competitors); } catch (e) { mal++; }
    for (const a of globalThis.AMB.raros(S, { rot, med, dicho: E.r, d, r: data.r, tks, lin: linDe(LP.triEspn((((c.competitors || [])[0] || {}).team || {}).abbreviation)) })) if (await mandaNV(a, "raro-" + a.id, data.fecha + "|" + LP.nvClave(a.n))) { E.r[a.id] = Date.now(); k++; await anotaNV(a); } }
  return k;
}
const suma = () => { mal++; }, bluesky = (c, f) => leerBluesky(c, f, 40, suma), telegram = () => leerTelegram(LP.novedadTG, suma);
while (Date.now() < fin && enJuego().length) {
  await contexto(); await enlaces(); vueltas++;
  if (vueltas % 2) try { const k = await palizas(E); if (k) { pz += Math.floor(k); await escribir(id, { "ambulancia.json": E }); } } catch (e) { mal++; }
  if (vueltas % 2 === 0) try { const k = await raros(); if (k) { n += k; await escribir(id, { "ambulancia.json": E }); } } catch (e) { mal++; }
  try {
    const [rw, bm, tg] = await Promise.all([bluesky("rotowirenba", LP.novedad), bluesky("bbmalerts", LP.novedadBM), telegram()]), nvA = JSON.stringify(E.nv || []);
    if (tg.length) E.nv = tg.concat((E.nv || []).filter(v => !tg.some(t => t.ts === v.ts && t.n === v.n))).filter(v => Date.now() - v.ts < 4 * 36e5).sort((a, b) => a.ts - b.ts).slice(-60);
    const N = LP.unirNov(E.nv || [], rw, bm);
    const J = enJuego(), eqDe = q => { const x = eqs.find(e => LP.sameName(e[0], q)); return x && J.some(g => g.a === x[1] || g.b === x[1]) ? x[1] : null; };
    const antes = JSON.stringify(E.d), A = globalThis.AMB.avisos(N, E.d, { desde: Math.max(Math.min(...J.map(g => g.st)), Date.now() - 15 * 60e3), eqDe, med, tks, r: data.r, lin: linDe });
    for (const a of A) if (await mandaNV(a, "amb-" + a.id, data.fecha + "|" + LP.nvClave(a.n))) { n++; await anotaNV(a); }
    if (JSON.stringify(E.d) !== antes || JSON.stringify(E.nv || []) !== nvA || JSON.stringify(E.lk) !== JSON.stringify(LK)) { E.lk = { ...LK }; await escribir(id, { "ambulancia.json": E }); }
  } catch (e) { mal++; }
  await espera(20e3);
}
console.log(`Miré ${vueltas} veces (${mal} con error) · ${n} aviso(s) · ${pz} de paliza o descanso.`);
