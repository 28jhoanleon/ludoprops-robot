// ¿Subió la cuota de un ticket cargado en la app? Para cada ticket abierto de partidos que no empezaron, mira en Odds-API la cuota
// de bet365 de cada pata y compara el producto con el de la primera vez que lo vi. La cuota armada (Crear Apuesta) no la da nadie:
// se estima con la misma proporción (armada ese día × sueltas ahora ÷ sueltas ese día). Avisa solo al celular del dueño.
// Cada ticket se compara con SU casa: los de Betano, con las cuotas de Betano que trae LudoProps; nunca con las de bet365.
import { gistId, leer, escribir, avisar } from "./lib.mjs"; import { MERC, etiqueta, mismoJugador, eventoDe } from "./oddsapi.mjs"; const COMUN = globalThis.COMUN;
const KEY = (process.env.ODDSAPI_KEY || "").trim(), VER = process.env.VER, ahora = Date.now(), min = 60000; if (!KEY) process.exit(0);
const id = await gistId(), S = (await leer(id, "seg-cuotas.json")) || { t: {} };
if (!VER && ahora - (S.ts || 0) < 25 * min) { console.log("Cuotas de tickets: revisadas hace poco."); process.exit(0); }
const R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const abierto = t => t.estado === "pendiente", fte = t => t.casa === "Betano" ? "be" : t.casa === "bet365" ? "b3" : null; // de otras casas no tengo cuotas
const T = Object.values(R.r).filter(t => !(R.del || {})[t.id] && abierto(t) && fte(t) && t.cuota > 1 && (t.patas || []).length && t.patas.every(p => p.hora && Date.parse(p.hora) > ahora + 5 * min && (p.eqn || []).length === 2 && p.L != null));
let pedidos = 0; const get = async r => { pedidos++; const x = await fetch(`https://api.odds-api.io/v3${r}${r.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(KEY)}`, { signal: AbortSignal.timeout(20000) }); if (!x.ok) throw new Error("Odds-API " + x.status); return x.json(); };
if (!T.length) { console.log("Cuotas de tickets: ninguno por jugarse."); process.exit(0); }
const hs = T.flatMap(t => t.patas.map(p => Date.parse(p.hora))), iso = m => new Date(m).toISOString().slice(0, 19) + "Z";
const EV = await get(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(Math.min(...hs) - 3 * 3600e3)}&to=${iso(Math.max(...hs) + 3 * 3600e3)}&limit=5000`);
const ev = p => (eventoDe(Array.isArray(EV) ? EV : [], p.eqn[0], p.eqn[1], Date.parse(p.hora)) || {}).e;
const deP = new Map(); for (const t of T) if (fte(t) === "b3") for (const p of t.patas) { const e = ev(p); if (e) deP.set(p, e.id); }
const ids = [...new Set(deP.values())], O = {}; for (let i = 0; i < ids.length; i += 10) for (const o of await get(`/odds/multi?eventIds=${ids.slice(i, i + 10).join(",")}&bookmakers=Bet365`)) O[o.id] = (o.bookmakers || {}).Bet365 || [];
const cuotaDe = p => { let best = null, pts = 0, dos = 0; for (const m of O[deP.get(p)] || []) if (MERC[m.name] === p.s) for (const x of m.odds || []) { if (+x.hdp !== +p.L || !(+x.over > 1)) continue; const v = mismoJugador(etiqueta(x.label).n, p.jug); if (v > pts) { pts = v; best = +x.over; dos = 0; } else if (v && v === pts && +x.over !== best) dos = 1; } return pts >= 1 && !dos ? best : null; }; // dos jugadores posibles: ninguna cuota
// Betano: cuotas sueltas de la última lectura de LudoProps, solo si es de hace menos de 5 horas
const BE = new Map(), Tb = T.filter(t => fte(t) === "be");
if (Tb.length) { const dias = [...new Set(Tb.flatMap(t => t.patas.map(p => new Date(Date.parse(p.hora) - 3 * 3600e3).toISOString().slice(0, 10))))];
  for (const a of ["futbol.json", ...dias.map(d => `futuro-${d}.json`)]) { const D = await leer(id, a).catch(() => null); if (!D || !Array.isArray(D.partidos) || ahora - (D.ts || 0) > 5 * 3600e3) continue; for (const p of D.partidos) if (!BE.has(String(p.id))) BE.set(String(p.id), p.q || {}); } }
const cuotaBe = p => { const q = (BE.get(String(p.mid)) || {})[`${p.s}|${p.L}`], v = q && q[p.pid]; return v && +v[1] > 1 ? +v[1] : null; };
// Tope: la casa paga la armada por debajo de las sueltas multiplicadas, y más abajo cuantas más patas hay en un mismo partido.
// Medido con cuotas reales de bet365: 3 del mismo partido 0,77 (27/12, 141 contra 183); 2+2 de dos partidos 0,90 (126 contra 141).
const tope = t => COMUN.tope(t.patas.filter(p => !p.nulo), p => p.eqn.join("|"));
const f = v => String(Math.round(v * 10) / 10).replace(".", ","), av = [], vu = []; let con = 0;
for (const t of T) {
  const cs = t.patas.map(p => p.nulo ? 1 : fte(t) === "be" ? cuotaBe(p) : cuotaDe(p));
  if (S.t[t.id] && (S.t[t.id].f || "b3") !== fte(t)) delete S.t[t.id]; /* venía medido con la otra casa */
  if (S.t[t.id] && !(S.t[t.id].b > 0 && S.t[t.id].c0.every(c => c > 0))) delete S.t[t.id]; /* quedó guardado con una cuota faltante */
  if (cs.some(c => !c)) { if (S.t[t.id]) S.t[t.id].sin = 1; continue; } con++;
  // Si el ticket trae la cuota de cada pata y multiplicadas dan la suya, se compara contra esas y no contra las de la primera vez que lo vi
  const pc = t.patas.map(p => p.nulo ? 1 : +p.cuota || 0), pp = pc.reduce((a, b) => a * b, 1), suya = pp > 1 && Math.abs(pp / t.cuota - 1) <= 0.03;
  const prod = cs.reduce((a, b) => a * b, 1), b0 = suya ? pp : prod, k0 = suya ? pc : cs, x = S.t[t.id] || (S.t[t.id] = { b: b0, c0: k0, q: t.cuota, ts: ahora, f: fte(t) }); delete x.sin;
  if (x.q !== t.cuota) { x.q = t.cuota; x.b = b0; x.c0 = k0; delete x.av; delete x.avTs; } /* la rehiciste: arranca de nuevo */
  if (t.vuelve && suya && Math.abs(x.b / pp - 1) > 0.001) { x.b = pp; x.c0 = pc; } // la vieja se mide siempre contra lo que pagaba cuando la hiciste
  const kt = tope(t); if (!x.k) { x.k = 1; if (x.av) x.av = Math.round(Math.min(x.av, kt * x.b * x.av / t.cuota) * 1000) / 1000; } // el pico guardado antes del tope también se corrige, una sola vez
  x.r = Math.round(Math.min(prod / x.b, kt * prod / t.cuota) * 1000) / 1000; x.c = cs; x.u = ahora; const est = t.cuota * x.r;
  if (t.vuelve) { if (x.r <= 1.03 && !x.vAv) vu.push({ t, x, est }); else if (x.r > 1.12) delete x.vAv; continue; } // la vieja que quedó abierta: avisa una vez cuando vuelve a su cuota
  if (x.r >= 1.3 && x.r >= (x.av || 0) * 1.25) av.push({ t, x, est, k: cs.map((c, i) => [c / x.c0[i], i]).sort((a, b) => b[0] - a[0])[0][1] });
}
for (const k of Object.keys(S.t)) if (!R.r[k] || !abierto(R.r[k]) || (R.del || {})[k] || R.r[k].patas.every(p => Date.parse(p.hora) < ahora - 6 * 3600e3)) delete S.t[k];
S.ts = ahora; console.log(`Cuotas de tickets: ${T.length} por jugarse, ${con} con todas las patas con cuota (${Tb.length} son de Betano), ${ids.length} partidos, ${pedidos} pedidos, ${av.length} subieron.`);
if (VER) { const c = {}; for (const t of T) for (const p of fte(t) === "be" ? [] : t.patas) { const k = deP.has(p) ? (O[deP.get(p)] || []).some(m => MERC[m.name]) ? cuotaDe(p) ? "con cuota" : "sin esa línea" : "partido sin props" : "partido no encontrado"; c[k] = (c[k] || 0) + 1; } console.log("Patas:", JSON.stringify(c)); process.exit(0); }
const cuando = t => { const P = [...new Map(t.patas.map(p => [p.eqn.join(""), p])).values()], d = new Date(Math.min(...P.map(p => Date.parse(p.hora))) - 3 * 3600e3); return `${P.length === 1 ? P[0].eqn.join(" vs ") : P.length + " partidos"} · ${d.getUTCDate()}/${d.getUTCMonth() + 1} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
if (vu.length) for (const { t, x, est } of vu) if (await avisar(`💸 Volvió la cuota: mirá el cash de tu @${f(t.cuota)}`, `${cuando(t)}\n${t.patas.map(p => p.jug.split(" ").slice(-1)[0] + " " + (p.L + 0.5) + "+").join(", ")}\nAhora ~@${f(est)} en ${t.casa}: deberían volver a ofrecerte cerca de $${Math.round(t.stake).toLocaleString("es-AR")}.`, "vuelve|" + t.id, "./futbol/", "futbol").catch(() => 0)) x.vAv = 1;
if (av.length) await escribir(id, { "seg-cuotas.json": S }); // primero lo guardo: cuando toques el aviso, la app ya lo tiene
for (const { t, x, est, k } of av.slice(0, 5)) { const p = t.patas[k]; if (await avisar(`📈 Subió en ${t.casa}: @${f(t.cuota)} → ~@${f(est)}`, `${cuando(t)}\n${t.patas.map(p => p.jug.split(" ").slice(-1)[0] + " " + (p.L + 0.5) + "+").join(", ")}\nLa que más subió: ${p.jug} (${p.eq || p.eqn.join("–")}) @${f(x.c0[k])} → @${f(x.c[k])}. Si querés volver a armarla, mirá la cuota real en ${t.casa} (esta es estimada) y fijate que vaya a jugar.`, "sube-" + t.id, "./futbol/", "futbol").catch(() => false)) { x.av = x.r; x.avTs = Date.now(); } }
await escribir(id, { "seg-cuotas.json": S });
