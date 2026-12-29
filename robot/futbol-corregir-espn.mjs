// Corrector nocturno: compara los remates y remates al arco de cada jugador (los que trae LudoProps)
// con los de ESPN, partido por partido, y cuando no coinciden se queda con ESPN.
// Solo revisa cada partido una vez; las correcciones quedan en espn-fix.json y se aplican en cada escritura.
import "../docs/comun.js";
import { gistId, leer, escribir } from "./lib.mjs";
import { STATS, fechasCols, aplicarFix } from "./espn-fix-lib.mjs";
globalThis.window = globalThis; await import("../docs/futbol/vivo.js");
const ligaSlug = globalThis.VIVO.liga;
const B = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
const MAX = +(process.env.MAX || 2500), PARTIDOS = +(process.env.PARTIDOS || 15), SECO = process.env.SECO === "1";
const HEX = "0123456789abcdef";
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[øØ]/g, "o").replace(/ı/g, "i").replace(/[æÆ]/g, "ae").replace(/ß/g, "ss").replace(/[łŁ]/g, "l").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const RUIDO = new Set(["fc", "cf", "sc", "afc", "ssc", "kv", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "1", "calcio", "sporting", "den", "het"]);
const tok = s => norm(s).split(" ").filter(t => t.length > 1 && !RUIDO.has(t));
const parecido = (a, b) => { const A = tok(a), Bt = tok(b); if (!A.length || !Bt.length) return 0; return A.filter(t => Bt.some(u => u === t || (t.length > 3 && u.startsWith(t)) || (u.length > 3 && t.startsWith(u)))).length / Math.min(A.length, Bt.length); };
// Mismo jugador: el apellido (última palabra) tiene que coincidir, y si hay nombre, su inicial también
const mismoJug = (a, b) => { const A = norm(a).split(" "), Bn = norm(b).split(" "); if (!A.length || !Bn.length) return false;
  if (A[A.length - 1] !== Bn[Bn.length - 1] && !Bn.includes(A[A.length - 1])) return false; return A.length < 2 || Bn.length < 2 || A[0][0] === Bn[0][0]; };
const pedir = async u => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch (e) { console.log("pedir:", e && e.message) } await new Promise(r => setTimeout(r, 800 * (k + 1))); } return null; };

const id = await gistId();
const FX = (await leer(id, "espn-fix.json")) || { ok: {}, fx: {} }; FX.ok = FX.ok || {}; FX.fx = FX.fx || {};
const partes = {}, eqs = {};
for (const k of HEX) { partes[k] = (await leer(id, `jug-${k}.json`)) || {}; eqs[k] = (await leer(id, `jug-eq-${k}.json`)) || {}; }
const parte = pid => HEX[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];

// 1) Partidos a revisar: por equipo y fecha, con los jugadores nuestros que jugaron
const juegos = new Map();
for (const k of HEX) for (const [pid, x] of Object.entries(partes[k])) {
  const slug = ligaSlug(x.liga || ""); if (!slug || !x.eqId || !x.s || !x.s.remates) continue;
  const cols = (eqs[parte(String(x.eqId))][x.eqId] || {})[x.ts]; if (!cols) continue;
  const fechas = fechasCols(cols, x.ts);
  for (let i = 0; i < Math.min(cols.length, PARTIDOS); i++) {
    if (!cols[i] || !fechas[i] || x.s.remates[i] == null || x.s.remates[i] === ".") continue;
    const clave = `${x.eqId}|${fechas[i]}`; if (clave in FX.ok) continue;
    const j = juegos.get(clave) || { clave, slug, ymd: fechas[i], eq: x.eq, riv: cols[i][2], mmdd: cols[i][0], jug: [] };
    j.jug.push({ pid, i, n: x.n, k }); juegos.set(clave, j);
  }
}
const lista = [...juegos.values()].sort((a, b) => b.ymd.localeCompare(a.ymd)).slice(0, MAX);
console.log(`Partidos por revisar: ${juegos.size} (reviso ${lista.length})`);

// 2) Para cada partido: evento de ESPN (por liga y fecha) y estadísticas de cada jugador
const tablero = new Map(), resumen = new Map();
let revisados = 0, sinEvento = 0, comparados = 0, distintos = 0;
const tareas = lista.slice();
async function trabajador() {
  while (tareas.length) {
    const j = tareas.shift();
    const kt = j.slug + "|" + j.ymd;
    if (!tablero.has(kt)) tablero.set(kt, pedir(`${B}${j.slug}/scoreboard?dates=${j.ymd}`));
    const sb = await tablero.get(kt);
    const ev = ((sb && sb.events) || []).find(e => { const c = (e.competitions && e.competitions[0] && e.competitions[0].competitors) || []; const ns = c.map(x => x.team && (x.team.displayName || x.team.name) || "");
      return ns.some(n => parecido(n, j.eq) >= 0.5) && ns.some(n => parecido(n, j.riv) >= 0.5) && /post|final|ft/i.test(JSON.stringify(e.status && e.status.type || {})); });
    if (!ev) { sinEvento++; FX.ok[j.clave] = 0; continue; }
    if (!resumen.has(ev.id)) resumen.set(ev.id, pedir(`${B}${j.slug}/summary?event=${ev.id}`));
    const s = await resumen.get(ev.id); if (!s || !s.rosters) continue; // sin datos: lo pruebo otra noche
    const roster = s.rosters.find(r => parecido(r.team && r.team.displayName, j.eq) >= 0.5);
    if (!roster || !(roster.roster || []).some(a => (a.stats || []).length)) { FX.ok[j.clave] = ev.id; continue; }
    revisados++;
    for (const p of j.jug) {
      const cand = (roster.roster || []).filter(a => a.athlete && mismoJug(p.n, a.athlete.displayName)); if (cand.length !== 1) continue;
      const st = {}; for (const z of cand[0].stats || []) st[z.name] = z.value;
      const x = partes[p.k][p.pid], fix = {};
      for (const [m, campo] of Object.entries(STATS)) {
        if (st[campo] == null || !x.s[m] || x.s[m][p.i] == null || x.s[m][p.i] === ".") continue;
        const propio = parseInt((x.v && x.v[m] && x.v[m][p.i] && x.v[m][p.i] !== "." ? x.v[m] : x.s[m])[p.i], 36);
        comparados++;
        if (+st[campo] !== propio) { fix[m] = +st[campo]; distintos++; console.log(`DIF ${x.n} (${x.eq}) ${j.ymd} vs ${j.riv}: ${m} LudoProps ${propio} · ESPN ${st[campo]}`); }
      }
      if (Object.keys(fix).length) (FX.fx[p.pid] = FX.fx[p.pid] || {})[`${j.mmdd}|${j.riv}`] = { ...((FX.fx[p.pid] || {})[`${j.mmdd}|${j.riv}`] || {}), ...fix };
    }
    FX.ok[j.clave] = ev.id;
  }
}
await Promise.all(Array.from({ length: 8 }, trabajador));
console.log(`Revisados con ESPN: ${revisados} partidos · sin evento: ${sinEvento} · datos comparados: ${comparados} · distintos: ${distintos}`);
if (SECO) { console.log("Modo prueba: no guardo nada."); process.exit(0); }

// 3) Aplico sobre una copia fresca de los jugadores (por si el robot escribió mientras tanto) y guardo
const out = { "espn-fix.json": FX }; let aplicadas = 0;
const conFix = new Set(Object.keys(FX.fx).map(parte));
for (const k of conFix) {
  const P = (await leer(id, `jug-${k}.json`)) || {}; let cambio = false;
  for (const [pid, fxp] of Object.entries(FX.fx)) { if (parte(pid) !== k || !P[pid]) continue;
    const x = P[pid], cols = (eqs[parte(String(x.eqId))][x.eqId] || {})[x.ts]; const n = aplicarFix(x, cols, fxp); if (n) { aplicadas += n; cambio = true; } }
  if (cambio) out[`jug-${k}.json`] = P;
}
await escribir(id, out);
console.log(`Correcciones guardadas: ${Object.values(FX.fx).reduce((a, o) => a + Object.keys(o).length, 0)} en total · aplicadas ahora: ${aplicadas}`);
