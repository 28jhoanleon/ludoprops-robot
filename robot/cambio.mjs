// 🔄 "Cambió su juego": quién empezó a tirar de tres y a quién le subieron mucho los minutos. Una vez por día, con los box scores de ESPN (cambio.json).
// Reglas medidas el 26/12 con 453 partidos: el que casi no tiraba de tres y empezó, volvió a tirar en 42 de 49; con 8+ minutos más, los mantuvo el 71%.
import { gistId, leer, escribir, LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = 45, j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { } return null; };
const id = await gistId(), C = (await leer(id, "cambio.json").catch(() => null)) || {}, hoy = LP.artParts().fecha;
if (C.fecha === hoy && !process.env.FORZAR) { console.log("Cambió su juego: ya está el de hoy"); process.exit(0); }
const D = [...Array(DIAS)].map((_, i) => new Date(Date.parse(hoy + "T12:00:00Z") - (DIAS - i) * 864e5).toISOString().slice(0, 10)), H = {}; let np = 0, mal = 0, abiertos = 0;
for (let i = 0; i < D.length; i += 3) for (const [f, L] of await Promise.all(D.slice(i, i + 3).map(async f => { const sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, "")); if (!sb) { mal++; return [f, []]; } const E = (sb.events || []).filter(e => (e.season || {}).type != 1); if (E.some(e => e.status.type.state === "in")) abiertos++;
  return [f, await Promise.all(E.filter(e => e.status.type.state === "post").map(e => j(B + "summary?event=" + e.id)))]; }))) for (const S of L) { if (!S) { mal++; continue; } np++; LP.sumaCaja(H, S, f); }
if (mal > 3 || np < 60) throw new Error(`faltan partidos de ESPN (${np} leídos, ${mal} fallidos): dejo la lista anterior`);
const L = LP.cambios(H, hoy), R = C.reg || {}; // reg: lo que se avisó cada día y qué hizo después
for (const [f, X] of Object.entries(R)) for (const x of X) if (x.r == null) { const o = Object.values(H).find(o => o.n === x.n), y = o && o.v.find(v => v.f === f); if (y) x.r = [y.m, y.t, y.min]; }
if (!abiertos) R[hoy] = L.map(x => ({ n: x.n, eq: x.eq, k: x.k }));
for (const f of Object.keys(R).sort().slice(0, -60)) delete R[f];
await escribir(id, { "cambio.json": { fecha: abiertos ? "" : hoy, ts: Date.now(), L, reg: R } }); // con un partido todavía en juego, se rehace en la próxima vuelta
const Z = Object.values(R).flat().filter(x => x.r), T = Z.filter(x => x.k === "t3");
console.log(`Cambió su juego: ${np} partidos · tiran de tres ${L.filter(x => x.k === "t3").length} · más minutos ${L.filter(x => x.k === "min").length} · medidos ${T.length}, volvieron a tirar ${T.filter(x => x.r[1] > 0).length}, metieron ${T.filter(x => x.r[0] > 0).length}`);
for (const x of L) console.log(`  ${x.k} ${x.n} (${x.eq}) antes ${x.an} · ${x.u.map(v => x.k === "t3" ? v[0] + "/" + v[1] : v[2]).join(" ")}`);
