// 🚑 Mientras hay partidos de NBA, mira cada 20 segundos las noticias de RotoWire (Bluesky, público) y avisa al celular apenas alguien no vuelve o está en duda.
// También avisa cuando hay una 🧹 combinada de paliza. (apagado) Y los 🧪 menos del descanso. Quedan dos avisos de NBA: 🚑 y 🧪. Dura 25 minutos y el tick vuelve a pedirlo, así queda siempre una corrida mirando.
import { LP, gistId, leer, leerTk, escribir, avisar } from "./lib.mjs";
import "./ambulancia-lib.js"; import { enlacesBetano } from "./enlaces.mjs";
const BETANO = "https://www.betano.bet.ar/live/"; // si no hay enlace del partido
// El aviso abre nuestra página con el botón: un aviso no puede abrir la app de Betano solo, un toque en un enlace sí
const boton = (t, c, u) => "https://28jhoanleon.github.io/ludoprops-robot/abrir.html?" + new URLSearchParams({ u, t, c });
const manda = (t, c, tag, u) => avisar(t, c, tag, boton(t, c, u));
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
  try { tks = Object.values((await leerTk(id, true)).t).filter(t => t.cash == null && t.fecha >= data.fecha && !(t.patas || []).some(p => p.res === "p" && !p.anul)); } catch { }
  try { const lv = await leer(id, "live.json", true); LIN = (lv || {}).lin || {}; eqs = (data.r || []).map(p => [p.n, p.eq]).concat(((lv || {}).games || []).flatMap(g => (g.tablas || []).flatMap(t => (t.rows || []).map(r => [String(r[0]).replace(/\s+(PG|SG|SF|PF|C|G|F)$/, ""), t.eq])))); } catch { }
}
/* ⏱ Raro que no juegue: lleva afuera mucho más de lo normal y nadie lo informó. Se avisa una vez por jugador */
const linDe = eq => LIN[((data.g || []).find(g => g[0] === eq || g[1] === eq) || [])[3]];
/* 🧊 Under de uno solo: hasta 2 avisos por partido, uno por minutos cortados y otro por partido roto */
const vale = eq => (e, q) => LP.ofrecido(data.r, linDe(eq), e, q);
async function solos(S, C) {
  const T = Object.fromEntries((C || []).map(c => [LP.triEspn(c.team.abbreviation), +c.score])), eqs2 = Object.keys(T); let k = 0; E.li = E.li || {};
  for (const x of LP.limitados(LP.vistos(S), LP.jugadasDe(S), rot, eq => T[eq] - T[eqs2.find(e => e !== eq)], vale(eqs2[0]))) { const g = eqs2.slice().sort().join("-") + (x.corto ? "-c" : "-r"); if (E.li[g]) continue; const [ti, cu] = LP.limTxt(x); if (await manda(ti, cu, "li-" + g, LK[x.eq] || BETANO)) { E.li[g] = Date.now(); k++; } }
  return k;
}
async function raros() {
  const sb = await trae("/scoreboard?dates=" + data.fecha.replace(/-/g, "")); let k = 0; E.r = E.r || {};
  for (const ev of sb.events || []) { const c = (ev.competitions || [])[0] || {}; if ((((c.status || {}).type) || {}).state !== "in" || c.status.period < 2) continue;
    const S = await trae("/summary?event=" + ev.id), d = Math.abs((c.competitors || []).reduce((s, x) => s + (x.homeAway === "home" ? +x.score : -x.score), 0));
    try { k += await solos(S, c.competitors); } catch (e) { mal++; }
    for (const a of globalThis.AMB.raros(S, { rot, med, dicho: E.r, d, r: data.r, tks, lin: linDe(LP.triEspn((((c.competitors || [])[0] || {}).team || {}).abbreviation)) })) if (await manda(a.titulo, a.cuerpo, "raro-" + a.id, LK[a.eq] || BETANO)) { E.r[a.id] = Date.now(); k++; } }
  return k;
}
/* 📣 Canal público de Telegram (página web abierta, sin cuenta). Del texto solo se usa nombre, estado y zona: nada de lo que escriban pasa al aviso. Si falla, sigue RotoWire solo */
const lim = s => s.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");
let malT = 0, desT = 0;
async function telegram() {
  if (Date.now() < desT) return [];
  try { const r = await fetch("https://t.me/s/nba_injurynews", { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); malT = 0;
    return (await r.text()).split('class="tgme_widget_message_wrap').slice(1).map(b => { const v = LP.novedadTG(lim((b.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "")), ts = +new Date((b.match(/<time datetime="([^"]+)"/) || [])[1]); return v && ts ? { n: v.n, k: v.k, x: v.x.slice(0, 90), ts } : null; }).filter(Boolean);
  } catch (e) { mal++; if (++malT >= 3) desT = Date.now() + 5 * 60e3; return []; } // si no quiere contestar, se lo deja tranquilo 5 minutos
}
async function bluesky(c, lee) { try { const r = await fetch("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?limit=40&actor=" + c + ".bsky.social", { signal: AbortSignal.timeout(8000), headers: { "cache-control": "no-cache" } }); if (!r.ok) throw new Error(r.status); return ((await r.json()).feed || []).map(x => { const v = !x.reason && lee(x.post.record.text); return v && { ...v, ts: +new Date(x.post.record.createdAt) }; }).filter(Boolean); } catch (e) { mal++; return []; } }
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
    for (const a of A) if (await manda(a.titulo, a.cuerpo, "amb-" + a.id, LK[a.eq] || BETANO)) n++;
    if (JSON.stringify(E.d) !== antes || JSON.stringify(E.nv || []) !== nvA || JSON.stringify(E.lk) !== JSON.stringify(LK)) { E.lk = { ...LK }; await escribir(id, { "ambulancia.json": E }); }
  } catch (e) { mal++; }
  await espera(20e3);
}
console.log(`Miré ${vueltas} veces (${mal} con error) · ${n} aviso(s) · ${pz} de paliza o descanso.`);
