// ¿Subió la cuota de un ticket cargado en la app? Para cada ticket abierto de partidos que no empezaron, mira en Odds-API la cuota
// de bet365 de cada pata y compara el producto con el de la primera vez que lo vi. La cuota armada (Crear Apuesta) no la da nadie:
// se estima con la misma proporción (armada ese día × sueltas ahora ÷ sueltas ese día). Avisa solo al celular del dueño.
import { gistId, leer, escribir, avisar } from "./lib.mjs"; import { MERC, norm, mismoEquipo, etiqueta, mismoJugador } from "./oddsapi.mjs";
const KEY = (process.env.ODDSAPI_KEY || "").trim(), VER = process.env.VER, ahora = Date.now(), min = 60000; if (!KEY) process.exit(0);
const id = await gistId(), S = (await leer(id, "seg-cuotas.json")) || { t: {} };
if (!VER && ahora - (S.ts || 0) < 25 * min) { console.log("Cuotas de tickets: revisadas hace poco."); process.exit(0); }
const R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const abierto = t => t.estado === "pendiente";
const T = Object.values(R.r).filter(t => !(R.del || {})[t.id] && abierto(t) && t.cuota > 1 && (t.patas || []).length && t.patas.every(p => p.hora && Date.parse(p.hora) > ahora + 5 * min && (p.eqn || []).length === 2 && p.L != null));
let pedidos = 0; const get = async r => { pedidos++; const x = await fetch(`https://api.odds-api.io/v3${r}${r.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(KEY)}`, { signal: AbortSignal.timeout(20000) }); if (!x.ok) throw new Error("Odds-API " + x.status); return x.json(); };
if (!T.length) { console.log("Cuotas de tickets: ninguno por jugarse."); process.exit(0); }
const hs = T.flatMap(t => t.patas.map(p => Date.parse(p.hora))), iso = m => new Date(m).toISOString().slice(0, 19) + "Z";
const EV = await get(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(Math.min(...hs) - 3 * 3600e3)}&to=${iso(Math.max(...hs) + 3 * 3600e3)}&limit=5000`);
const ev = p => (Array.isArray(EV) ? EV : []).find(x => Math.abs(Date.parse(x.date) - Date.parse(p.hora)) <= 3 * 3600e3 && ((mismoEquipo(x.home, p.eqn[0]) && mismoEquipo(x.away, p.eqn[1])) || (mismoEquipo(x.home, p.eqn[1]) && mismoEquipo(x.away, p.eqn[0]))));
const deP = new Map(); for (const t of T) for (const p of t.patas) { const e = ev(p); if (e) deP.set(p, e.id); }
const ids = [...new Set(deP.values())], O = {}; for (let i = 0; i < ids.length; i += 10) for (const o of await get(`/odds/multi?eventIds=${ids.slice(i, i + 10).join(",")}&bookmakers=Bet365`)) O[o.id] = (o.bookmakers || {}).Bet365 || [];
const cuotaDe = p => { let best = null, pts = 0; for (const m of O[deP.get(p)] || []) if (MERC[m.name] === p.s) for (const x of m.odds || []) { if (+x.hdp !== +p.L || !(+x.over > 1)) continue; const v = mismoJugador(etiqueta(x.label).n, norm(p.jug)); if (v > pts) { pts = v; best = +x.over; } } return pts >= 1 ? best : null; };
const f = v => String(Math.round(v * 10) / 10).replace(".", ","), av = []; let con = 0;
for (const t of T) {
  const cs = t.patas.map(p => p.nulo ? 1 : cuotaDe(p)); if (cs.some(c => !c)) { if (S.t[t.id]) S.t[t.id].sin = 1; continue; } con++;
  const prod = cs.reduce((a, b) => a * b, 1), x = S.t[t.id] || (S.t[t.id] = { b: prod, c0: cs, q: t.cuota, ts: ahora }); delete x.sin;
  if (x.q !== t.cuota) { x.q = t.cuota; x.b = prod; x.c0 = cs; }
  x.r = Math.round(prod / x.b * 1000) / 1000; x.c = cs; x.u = ahora; const est = t.cuota * x.r;
  if (x.r >= 1.3 && x.r >= (x.av || 0) * 1.25) av.push({ t, x, est, k: cs.map((c, i) => [c / x.c0[i], i]).sort((a, b) => b[0] - a[0])[0][1] });
}
for (const k of Object.keys(S.t)) if (!R.r[k] || !abierto(R.r[k]) || (R.del || {})[k] || R.r[k].patas.every(p => Date.parse(p.hora) < ahora - 6 * 3600e3)) delete S.t[k];
S.ts = ahora; console.log(`Cuotas de tickets: ${T.length} por jugarse, ${con} con todas las patas en bet365, ${ids.length} partidos, ${pedidos} pedidos, ${av.length} subieron.`);
if (VER) { const c = {}; for (const t of T) for (const p of t.patas) { const k = deP.has(p) ? (O[deP.get(p)] || []).some(m => MERC[m.name]) ? cuotaDe(p) ? "con cuota" : "sin esa línea" : "partido sin props" : "partido no encontrado"; c[k] = (c[k] || 0) + 1; } console.log("Patas:", JSON.stringify(c)); process.exit(0); }
if (av.length) await escribir(id, { "seg-cuotas.json": S }); // primero lo guardo: cuando toques el aviso, la app ya lo tiene
for (const { t, x, est, k } of av.slice(0, 5)) { const p = t.patas[k]; if (await avisar(`📈 Subió: @${f(t.cuota)} → ~@${f(est)}`, `${t.patas.map(p => p.jug.split(" ").slice(-1)[0] + " " + (p.L + 0.5) + "+").join(", ")}\nLa que más subió: ${p.jug} (${p.eq || p.eqn.join("–")}) @${f(x.c0[k])} → @${f(x.c[k])}. Si querés volver a armarla, mirá la cuota real en bet365 (esta es estimada) y fijate que vaya a jugar.`, "sube-" + t.id, "./futbol/", "futbol").catch(() => false)) { x.av = x.r; x.avTs = Date.now(); } }
await escribir(id, { "seg-cuotas.json": S });
