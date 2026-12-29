// Dibuja la tarjeta de /estadisticas como PNG (Telegram la baja desde esta dirección).
// GET /t.png?pid=<id LudoProps>&s=<mercado>&L=<línea>   → imagen
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import f500 from "./fonts/Inter_500Medium.ttf";
import f700 from "./fonts/Inter_700Bold.ttf";
import f800 from "./fonts/Inter_800ExtraBold.ttf";
import { tarjetaSVG } from "./tarjeta.mjs";
import { GIST } from "../gist.js";

let listo = null;
const iniciar = () => listo || (listo = initWasm(wasm));
const parteJug = pid => "0123456789abcdef"[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
const dec = str => str ? Array.from(str, c => c === "." ? null : parseInt(c, 36)) : [];
const decMin = str => { const o = []; for (let i = 0; i + 1 < (str || "").length; i += 2) { const t = str.slice(i, i + 2); o.push(t === ".." ? null : parseInt(t, 36)); } return o; };
export const MERCADO = { remates: "Remates", al_arco: "Remates al arco", atajadas: "Atajadas", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas" };
const LIN = { remates: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5], al_arco: [0.5, 1.5, 2.5], atajadas: [1.5, 2.5, 3.5, 4.5, 5.5], recibidas: [0.5, 1.5, 2.5, 3.5], faltas: [0.5, 1.5, 2.5], entradas: [0.5, 1.5, 2.5, 3.5] };
const POS = { POR: "Arquero", DEF: "Defensor", MED: "Mediocampista", DEL: "Delantero" };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const debug = url.pathname === "/d";
    if (url.pathname !== "/t.png" && !debug) return new Response("ok");
    const cache = caches.default, hit = !debug && await cache.match(req); if (hit) return hit;
    const pid = url.searchParams.get("pid"), s = url.searchParams.get("s") || "remates";
    if (!/^\d{1,12}$/.test(pid || "") || !MERCADO[s]) return new Response("pedido inválido", { status: 400 }); // no se dibuja nada que no exista
    const parte = await fetch(GIST + `jug-${parteJug(pid)}.json?t=` + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null);
    const x = parte && parte[pid]; if (!x || !x.s || !x.s[s]) return new Response("sin datos", { status: 404 });
    const serie = dec(x.s[s]), mins = decMin(x.min);
    // Rival y fecha de cada partido: lectura del equipo con el mismo ts que la del jugador
    let cols = null;
    if (x.eqId) { const E = await fetch(GIST + `jug-eq-${parteJug(String(x.eqId))}.json?t=` + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null); cols = E && E[x.eqId] && E[x.eqId][x.ts]; }
    const solo = x.v && x.v[s] ? dec(x.v[s]) : null;
    // Por defecto solo los partidos que arrancó de titular (como StatsHub); t=0 = todos. Si fue titular en menos de 5, todos.
    const ti = Array.from(x.ti || "", c => c === "." ? null : c === "1");
    const todos = serie.map((v, i) => ({ v, m: mins[i], c: cols && cols[i], tit: ti[i], sup: solo && solo[i] != null && v != null ? v - solo[i] : 0 })).filter(o => o.v != null);
    const tits = todos.filter(o => o.tit === true), pocos = tits.length < 5, modo = url.searchParams.get("t") === "0" || pocos ? "todos" : "tit";
    const g = (modo === "tit" ? tits : todos).slice(0, 10);
    const ult = g.map(o => o.v), lin = LIN[s] || [0.5, 1.5, 2.5];
    const pct = l => ult.filter(v => v > l).length / ult.length;
    let L = parseFloat(url.searchParams.get("L")); if (!(L >= 0 && L <= 20)) L = [...lin].reverse().find(l => pct(l) >= 0.5) ?? lin[0];
    const i0 = Math.max(0, lin.indexOf(L) - 1), lineas = lin.includes(L) ? lin.slice(i0, i0 + 4) : [L];
    const minOk = g.filter(o => o.m != null);
    // P90 de los partidos que muestro, y ventanas: temporada (desde el 1/7), últimos 5, 10 y 20
    const p90 = minOk.length && minOk.reduce((a, o) => a + o.m, 0) > 0 ? minOk.reduce((a, o) => a + o.v, 0) / minOk.reduce((a, o) => a + o.m, 0) * 90 : null;
    const lista = modo === "tit" ? tits : todos, hoy = new Date(), mesHoy = hoy.getUTCMonth() + 1;
    let anio = hoy.getUTCFullYear(), mesAnt = mesHoy; const temp = []; // arranca en el mes actual: un partido de diciembre visto en enero es del año anterior
    for (const o of lista) { if (!o.c || !o.c[0]) break; const mes = +o.c[0].slice(0, 2); if (mes > mesAnt) anio--; mesAnt = mes; // la lista va del más nuevo al más viejo
      const ini = mesHoy >= 7 ? hoy.getUTCFullYear() : hoy.getUTCFullYear() - 1; if (anio < ini || (anio === ini && mes < 7)) break; temp.push(o.v); }
    const ok = a => a.filter(v => v > L).length, tempK = (mesHoy >= 7 ? hoy.getUTCFullYear() : hoy.getUTCFullYear() - 1) % 100;
    const vent = [{ k: `${tempK}/${tempK + 1}`, a: ok(temp), b: temp.length }, ...[5, 10, 20].map(k => { const a = lista.slice(0, k).map(o => o.v); return { k: `Últ. ${k}`, a: ok(a), b: a.length, sel: k === 10 }; })];
    const prox = x.prox && x.prox.hora && Date.parse(x.prox.hora) > Date.now() - 3 * 3600e3 ? "vs " + (x.prox.riv || "?") + " · " + new Date(Date.parse(x.prox.hora) - 3 * 3600e3).toISOString().slice(5, 10).split("-").reverse().join("/") : null;
    if (debug) return new Response(JSON.stringify({ n: x.n, ts: x.ts, eqId: x.eqId, conRival: !!cols, modo, pocos, g }), { headers: { "Content-Type": "application/json" } });
    const svg = tarjetaSVG({ modo, pocos, p90, vent, tit: g.map(o => o.tit), n: x.n, eq: x.eq, pos: POS[x.pos] || "", merc: MERCADO[s] || s, ult, sup: g.map(o => o.sup), min: g.map(o => o.m), riv: g.map(o => o.c ? { r: o.c[2], f: o.c[0] ? o.c[0].slice(2) + "/" + o.c[0].slice(0, 2) : "", l: o.c[1], res: o.c[3] } : null), L, lineas, minProm: minOk.length ? Math.round(minOk.reduce((a, o) => a + o.m, 0) / minOk.length) : null, prox });
    const t0 = Date.now();
    await iniciar();
    const png = new Resvg(svg, { fitTo: { mode: "width", value: 900 }, font: { fontBuffers: [new Uint8Array(f500), new Uint8Array(f700), new Uint8Array(f800)], defaultFontFamily: "Inter", loadSystemFonts: false } }).render().asPng();
    const res = new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600", "X-Render-Ms": String(Date.now() - t0) } });
    ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  }
};
