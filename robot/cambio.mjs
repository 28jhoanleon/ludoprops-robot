// 🔄 "Cambió su juego": quién empezó a tirar de tres y a quién le subieron mucho los minutos. Una vez por día, con los box scores de ESPN (cambio.json).
// Reglas medidas el 26/12 con 453 partidos: el que casi no tiraba de tres y empezó, volvió a tirar en 42 de 49; con 8+ minutos más, los mantuvo el 71%.
import { gistId, leer, escribir, LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", DIAS = 45, j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("inicio:", e && e.message) } return null; };
const id = await gistId(), C = (await leer(id, "cambio.json").catch(() => null)) || {}, hoy = LP.artParts().fecha;
// El parte de lesionados se mira en cada vuelta: si vuelve el compañero, el cambio puede terminarse
const I = await j(B + "injuries"), parte = I && (I.injuries || []).length ? LP.parteEspn(I) : null;
const conParte = L => { if (parte) for (const x of L) { x.es = parte(x.n); for (const a of x.fa || []) a.e = parte(a.n); } else for (const x of L) for (const a of x.fa || []) a.e = a.e || "?"; return L; };
if (C.fecha === hoy && !process.env.FORZAR) {
  const antes = JSON.stringify(C.L); conParte(C.L || []); if (parte) C.pt = Date.now(); await escribir(id, { "cambio.json": C }); console.log("Cambió su juego: ya está el de hoy; lesionados " + (parte ? (antes === JSON.stringify(C.L) ? "sin cambios" : "actualizados") : "sin respuesta de ESPN")); process.exit(0); }
const D = [...Array(DIAS)].map((_, i) => new Date(Date.parse(hoy + "T12:00:00Z") - (DIAS - i) * 864e5).toISOString().slice(0, 10)), H = {}, T = {}; let np = 0, mal = 0, abiertos = 0;
for (let i = 0; i < D.length; i += 3) for (const [f, L] of await Promise.all(D.slice(i, i + 3).map(async f => { const sb = await j(B + "scoreboard?dates=" + f.replace(/-/g, "")); if (!sb) { mal++; return [f, []]; } const E = (sb.events || []).filter(e => (e.season || {}).type != 1); if (E.some(e => e.status.type.state === "in")) abiertos++;
  return [f, await Promise.all(E.filter(e => e.status.type.state === "post").map(e => j(B + "summary?event=" + e.id)))]; }))) for (const S of L) { if (!S) { mal++; continue; } np++; LP.sumaCaja(H, S, f, T); }
if (mal > 3 || np < 60) throw new Error(`faltan partidos de ESPN (${np} leídos, ${mal} fallidos): dejo la lista anterior`);
const L = conParte(LP.cambios(H, hoy, T)), R = C.reg || {}; // reg: lo que se avisó cada día y qué hizo después
for (const [f, X] of Object.entries(R)) for (const x of X) if (x.r == null) { const o = Object.values(H).find(o => o.n === x.n), y = o && o.v.find(v => v.f === f); if (y) x.r = [y.m, y.t, y.min, y.pts, y.reb, y.ast]; }
if (!abiertos) R[hoy] = L.map(x => ({ n: x.n, eq: x.eq, k: x.k, ...(x.sg ? { sg: x.sg } : {}) }));
for (const f of Object.keys(R).sort().slice(0, -60)) delete R[f];
await escribir(id, { "cambio.json": { fecha: abiertos ? "" : hoy, ts: Date.now(), pt: parte ? Date.now() : 0, L, reg: R } }); // con un partido todavía en juego, se rehace en la próxima vuelta
const Z = Object.values(R).flat().filter(x => x.r), Y = Z.filter(x => x.k === "t3");
console.log(`Cambió su juego: ${np} partidos · tiran de tres ${L.filter(x => x.k === "t3").length} · más minutos ${L.filter(x => x.k === "min").length} · medidos ${Y.length}, volvieron a tirar ${Y.filter(x => x.r[1] > 0).length}, metieron ${Y.filter(x => x.r[0] > 0).length}`);
for (const x of L) console.log(`  ${x.k} ${x.n} (${x.eq}) antes ${x.an} · ${x.u.map(v => x.k === "t3" ? v[0] + "/" + v[1] : v[2]).join(" ")} · ${x.sg ? x.sg.N + "+ " + x.sg.k : "sin jugada"}${x.es ? " · ÉL " + x.es : ""}${(x.fa || []).map(a => ` · sin ${a.n} (${a.e || "ya no figura"})`).join("")}`);
