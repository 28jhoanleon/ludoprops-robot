// Solo lectura: los Techo de hoy (foto del día, lógica actual) y cómo van con los resultados de res.json.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const fArtD = h => new Date(Date.parse(h) - 3 * 3600e3).toISOString().slice(0, 10);
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
// Fuente: la foto del día, futbol.json actual, o TODAS las versiones de hoy de futbol.json (historial del gist): así aparecen
// los Techo que la app mostró en cada momento (los partidos ya jugados salen de las lecturas más nuevas)
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" };
const versiones = [];
if (process.env.FUENTE === "hist") {
  const vistos = new Set();
  for (let page = 1; page <= 3; page++) {
    const cs = await (await fetch(`${API}/gists/${id}/commits?per_page=100&page=${page}`, { headers: H })).json();
    if (!Array.isArray(cs) || !cs.length) break;
    for (const c of cs) {
      if (fArtD(c.committed_at) < (process.env.DESDE || hoy)) continue;
      const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json();
      const f = g.files && g.files[process.env.ARCH || "futbol.json"]; if (!f || vistos.has(f.raw_url)) continue; vistos.add(f.raw_url);
      try { const d = JSON.parse(f.truncated ? await (await fetch(f.raw_url, { headers: H })).text() : f.content); if (d.fecha === hoy || process.env.ARCH) versiones.push(d); } catch { }
    }
  }
  console.log("versiones de hoy:", versiones.length);
} else versiones.push(process.env.FUENTE === "futbol" ? await leer(id, "futbol.json") : ((await leer(id, "foto-" + hoy + ".json")) || (await leer(id, "futbol.json"))));
const CALF = FB.calibracion(AU, LEGS).f, TECHO = new Map();
for (const D of versiones) { FB.aplicarXI(D, XI); const A0 = FB.analizar(D, {}, CALF);
  for (const [cat, L] of [["Techo", A0.techo], ["Valor", A0.tickets], ["Combi", A0.comb]]) for (const t of L || []) { const k = t.patas.map(e => e.j.id + e.s + e.L).sort().join(","); if (!TECHO.has(k)) { t.titulo = `[${cat}] ${t.titulo || ""}`; TECHO.set(k, t); } } }
const A = { techo: [...TECHO.values()].filter(t => !process.env.Q || t.patas.some(e => e.p.eq.some(q => q.n.toLowerCase().includes(process.env.Q.toLowerCase())))) };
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
// Arqueros: lo que la app marcó (Arqueros para la alta + arqueros con valor) y cuántas atajadas hicieron
const ARQ = new Map(), COMB = [];
for (const D of versiones) { FB.aplicarXI(D, XI); const A0 = FB.analizar(D, {}, CALF);
  for (const x of (A0.arqAlta && A0.arqAlta.lista) || []) { const k = x.e.j.id + "|" + x.e.L; if (!ARQ.has(k)) ARQ.set(k, { e: x.e, txt: `alta ${Math.round(x.pr * 100)}% desde @${x.minC.toFixed(2)}` }); }
  for (const c of (A0.arqAlta && A0.arqAlta.combos) || []) COMB.push(c);
  for (const g of A0.arq || []) if (g.mejor && g.mejor.clase === "valor") { const e = g.mejor, k = e.j.id + "|" + e.L; if (!ARQ.has(k)) ARQ.set(k, { e, txt: `valor @${e.cuota}` }); } }
console.log("arqueros marcados:", ARQ.size);
for (const { e, txt } of ARQ.values()) { const { v, est, det } = await val(e); const ok = v === "nj" ? "no jugó" : v == null ? "?" : v > e.L ? "✅" : est === "post" ? "❌" : "…";
  console.log(`ARQ | ${e.j.n} (${e.p.eq[e.j.eq].n}) ${e.L + 0.5}+ atajadas | ${txt} | hizo ${v ?? "-"} ${ok} | ${e.p.eq.map(q => q.n).join(" vs ")} ${det || est || ""}`); }
const vistosC = new Set();
for (const c of COMB) { const k = c.patas.map(x => x.e.j.id + "|" + x.e.L).sort().join(); if (vistosC.has(k)) continue; vistosC.add(k);
  const rs = []; for (const x of c.patas) { const { v } = await val(x.e); rs.push(`${x.e.j.n} ${x.e.L + 0.5}+ (${v ?? "-"}${v == null || v === "nj" ? "" : v > x.e.L ? " ✅" : " ❌"})`); }
  console.log(`COMBO ${c.segura === 2 ? "💰" : c.segura ? "🛡️" : "🚀"} | ${c.patas.length} arqueros, prob ${Math.round(c.prob * 100)}%${c.cuota ? " @" + c.cuota.toFixed(1) : ""} | ${rs.join(" · ")}`); }
