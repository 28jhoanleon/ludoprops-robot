// 🚑 Mientras hay partidos de NBA, mira cada 20 segundos las noticias de RotoWire (Bluesky, público) y avisa al celular apenas alguien no vuelve o está en duda.
// Es el único aviso de NBA que pidió Jhoan. Dura 25 minutos y el tick vuelve a pedirlo, así queda siempre una corrida mirando.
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
const URLN = "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?limit=40&actor=rotowirenba.bsky.social", fin = Date.now() + 25 * 60e3, espera = ms => new Promise(r => setTimeout(r, ms));
if (!enJuego().length) { console.log("Sin partidos en juego."); process.exit(0); }
const med = ((await leer(id, "rot.json").catch(() => null)) || {}).med || {}, E0 = (await leer(id, "ambulancia.json")) || {}, E = E0.fecha === data.fecha ? E0 : { fecha: data.fecha, d: {} };
let tks = [], tT = 0, eqs = [], n = 0, mal = 0, vueltas = 0;
async function contexto() { // tickets abiertos y equipos: se releen cada 3 minutos. Nada de los tickets va al registro
  if (Date.now() - tT < 180e3) return; tT = Date.now();
  try { tks = Object.values((await leerTk(id, true)).t).filter(t => t.cash == null && t.fecha >= data.fecha && !(t.patas || []).some(p => p.res === "p" && !p.anul)); } catch { }
  try { const lv = await leer(id, "live.json", true); eqs = (data.r || []).map(p => [p.n, p.eq]).concat(((lv || {}).games || []).flatMap(g => (g.tablas || []).flatMap(t => (t.rows || []).map(r => [String(r[0]).replace(/\s+(PG|SG|SF|PF|C|G|F)$/, ""), t.eq])))); } catch { }
}
while (Date.now() < fin && enJuego().length) {
  await contexto(); await enlaces(); vueltas++;
  try {
    const r = await fetch(URLN, { signal: AbortSignal.timeout(10000), headers: { "cache-control": "no-cache" } }); if (!r.ok) throw new Error(r.status);
    const N = ((await r.json()).feed || []).map(x => { const v = LP.novedad(x.post.record.text); return v && { ...v, ts: +new Date(x.post.record.createdAt) }; }).filter(Boolean);
    const J = enJuego(), eqDe = q => { const x = eqs.find(e => LP.sameName(e[0], q)); return x && J.some(g => g.a === x[1] || g.b === x[1]) ? x[1] : null; };
    const antes = JSON.stringify(E.d), A = globalThis.AMB.avisos(N, E.d, { desde: Math.max(Math.min(...J.map(g => g.st)), Date.now() - 15 * 60e3), eqDe, med, tks });
    for (const a of A) if (await manda(a.titulo, a.cuerpo, "amb-" + a.id, LK[a.eq] || BETANO)) n++;
    if (JSON.stringify(E.d) !== antes || JSON.stringify(E.lk) !== JSON.stringify(LK)) { E.lk = { ...LK }; await escribir(id, { "ambulancia.json": E }); }
  } catch (e) { mal++; }
  await espera(20e3);
}
console.log(`Miré ${vueltas} veces (${mal} con error) · ${n} aviso(s).`);
