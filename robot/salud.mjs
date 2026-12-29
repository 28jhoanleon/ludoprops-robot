// Vigila los robots de las dos apps. Corre con el tick (cada 10 min) y también por su cuenta (vigia.yml, cada 30 min), por si el que se frenó es el tick:
//  1) los horarios de GitHub fallan seguido: si a un robot se le pasó el turno, lo arranco yo
//  2) si algo queda roto (falla repetida, datos viejos o vacíos), lo escribo en salud.json: la app lo muestra y te llega un aviso
import { gistId, leer, escribir, avisar, cifrarViejos, COMUN } from "./lib.mjs";
import { ROBOTS, mirar, datosFlojos, MIN } from "./salud-lib.mjs";
const REPO = process.env.GITHUB_REPOSITORY || "28jhoanleon/ludoprops-robot", B = `https://api.github.com/repos/${REPO}/actions/workflows/`;
const H = { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" }, ahora = Date.now();
const P = [];
for (const r of ROBOTS) {
  try {
    const q = await COMUN.pedir(B + r.wf + "/runs?branch=main&per_page=8", { headers: H }); if (!q.ok) { console.log(r.wf, q.status); continue; }
    const o = mirar(r, (await q.json()).workflow_runs || [], ahora);
    if (o.arrancar) { const d = await COMUN.pedir(B + r.wf + "/dispatches", { method: "POST", headers: H, body: JSON.stringify({ ref: "main" }), intentos: 1 }); console.log(`${r.wf}: atrasado ${o.min} min → ${d.status === 204 ? "arrancado" : "no pude (" + d.status + ")"}`); }
    if (o.msg) P.push({ k: r.wf, msg: o.msg });
  } catch (e) { console.log(r.wf, e.message); }
}
const id = await gistId();
try { const n = await cifrarViejos(id); if (n) console.log(`🔒 Formato al día en ${n} archivo(s).`); } catch (e) { console.log("Cifrar lo viejo:", e.message); }
P.push(...datosFlojos({ futbol: await leer(id, "futbol.json").catch(() => null), nba: await leer(id, "data.json").catch(() => null) }, ahora));
const V = (await leer(id, "salud.json")) || { p: [] }, antes = new Map((V.p || []).map(x => [x.k, x]));
for (const x of P) { const a = antes.get(x.k); x.desde = a ? a.desde : ahora; x.av = a ? a.av : 0;
  if (!x.av && ahora - x.desde > 15 * MIN) x.av = (await avisar("⚠️ Un robot de la app está fallando", x.msg, "salud-" + x.k, /^NBA/.test(x.msg) ? "./" : "./futbol/", "futbol").catch(() => false)) ? 1 : 0; }
if (JSON.stringify(P) !== JSON.stringify(V.p)) await escribir(id, { "salud.json": { ts: ahora, p: P } });
console.log(P.length ? "Problemas: " + P.map(x => x.msg).join(" · ") : "Salud: todo bien.");
