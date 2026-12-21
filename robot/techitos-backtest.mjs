// Solo lectura: (1) Techo con filtro de valor 0.85 vs 0.75, día por día; (2) "techitos dobles": un Crear Apuesta de
// 3 atacantes por partido, combinado con otro partido del mismo horario; (3) tus tickets que cruzan partidos del mismo horario.
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const F = (await leer(id, "fotos.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const fotos = {}; for (const f of Object.keys(F).filter(f => f < hoy).sort()) { const D = await leer(id, "foto-" + f + ".json"); if (D) fotos[f] = D; }
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" };
const porDia = {};
for (let page = 1; page <= 12; page++) {
  const cs = await (await fetch(`${API}/gists/${id}/commits?per_page=100&page=${page}`, { headers: H })).json();
  if (!Array.isArray(cs) || !cs.length) break;
  for (const c of cs) { const d = new Date(Date.parse(c.committed_at) - 3 * 3600e3).toISOString().slice(0, 10), h = +c.committed_at.slice(11, 13); if (d < "2026-12-08" || d >= hoy || fotos[d] || h < 10 || h > 18) continue; (porDia[d] = porDia[d] || []).push(c.version); }
  if (cs.at(-1).committed_at.slice(0, 10) < "2026-12-08") break;
}
const user = (await (await fetch(`${API}/gists/${id}`, { headers: H })).json()).owner.login;
for (const [d, vs] of Object.entries(porDia)) {
  let mejor = null; const paso = Math.max(1, Math.floor(vs.length / 6));
  for (let i = 0; i < vs.length; i += paso) {
    try { const r = await fetch(`https://gist.githubusercontent.com/${user}/${id}/raw/${vs[i]}/futbol.json`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN } }); if (!r.ok) continue;
      const x = await r.json(); if (x.fecha !== d || x.v !== 2) continue; const nota = x.partidos.filter(p => Object.keys(p.q || {}).length).length * 1000 + x.partidos.length; if (!mejor || nota > mejor.nota) mejor = { x, nota }; } catch { }
  }
  if (mejor) fotos[d] = mejor.x;
}
console.log("días:", Object.keys(fotos).sort().join(", "));
const cal = FB.calibracion(AU, LEGS).f;
const val = e => { const r = RES[e.p.id]; if (!r || r.e !== "terminado") return null; const j = r.j && r.j[e.j.id]; if (!j) return "nj"; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
const ev = (patas) => { const vs = patas.map(val); if (vs.some(v => v == null)) return null; const ss = patas.map((e, i) => vs[i] === "nj" ? "nj" : vs[i] > e.L); return { ok: ss.every(x => x === true || x === "nj"), falta: ss.filter(x => x === false).length, txt: patas.map((e, i) => `${e.j.n} (${e.p.eq[e.j.eq].n}) ${e.L + 0.5}+ [${vs[i]}]`).join(", ") }; };
const hm = h => new Date(Date.parse(h) - 3 * 3600e3).toISOString().slice(11, 16);
// ---------- 1) Techo 0.85 vs 0.75 ----------
for (const [umbral, alArco] of [[0.85, false], [0.85, true]]) {
  globalThis.FB_OPC = { valorTecho: umbral, alArco }; const tot = { n: 0, h: 0, u: 0, f1: 0 };
  console.log(`\n===== TECHO valor ≥ ${umbral}${alArco ? " + AL ARCO 2+" : ""} =====`);
  for (const [f, D0] of Object.entries(fotos).sort()) {
    const D = JSON.parse(JSON.stringify(D0)); FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, cal); if (!A) continue;
    let n = 0, h = 0, u = 0, f1 = 0; const lin = [];
    for (const t of A.techo || []) { const r = ev(t.patas); if (!r) continue; n++;
      if (r.ok) { h++; u += t.cuota - 1; lin.push(`   ✅ ${t.titulo} @${Math.round(t.cuota)}: ${r.txt}`); } else { u -= 1; if (r.falta === 1) { f1++; lin.push(`   🟡 ${t.titulo} @${Math.round(t.cuota)}: ${r.txt}`); } } }
    tot.n += n; tot.h += h; tot.u += u; tot.f1 += f1;
    console.log(`${f}: ${h}/${n} ganados · ${f1} a una pata · ${u >= 0 ? "+" : ""}${u.toFixed(1)}u`); lin.forEach(l => console.log(l));
  }
  console.log(`TOTAL ${umbral}${alArco ? " +arco" : ""}: ${tot.h}/${tot.n} ganados · ${tot.f1} a una pata · ${tot.u >= 0 ? "+" : ""}${tot.u.toFixed(1)}u`);
}
// ---------- 2) Techitos dobles (la función real de la app) + qué tan cerca pasaron con el ritmo (60' y 75') ----------
const RIT = {}; for (const f of Object.keys(fotos)) RIT[f] = (await leer(id, "ritmo-" + f + ".json")) || { ev: {} };
const CU = { remates: ["R", "A", "G"], al_arco: ["A", "G"] };
const tl = (e, f) => { const ns = e.p.eq.map(q => FB.normT(q.n)); let best = null, bp = 0;
  for (const x of Object.values((RIT[f] || {}).ev || {})) { if (x.sin) continue; const pt = x.e.filter(n => ns.some(m => FB.normT(n).split(" ").some(w => w.length > 3 && m.includes(w)))).length; if (pt > bp) { bp = pt; best = x; } }
  return bp >= 1 ? best : null; };
const enMin = (e, f, m) => { const x = tl(e, f); if (!x) return null; return x.t.filter(t => CU[e.s].includes(t[3]) && FB.mismoJugador(e.j.n, t[1]) && t[0] <= m).length; };
const pasoA = (patas, f, m) => { let ok = 0; for (const e of patas) { const v = enMin(e, f, m); if (v == null) return null; if (v > e.L) ok++; } return ok; };
for (const [umbral, alArco] of [[0.85, false], [0.85, true]]) {
  globalThis.FB_OPC = { valorTecho: umbral, alArco };
  console.log(`\n===== TECHITOS DOBLES (app)${alArco ? " + AL ARCO" : ""} valor ≥ ${umbral} =====`);
  const tot = { n: 0, h: 0, b1: 0, c60: [], c75: [] };
  for (const [f, D0] of Object.entries(fotos).sort()) {
    const D = JSON.parse(JSON.stringify(D0)); FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, cal); if (!A) continue;
    for (const t of A.techitos || []) {
      const r = ev(t.patas); if (!r) continue; tot.n++; if (r.ok) tot.h++;
      const bA = t.patas.slice(0, 3), bB = t.patas.slice(3), rA = ev(bA), rB = ev(bB); if (rA.ok !== rB.ok) tot.b1++;
      const m = [60, 75].map(mm => [pasoA(bA, f, mm), pasoA(bB, f, mm)]);
      const txt = m.map(([a, b], k) => a == null || b == null ? `${k ? 75 : 60}' sin dato` : `${k ? 75 : 60}' ${a + b}/6 (bloques ${a}/3 y ${b}/3)`).join(" · ");
      if (m[0][0] != null) tot.c60.push(m[0][0] + m[0][1]); if (m[1][0] != null) tot.c75.push(m[1][0] + m[1][1]);
      console.log(`${f} ${hm(t.p.hora)} @${Math.round(t.cuota)} sueltas ${r.ok ? "✅" : rA.ok || rB.ok ? "🟡 un bloque" : "❌"} · ${txt} · final ${6 - r.falta}/6`);
      console.log(`   [${t.bloques[0].p.eq.map(q => q.n).join("-")} @${t.bloques[0].cuota.toFixed(1)}: ${rA.txt}] + [${t.bloques[1].p.eq.map(q => q.n).join("-")} @${t.bloques[1].cuota.toFixed(1)}: ${rB.txt}]`);
    }
  }
  const prom = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : "-";
  console.log(`TOTAL ${umbral}${alArco ? " +arco" : ""}: ${tot.h}/${tot.n} ganados · ${tot.b1} con un bloque completo · promedio de patas cumplidas al 60' ${prom(tot.c60)}/6, al 75' ${prom(tot.c75)}/6 · con 5/6 al 75': ${tot.c75.filter(x => x >= 5).length}`);
}
// ---------- 3) Tus tickets que cruzan partidos del mismo horario ----------
console.log("\n===== TUS TICKETS CRUZANDO PARTIDOS DEL MISMO HORARIO =====");
const agg = {};
for (const t of Object.values(RG.r)) {
  if (!t.patas || t.patas.length < 4 || t.estado === "pendiente" || t.estado === "anulada") continue;
  const ps = {}; for (const p of t.patas) { const k = p.mid || p.cal || (p.bloque ? "b" + p.bloque : null); if (!k) continue; (ps[k] = ps[k] || []).push(p); }
  const grupos = Object.values(ps).filter(g => g.length >= 2); if (grupos.length < 2) continue;
  const hs = grupos.map(g => Date.parse(g[0].hora || g[0].fj || "")).filter(x => x); const mismo = hs.length === grupos.length && Math.max(...hs) - Math.min(...hs) <= 30 * 60000;
  const k = mismo ? "mismo horario" : "horarios distintos"; const a = agg[k] = agg[k] || { n: 0, g: 0, co: 0, st: 0, cob: 0, ej: [] };
  a.n++; a.st += +t.stake || 0; const cobro = t.estado === "ganada" ? t.stake * t.cuota : (+t.cobro || 0); a.cob += cobro;
  if (t.estado === "ganada") a.g++; if (t.estado === "cashout") a.co++;
  if (mismo && (t.estado === "ganada" || t.estado === "cashout")) a.ej.push(`${t.estado} $${t.stake} @${t.cuota} → $${Math.round(cobro)} · ${grupos.map(g => g.map(p => p.jug.split(" ").slice(-1)[0] + " " + (p.L + 0.5) + "+").join("/")).join(" + ")}`);
}
for (const [k, a] of Object.entries(agg)) { console.log(`${k}: ${a.n} tickets · ${a.g} ganados · ${a.co} cash out · apostado $${Math.round(a.st)} · cobrado $${Math.round(a.cob)} (${a.st ? Math.round((a.cob / a.st - 1) * 100) : 0}%)`); a.ej.slice(0, 15).forEach(e => console.log("   " + e)); }

// ---------- 4) Tus tickets por rango de cuota ----------
console.log("\n===== TUS TICKETS POR CUOTA =====");
const rg = {}; for (const t of Object.values(RG.r)) { if (t.estado === "pendiente" || t.estado === "anulada" || !t.cuota) continue;
  const k = t.cuota < 25 ? "a <25" : t.cuota <= 200 ? "b 25–200" : t.cuota <= 600 ? "c 200–600" : "d >600"; const a = rg[k] = rg[k] || { n: 0, g: 0, co: 0, st: 0, cob: 0, top: [] };
  const cob = t.estado === "ganada" ? t.stake * t.cuota : (+t.cobro || 0); a.n++; a.st += +t.stake || 0; a.cob += cob; if (t.estado === "ganada") a.g++; if (t.estado === "cashout" && cob) a.co++;
  if (cob > (t.stake || 0) * 3) a.top.push(`${t.estado} ${t.casa} $${t.stake} @${t.cuota} → $${Math.round(cob)}`); }
for (const [k, a] of Object.entries(rg).sort()) { console.log(`${k.slice(2)}: ${a.n} tickets · ${a.g} ganados · ${a.co} cash out con cobro · apostado $${Math.round(a.st)} · cobrado $${Math.round(a.cob)} (${a.st ? Math.round((a.cob / a.st - 1) * 100) : 0}%)`); a.top.sort((x, y) => +y.split("$").pop() - +x.split("$").pop()).slice(0, 6).forEach(x => console.log("   " + x)); }
