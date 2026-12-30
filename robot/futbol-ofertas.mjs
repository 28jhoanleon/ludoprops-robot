// Lo que la app te ofrece (Simples, Tickets de valor, Combis y Techo) y de dónde salió cada ticket del registro.
// 1) Corre el mismo análisis que la web sobre futbol.json y los futuro-*.json y guarda las ofertas en ofertas.json
//    (se acumulan: un ticket que viste a la mañana sigue contando aunque a la tarde la app arme otro).
// 2) Marca cada ticket del registro: orig "app" (las mismas patas que un ticket que ofreció la app o que armaste con
//    "Armar en Betano"), "mixto" (al menos la mitad de las patas son recomendaciones de la app) o "propio".
import "../docs/comun.js";
import { gistId, leer } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" };
const g = await (await fetch(`${API}/gists/${id}`, { headers: H })).json();
const arch = Object.keys(g.files || {}).filter(f => f === "futbol.json" || /^futuro-\d{4}-\d\d-\d\d\.json$/.test(f));
const [AU, RG, XI, OF0, BK] = await Promise.all(["auditoria.json", "reg.json", "xi.json", "ofertas.json", "bk.json"].map(f => leer(id, f)));
const LEGS = Object.values((RG && RG.r) || {}).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const CAL = FB.calibracion(AU || {}, LEGS).f;
const OF = OF0 || { t: {}, s: {} }; OF.desde = OF.desde || Date.now(); // desde cuándo se anotan las ofertas // t: clave del ticket → { c: categoría, ts }, s: clave de pata → ts (Simples y patas de tickets)
const kP = (pid, s, L) => `${pid}|${s}|${L}`, kT = ks => [...new Set(ks)].sort().join(",");
let nuevas = 0;
for (const f of arch) {
  const D = await leer(id, f); if (!D || D.v !== 2) continue;
  if (f === "futbol.json") FB.aplicarXI(D, XI || {});
  const A = FB.analizar(D, {}, CAL); if (!A) continue;
  for (const e of A.picks || []) { const k = kP(e.j.id, e.s, e.L); if (!OF.s[k]) { OF.s[k] = Date.now(); nuevas++; } }
  for (const [cat, L] of [["Valor", A.tickets], ["Combi", A.comb], ["Techo", A.techo], ["Soñadora", (A.armados || []).filter(t => t.k === "sonadora")]]) for (const t of L || []) {
    const k = kT(t.patas.map(e => kP(e.j.id, e.s, e.L))); if (!OF.t[k]) { OF.t[k] = { c: cat + (t.titulo ? " · " + t.titulo : ""), ts: Date.now() }; nuevas++; }
    for (const e of t.patas) { const kp = kP(e.j.id, e.s, e.L); if (!OF.s[kp]) OF.s[kp] = Date.now(); }
  }
}
// Lo armado con el botón "Armar en Betano" (bk.json: "mid|pid|stat|linea,...")
for (const [k, v] of Object.entries(BK || {})) { if (v.err) continue; const kk = kT(k.split(",").map(x => { const [, pid, s, L] = x.split("|"); return kP(pid, s, +L); })); if (!OF.t[kk]) { OF.t[kk] = { c: "Armado en Betano desde la app", ts: v.ts || Date.now() }; nuevas++; } }
for (const tipo of ["t", "s"]) for (const [k, v] of Object.entries(OF[tipo])) if (Date.now() - (v.ts || v) > 6 * 86400e3) delete OF[tipo][k];
// Guardar (releo y uno, por si corre otro al mismo tiempo)
const { escribir } = await import("./lib.mjs");
const ahora = (await leer(id, "ofertas.json")) || { t: {}, s: {} };
await escribir(id, { "ofertas.json": { desde: ahora.desde || OF.desde, t: { ...ahora.t, ...OF.t }, s: { ...ahora.s, ...OF.s } } });
console.log(`Ofertas: ${Object.keys(OF.t).length} tickets, ${Object.keys(OF.s).length} patas (${nuevas} nuevas)`);
// Marcar el origen de los tickets del registro que todavía no lo tienen (o que eran "propio" y ahora coinciden)
const parches = [];
for (const t of Object.values((RG && RG.r) || {})) {
  if (RG.del && RG.del[t.id]) continue; if (t.orig === "app") continue;
  const ps = (t.patas || []).filter(p => p.pid && p.s && p.L != null); if (!ps.length || ps.length < (t.patas || []).length) continue;
  const k = kT(ps.map(p => kP(p.pid, p.s, p.L)));
  let orig = null, origT = null;
  if (OF.t[k]) { orig = "app"; origT = OF.t[k].c; }
  else if (ps.length === 1 && OF.s[k]) { orig = "app"; origT = "Simples"; }
  else if ((t.ts || 0) < OF.desde) continue; // antes de empezar a anotar las ofertas: solo marco los que coinciden seguro
  else { const n = ps.filter(p => OF.s[kP(p.pid, p.s, p.L)]).length; orig = n * 2 >= ps.length ? "mixto" : "propio"; origT = `${n} de ${ps.length} patas recomendadas por la app`; }
  if (orig !== t.orig || origT !== t.origT) parches.push({ id: t.id, t: { orig, origT } });
}
console.log(`Origen: ${parches.length} tickets para marcar`);
if (parches.length && process.env.SECO !== "1") execFileSync("node", ["robot/futbol-reg.mjs"], { stdio: "inherit", env: { ...process.env, CAMBIOS: JSON.stringify({ parches }) } });
