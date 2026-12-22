// Vigila los robots de fútbol (corre con el tick, cada 10 min):
//  1) los horarios de GitHub fallan seguido: si a un robot se le pasó el turno, lo arranco yo
//  2) si algo queda roto (falla repetida, cuenta suspendida), lo escribo en salud.json: la app lo muestra y te llega un aviso
import { gistId, leer, escribir, avisar } from "./lib.mjs";
const REPO = process.env.GITHUB_REPOSITORY || "28jhoanleon/ludoprops-robot", B = `https://api.github.com/repos/${REPO}/actions/workflows/`;
const H = { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" }, ahora = Date.now(), MIN = 60e3;
// turnos: minutos del día (UTC) en que tiene que correr
const cada = (m, hs) => hs.map(h => h * 60 + m);
const ROBOTS = [
  { wf: "futbol.yml", n: "Cuotas y partidos", t: cada(40, [11, 14, 16, 18, 20, 23]) },
  { wf: "futbol-calendario.yml", n: "Calendario", t: cada(23, [9, 21]) },
  { wf: "futbol-ritmo.yml", n: "Ritmo de remates", t: cada(37, [3, 15, 18, 21]) },
  { wf: "futbol-af.yml", n: "Respaldo de resultados", t: cada(41, [0, 3, 6, 9, 12, 15, 18, 21]) },
  { wf: "futbol-corregir-espn.yml", n: "Corrector con ESPN", t: cada(23, [7]) },
  { wf: "arq-semanal.yml", n: "Prueba semanal de arqueros" },
  { wf: "futbol-reg.yml", n: "Guardado de tus apuestas" }, { wf: "futbol-xi.yml", n: "Alineaciones y cierre de tickets" }];
const ultimoTurno = t => { const d0 = new Date(ahora); d0.setUTCHours(0, 0, 0, 0); return Math.max(...[-1, 0].flatMap(k => t.map(m => +d0 + k * 864e5 + m * MIN)).filter(x => x <= ahora)); };
const P = [];
for (const r of ROBOTS) {
  try {
    const q = await fetch(B + r.wf + "/runs?per_page=6", { headers: H }); if (!q.ok) { console.log(r.wf, q.status); continue; }
    const L = (await q.json()).workflow_runs || [];
    if (r.t) { const u = ultimoTurno(r.t), hubo = L.some(x => Date.parse(x.created_at) >= u - 5 * MIN);
      if (!hubo && ahora - u > 15 * MIN) { const d = await fetch(B + r.wf + "/dispatches", { method: "POST", headers: H, body: JSON.stringify({ ref: "main" }) }); console.log(`${r.wf}: se le pasó el turno de hace ${Math.round((ahora - u) / MIN)} min → ${d.status === 204 ? "arrancado" : "no pude (" + d.status + ")"}`); } }
    const fin = L.filter(x => x.status === "completed" && x.conclusion !== "cancelled" && x.conclusion !== "skipped"), malos = fin.findIndex(x => x.conclusion === "success"), seg = malos < 0 ? fin.length : malos;
    if (seg >= 3) P.push({ k: r.wf, msg: `${r.n}: falló ${seg}${seg >= 6 ? " o más" : ""} veces seguidas` });
  } catch (e) { console.log(r.wf, e.message); }
}
const id = await gistId();
const AF = await leer(id, "af-cache.json"); if (AF && AF.falla && ahora - AF.falla.ts < 36 * 3600e3) P.push({ k: "af", msg: "Respaldo de resultados (API-Football): " + (/suspend/i.test(AF.falla.msg) ? "la cuenta está suspendida" : AF.falla.msg.slice(0, 80)) });
const V = (await leer(id, "salud.json")) || { p: [] }, antes = new Map((V.p || []).map(x => [x.k, x]));
for (const x of P) { const a = antes.get(x.k); x.desde = a ? a.desde : ahora; x.av = a ? a.av : 0;
  if (!x.av && ahora - x.desde > 15 * MIN) x.av = (await avisar("⚠️ Un robot de la app está fallando", x.msg, "salud-" + x.k, "./futbol/", "futbol").catch(() => false)) ? 1 : 0; }
if (JSON.stringify(P) !== JSON.stringify(V.p)) await escribir(id, { "salud.json": { ts: ahora, p: P } });
console.log(P.length ? "Problemas: " + P.map(x => x.msg).join(" · ") : "Salud: todo bien.");
