// 🔎 A mano: las líneas "más" más parejas de hoy para armar (titular, sin lesión), con lo que hizo en los últimos 20
import { LP, gistId, leer, calibrar } from "./lib.mjs";
const id = await gistId(), d = await leer(id, "data.json"), log = x => console.log("» " + x); await calibrar(id);
const F = LP.adjuntar(LP.expandir(d.r).map(p => ({ ...p, fecha: d.fecha, un: d.un })), d), por = {}; F.forEach(p => por[p.id + "|" + LP.pkOf(p)] = p);
log(`hoy ${d.fecha} leído ${new Date(d.ts).toISOString()} · ${F.length} líneas · partidos ${JSON.stringify(d.g)}`);
const C = [], pon = (p, l, cb, c3) => { const pk = LP.pkOf(p); if (/^1q_/.test(pk) || !["pts", "reb", "ast", "fg3m", "pra", "pr", "pa", "ra"].includes(pk)) return; if (p.les || /suplente/i.test(p.mn || "")) return; const V = (p.v || []).slice(-20); if (V.length < 12) return; const h20 = V.filter(x => x > l).length, h10 = V.slice(-10).filter(x => x > l).length; const q = Math.max(cb || 0, c3 || 0); if (q < 1.25 || h10 < 7 || h20 / V.length < .65) return; C.push({ p, pk, l, cb, c3, h10, h20, n: V.length, v: V.slice(-10), s: h20 / V.length * .6 + h10 / 10 * .4 }); };
F.forEach(p => pon(p, p.l, p.cb, p.c3)); for (const x of d.dif || []) { const p = por[x[0] + "|" + x[1]]; if (p && !x[3]) pon(p, x[2], x[4], x[5]); }
const b = {}; C.sort((x, y) => y.s * Math.max(y.cb || 0, y.c3 || 0) - x.s * Math.max(x.cb || 0, x.c3 || 0)); const S = C.filter(c => { const k = c.p.n; b[k] = (b[k] || 0) + 1; return b[k] <= 3; });
for (const c of S.slice(0, 75)) log(`${c.p.n} (${c.p.eq} vs ${c.p.rv}) ${c.l + .5}+ ${c.pk} · ${c.h10}/10 ${c.h20}/${c.n} · Bet ${c.cb || "-"} b365 ${c.c3 || "-"} · temp ${c.p.t} dvp ${c.p.dvp} · ${c.p.mn} · ${c.v.join(" ")}`);
