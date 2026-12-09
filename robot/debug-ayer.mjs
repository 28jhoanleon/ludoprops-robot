// Auditoría de la jornada de ayer: qué recomendó la app y qué salió (resultados reales de res.json)
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
new Function(fs.readFileSync("docs/futbol/logic.js", "utf8"))();
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" };
const id = await gistId();
const commits = await (await fetch(`${API}/gists/${id}/commits?per_page=100`, { headers: H })).json();
let mejor = null;
for (const c of commits) {
  const t = new Date(c.committed_at); if (t < new Date("2026-12-08T06:00:00Z") || t > new Date("2026-12-08T20:00:00Z")) continue;
  const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json();
  const f = g.files && g.files["futbol.json"]; if (!f) continue;
  const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  let d; try { d = JSON.parse(txt); } catch { continue; }
  if (d.fecha !== "2026-12-08" || d.v !== 2) continue;
  const n = d.partidos.length, conQ = d.partidos.filter(p => p.q && Object.keys(p.q).length).length;
  if (!mejor || conQ > mejor.conQ || (conQ === mejor.conQ && n > mejor.n)) mejor = { d, n, conQ, t: c.committed_at };
}
if (!mejor) { console.log("SIN REVISION"); process.exit(0); }
console.log(`REV ${mejor.t} partidos ${mejor.n} con cuotas ${mejor.conQ}`);
const D = mejor.d, XI = (await leer(id, "xi.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {};
console.log("V", D.v, Object.keys(D).join(","));
FB.aplicarXI(D, XI);
const A = FB.analizar(D, {});
const val = e => { const r = RES[e.p.id]; if (!r || r.e !== "terminado") return null; const j = r.j && r.j[e.j.id]; if (!j) return "nj"; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
const salio = e => { const v = val(e); return v == null ? null : v === "nj" ? "nj" : v > e.L; };
function resumen(nombre, lista, cuotaDe) {
  let n = 0, h = 0, nj = 0, sin = 0, roi = 0, be = 0, hit = 0;
  for (const e of lista) { const s = salio(e); if (s == null) { sin++; continue; } if (s === "nj") { nj++; continue; } n++; const c = cuotaDe(e); if (s) { h++; roi += c - 1; } else roi -= 1; be += 1 / c; hit += e.hit; }
  console.log(`SUM|${nombre}|${n} cerradas|salieron ${h} (${n ? Math.round(h / n * 100) : 0}%)|esperado ${n ? Math.round(hit / n * 100) : 0}%|break-even ${n ? Math.round(be / n * 100) : 0}%|resultado ${roi >= 0 ? "+" : ""}${Math.round(roi * 100) / 100}u|no jugaron ${nj}|sin resultado ${sin}`);
}
const c365 = e => e.cuota || e.betano;
resumen("Simples (todas con edge)", A.picks, c365);
resumen("Simples top 20 por puntaje", A.picks.slice().sort((a, b) => b.pj.v - a.pj.v).slice(0, 20), c365);
resumen("Simples top 10 por puntaje", A.picks.slice().sort((a, b) => b.pj.v - a.pj.v).slice(0, 10), c365);
for (const k of ["remates", "al_arco", "recibidas", "faltas", "entradas", "atajadas", "tarjetas"]) resumen("Simples " + k, A.picks.filter(e => e.s === k), c365);
resumen("Simples con XI confirmado", A.picks.filter(e => e.p.xi === "confirmed" && e.j.tit), c365);
resumen("Todas las líneas 'valor' (Explorar)", A.todos.filter(e => e.clase === "valor"), c365);
resumen("Líneas 'mala' (control)", A.todos.filter(e => e.clase === "mala"), c365);
// Tickets
let tk = 0, tkH = 0, tkR = 0;
for (const t of A.tickets) { const ss = t.patas.map(salio); if (ss.some(x => x == null)) continue; tk++; const ok = ss.every(x => x === true || x === "nj"); if (ok) { tkH++; tkR += t.cuota - 1; } else tkR -= 1; console.log(`TK|${t.p.eq[0].n}-${t.p.eq[1].n}|@${Math.round(t.cuota * 10) / 10}|${t.patas.map((e, i) => `${e.j.n.split(" ").pop()} ${FB.sel(e.s, e.L)}=${val(e)}${ss[i] === true ? "✓" : "✗"}`).join(", ")}`); }
console.log(`SUM|Tickets valor|${tk} cerrados|salieron ${tkH}|resultado ${Math.round(tkR * 10) / 10}u`);
let th = 0, tn = 0;
for (const t of A.techo || []) { const ss = t.patas.map(salio); if (ss.some(x => x == null)) continue; tn++; const ok = ss.every(x => x === true || x === "nj"); if (ok) th++; console.log(`TECHO|${t.titulo}|@${Math.round(t.cuota)}|${t.patas.map((e, i) => `${e.j.n.split(" ").pop()} ${FB.sel(e.s, e.L)}=${val(e)}${ss[i] === true ? "✓" : "✗"}`).join(", ")}`); }
console.log(`SUM|Techo (simulado)|${tn} cerrados|salieron ${th}`);
// Tickets del usuario
const norm = x => x.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ø/g, "o").replace(/ı/g, "i").toLowerCase();
const MIOS = [["Doble Betano @6.31", [["Pape Gueye", "recibidas", 1.5], ["Bjordal", "entradas", 1.5], ["Askildsen", "entradas", 2.5]]],
  ["Combinada Betano @92.82", [["Nusa", "remates", 3.5], ["Enzo Fernandez", "remates", 2.5], ["Lemarechal", "remates", 2.5]]],
  ["CA bet365 @181", [["Batrakov", "remates", 3.5], ["Yilmaz", "remates", 3.5], ["Akgun", "remates", 3.5]]],
  ["CA Betano @75", [["Lennart Karl", "remates", 4.5], ["Nathaniel Brown", "remates", 4.5], ["Luis Diaz", "remates", 4.5]]]];
for (const [nom, ps] of MIOS) {
  const out = ps.map(([n, s, L]) => { const e = A.todos.find(y => norm(y.j.n).includes(norm(n)) && y.s === s && y.L === L); if (!e) return `${n} ${s} ${L + 0.5}+=?(sin datos)`; return `${e.j.n.split(" ").pop()} ${FB.sel(s, L)}: hizo ${val(e)} ${salio(e) === true ? "✓" : salio(e) === false ? "✗" : "?"} (app: ${Math.round(e.hit * 100)}%, ${e.clase}${A.picks.includes(e) ? ", estaba en Simples" : ""})`; });
  console.log(`MIO|${nom}|${out.join(" · ")}`);
}
