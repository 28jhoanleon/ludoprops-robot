// Solo lectura: los Techo de hoy (foto del día, lógica actual) y cómo van con los resultados de res.json.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const D = process.env.FUENTE === "futbol" ? await leer(id, "futbol.json") : ((await leer(id, "foto-" + hoy + ".json")) || (await leer(id, "futbol.json")));
FB.aplicarXI(D, XI);
const A = FB.analizar(D, {}, FB.calibracion(AU, LEGS).f);
// Resultados en vivo / finales desde ESPN (res.json recién se llena a la noche)
const CAL = (await leer(id, "calendario.json")) || { p: [] };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();
const tk = t => norm(t).split(/\s+/).filter(w => w.length > 2 && !["club", "the"].includes(w));
const parecido = (a, b) => tk(a).some(x => tk(b).some(y => x === y || x.startsWith(y) || y.startsWith(x)));
const SUM = {}, CAMPO = { remates: "totalShots", al_arco: "shotsOnTarget", atajadas: "saves" };
async function espn(p) {
  if (p.id in SUM) return SUM[p.id];
  const ev = CAL.p.find(e => Math.abs(Date.parse(e.h) - Date.parse(p.hora)) < 3 * 3600e3 && parecido(p.eq[0].n, e.e[0][1]) && parecido(p.eq[1].n, e.e[1][1]));
  if (!ev) return SUM[p.id] = null;
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${ev.s}/summary?event=${ev.id}`).then(r => r.ok ? r.json() : null).catch(() => null);
  const st = r && r.header && r.header.competitions && r.header.competitions[0].status;
  return SUM[p.id] = r ? { est: st && st.type.state, det: st && st.type.shortDetail, ros: (r.rosters || []).flatMap(x => x.roster || []) } : null;
}
const val = async e => { const x = await espn(e.p); if (!x || !x.ros.length) return { v: null, est: x && x.est };
  const a = x.ros.find(a => a.athlete && FB.mismoJugador(e.j.n, a.athlete.displayName)); if (!a) return { v: x.est === "pre" ? null : "nj", est: x.est, det: x.det };
  if (!a.starter && x.est !== "pre") return { v: "nj", est: x.est, det: x.det };
  const z = (a.stats || []).find(z => z.name === CAMPO[e.s]); return { v: z ? +z.value : (x.est === "pre" ? null : 0), est: x.est, det: x.det }; };
const hora = h => new Date(Date.parse(h) - 3 * 3600e3).toISOString().slice(11, 16);
console.log("foto", D.fecha, "techo", (A.techo || []).length);
for (const t of A.techo || []) {
  const est = []; for (const e of t.patas) { const { v, est: es, det } = await val(e); const ok = v === "nj" ? "nula" : v == null ? "?" : v > e.L ? "✅" : es === "post" ? "❌" : "…"; est.push({ ok, txt: `${e.j.n} (${e.p.eq[e.j.eq].n}) ${FB.sel(e.s, e.L)} → ${v ?? "-"} ${ok}`, e: es === "post" ? "terminado" : det || es }); }
  const fin = est.every(x => x.e === "terminado"), gan = est.every(x => x.ok === "✅" || x.ok === "nula"), perd = est.some(x => x.ok === "❌");
  const n = est.filter(x => x.ok === "✅").length;
  console.log(`TECHO | ${t.titulo} | ${[...new Set(t.patas.map(e => e.p))].map(p => p.eq.map(q => q.n).join(" vs ") + " " + hora(p.hora)).join(" + ")} | @${t.cuota.toFixed(1)} | ${fin ? (gan ? "GANADO" : "PERDIDO") : perd ? "PERDIDO (en juego)" : "EN JUEGO/POR JUGAR"} | ${n}/${t.patas.length} salieron`);
  for (const x of est) console.log("   ", x.txt, "·", x.e || "sin dato");
}
