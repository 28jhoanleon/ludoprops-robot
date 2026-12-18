// Dibuja la tarjeta de /estadisticas como PNG (Telegram la baja desde esta dirección).
// GET /t.png?pid=<id LudoProps>&s=<mercado>&L=<línea>   → imagen
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import f500 from "./fonts/Inter_500Medium.ttf";
import f700 from "./fonts/Inter_700Bold.ttf";
import f800 from "./fonts/Inter_800ExtraBold.ttf";
import { tarjetaSVG } from "./tarjeta.mjs";

let listo = null;
const iniciar = () => listo || (listo = initWasm(wasm));
const GIST = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/";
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
    const parte = await fetch(GIST + `jug-${parteJug(pid)}.json?t=` + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null);
    const x = parte && parte[pid]; if (!x || !x.s || !x.s[s]) return new Response("sin datos", { status: 404 });
    const serie = dec(x.s[s]), mins = decMin(x.min);
    // Rival y fecha de cada partido: lectura del equipo con el mismo ts que la del jugador
    let cols = null;
    if (x.eqId) { const E = await fetch(GIST + `jug-eq-${parteJug(String(x.eqId))}.json?t=` + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null); cols = E && E[x.eqId] && E[x.eqId][x.ts]; }
    const g = serie.map((v, i) => ({ v, m: mins[i], c: cols && cols[i] })).filter(o => o.v != null).slice(0, 10);
    // Colores oficiales del rival (los junta el robot del calendario desde ESPN)
    const COL = cols ? (await fetch(GIST + "colores.json?t=" + Math.floor(Date.now() / 36e5)).then(r => r.ok ? r.json() : null).catch(() => null)) || {} : {};
    const nC = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const RUIDO = /^(fc|afc|cf|sc|ac|ad|as|ss|ssc|cd|ud|club|de|del|the|city|united|real|sporting|athletic|1)$/;
    const color = n => { const k = nC(n); if (COL[k]) return COL[k]; const w = k.split(" ").filter(t => t.length > 2 && !RUIDO.test(t)); if (!w.length) return null;
      const c = Object.keys(COL).filter(key => w.every(t => key.split(" ").includes(t))); return c.length ? COL[c.sort((a, b) => a.length - b.length)[0]] : null; };
    const ult = g.map(o => o.v), lin = LIN[s] || [0.5, 1.5, 2.5];
    const pct = l => ult.filter(v => v > l).length / ult.length;
    let L = parseFloat(url.searchParams.get("L")); if (isNaN(L)) L = [...lin].reverse().find(l => pct(l) >= 0.5) ?? lin[0];
    const i0 = Math.max(0, lin.indexOf(L) - 1), lineas = lin.includes(L) ? lin.slice(i0, i0 + 4) : [L];
    const minOk = g.filter(o => o.m != null);
    const prox = x.prox && x.prox.hora && Date.parse(x.prox.hora) > Date.now() - 3 * 3600e3 ? "vs " + (x.prox.riv || "?") + " · " + new Date(Date.parse(x.prox.hora) - 3 * 3600e3).toISOString().slice(5, 10).split("-").reverse().join("/") : null;
    if (debug) return new Response(JSON.stringify({ n: x.n, ts: x.ts, eqId: x.eqId, conRival: !!cols, g }), { headers: { "Content-Type": "application/json" } });
    const svg = tarjetaSVG({ n: x.n, eq: x.eq, pos: POS[x.pos] || "", merc: MERCADO[s] || s, ult, min: g.map(o => o.m), riv: g.map(o => o.c ? { r: o.c[2], f: o.c[0] ? o.c[0].slice(2) + "/" + o.c[0].slice(0, 2) : "", l: o.c[1], res: o.c[3], c: color(o.c[2]) } : null), L, lineas, minProm: minOk.length ? Math.round(minOk.reduce((a, o) => a + o.m, 0) / minOk.length) : null, prox });
    const t0 = Date.now();
    await iniciar();
    const png = new Resvg(svg, { fitTo: { mode: "width", value: 900 }, font: { fontBuffers: [new Uint8Array(f500), new Uint8Array(f700), new Uint8Array(f800)], defaultFontFamily: "Inter", loadSystemFonts: false } }).render().asPng();
    const res = new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600", "X-Render-Ms": String(Date.now() - t0) } });
    ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  }
};
