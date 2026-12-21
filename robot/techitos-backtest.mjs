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
for (const umbral of [0.85, 0.75]) {
  globalThis.FB_OPC = { valorTecho: umbral }; const tot = { n: 0, h: 0, u: 0, f1: 0 };
  console.log(`\n===== TECHO valor ≥ ${umbral} =====`);
  for (const [f, D0] of Object.entries(fotos).sort()) {
    const D = JSON.parse(JSON.stringify(D0)); FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, cal); if (!A) continue;
    let n = 0, h = 0, u = 0, f1 = 0; const lin = [];
    for (const t of A.techo || []) { const r = ev(t.patas); if (!r) continue; n++;
      if (r.ok) { h++; u += t.cuota - 1; lin.push(`   ✅ ${t.titulo} @${Math.round(t.cuota)}: ${r.txt}`); } else { u -= 1; if (r.falta === 1) { f1++; lin.push(`   🟡 ${t.titulo} @${Math.round(t.cuota)}: ${r.txt}`); } } }
    tot.n += n; tot.h += h; tot.u += u; tot.f1 += f1;
    console.log(`${f}: ${h}/${n} ganados · ${f1} a una pata · ${u >= 0 ? "+" : ""}${u.toFixed(1)}u`); lin.forEach(l => console.log(l));
  }
  console.log(`TOTAL ${umbral}: ${tot.h}/${tot.n} ganados · ${tot.f1} a una pata · ${tot.u >= 0 ? "+" : ""}${tot.u.toFixed(1)}u`);
}
// ---------- 2) Techitos dobles (mismo horario) ----------
for (const umbral of [0.85, 0.75]) {
  globalThis.FB_OPC = { valorTecho: umbral };
  console.log(`\n===== TECHITOS DOBLES valor ≥ ${umbral} =====`);
  const tot = { n: 0, h: 0, f1: 0, u: 0, ti: 0, tih: 0 };
  for (const [f, D0] of Object.entries(fotos).sort()) {
    const D = JSON.parse(JSON.stringify(D0)); FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, cal); if (!A) continue;
    const mini = [];
    for (const p of D.partidos || []) {
      const deP = A.todos.filter(e => e.p.id === p.id);
      const c = FB.candTecho(deP, e => FB.atacanteT(0)(e) || FB.atacanteT(1)(e));
      let best = null;
      for (let i = 0; i + 3 <= Math.min(c.length, 6); i++) { const ps = c.slice(i, i + 3); if (new Set(ps.map(x => x.e.j.id)).size < 3) continue;
        const cu = ps.reduce((a, x) => a * x.c, 1); if (cu < 6 || cu > 45) continue; const pr = ps.reduce((a, x) => a * x.pr, 1) * 1.12 * 1.12;
        if (!best || pr * cu > best.pr * best.cu) best = { ps: ps.map(x => x.e), cu, pr, p }; }
      if (best) { const r = ev(best.ps); if (r) { best.r = r; mini.push(best); tot.ti++; if (r.ok) tot.tih++; } }
    }
    const lin = [];
    for (let i = 0; i < mini.length; i++) for (let j = i + 1; j < mini.length; j++) {
      const a = mini[i], b = mini[j]; if (Math.abs(Date.parse(a.p.hora) - Date.parse(b.p.hora)) > 20 * 60000) continue;
      const ok = a.r.ok && b.r.ok, falta = (a.r.ok ? 0 : 1) + (b.r.ok ? 0 : 1), cu = a.cu * b.cu * 0.55; // el Crear Apuesta paga ~0.75 de la cuota multiplicada por bloque
      tot.n++; if (ok) { tot.h++; tot.u += cu - 1 } else tot.u -= 1; if (!ok && falta === 1) tot.f1++;
      if (ok || falta === 1) lin.push(`   ${ok ? "✅" : "🟡 un bloque"} ${hm(a.p.hora)} @~${Math.round(cu)}: [${a.p.eq.map(q => q.n).join("-")}: ${a.r.txt} ${a.r.ok ? "✔" : "✘"}] + [${b.p.eq.map(q => q.n).join("-")}: ${b.r.txt} ${b.r.ok ? "✔" : "✘"}]`);
    }
    console.log(`${f}: techitos ${mini.filter(m => m.r.ok).length}/${mini.length} salieron`); lin.slice(0, 8).forEach(l => console.log(l)); if (lin.length > 8) console.log(`   … ${lin.length - 8} más`);
  }
  console.log(`TOTAL ${umbral}: techitos solos ${tot.tih}/${tot.ti} · dobles ${tot.h}/${tot.n} ganados · ${tot.f1} con un bloque adentro · ${tot.u >= 0 ? "+" : ""}${tot.u.toFixed(1)}u`);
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
