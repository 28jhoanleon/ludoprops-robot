// Sincroniza el Registro entre dispositivos: la web manda los cambios (CAMBIOS = {up:[apuestas], del:[ids]})
// y este robot los mezcla en reg.json del gist (gana la versión con "mod" más nuevo; los borrados quedan anotados).
import { gistId, leer, escribir } from "./lib.mjs";
let C; try { C = JSON.parse(process.env.CAMBIOS || "{}"); } catch { console.log("CAMBIOS inválido"); process.exit(0); }
const id = await gistId();
// Suscripción de avisos de la app de fútbol (la manda la web al tocar "Activar avisos")
if (C.sub && C.sub.endpoint) { const S = (await leer(id, "subs.json")) || {}; S.futbol = C.sub; S.ts = Date.now(); await escribir(id, { "subs.json": S }); console.log("Suscripción de avisos de fútbol guardada."); if (!(C.up || []).length && !(C.del || []).length) process.exit(0); }
const R = (await leer(id, "reg.json")) || { r: {}, del: {} };
R.r = R.r || {}; R.del = R.del || {};
let n = 0;
// Une dos copias del mismo ticket (la de este equipo y la de la nube): parte de la más nueva, pero nunca pierde un
// resultado. Si una pata está liquidada en una copia y en la otra no, gana la liquidada; si una pata fue corregida a mano
// (fix), gana esa. Un ticket liquidado no vuelve a "pendiente" por una copia vieja.
function unirTicket(a, b) {
  const [n, v] = (a.mod || 0) >= (b.mod || 0) ? [a, b] : [b, a], r = { ...n, patas: (n.patas || []).map(p => ({ ...p })) };
  const hecha = p => p && (p.res != null || p.nulo);
  r.patas.forEach((p, k) => { const q = (v.patas || [])[k]; if (!q || q.jug !== p.jug) return;
    if ((q.fix && !p.fix) || (hecha(q) && !hecha(p))) { for (const f of ["res", "val", "nulo", "auto", "cap", "fix", "man"]) { if (q[f] !== undefined) p[f] = q[f]; else delete p[f] } }
    if (q.suelta && !p.suelta) { for (const f of ["mid", "cal", "calS", "hora", "eqn", "liga"]) delete p[f]; Object.assign(p, { manual: 1, suelta: 1 }); return } // la soltaron a propósito (estaba en un partido equivocado)
    if (q.mid && !p.mid && !p.suelta) Object.assign(p, { mid: q.mid, hora: q.hora, eqn: q.eqn, liga: q.liga, pid: p.pid || q.pid });
    if (q.cal && !p.cal && !p.mid && !p.suelta) Object.assign(p, { cal: q.cal, calS: q.calS, hora: q.hora, eqn: q.eqn, fj: q.fj, liga: q.liga, eq: p.eq || q.eq }) });
  if (r.estado === "pendiente" && v.estado && v.estado !== "pendiente") { r.estado = v.estado; for (const f of ["cobro", "sinCO", "autoEst", "coTs"]) if (v[f] !== undefined && r[f] === undefined) r[f] = v[f] }
  return r;
}
for (const x of C.up || []) { if (!x || !x.id || R.del[x.id]) continue; R.r[x.id] = R.r[x.id] ? unirTicket(x, R.r[x.id]) : x; n++; }
// Reporte (solo lectura): deja en el log los tickets abiertos con sus patas, para revisar qué quedó colgado
if (C.reporte) {
  const ab = Object.values(R.r).filter(t => !R.del[t.id] && (t.estado === "pendiente" || (t.estado === "cashout" && !t.sinCO)));
  console.log("REPORTE " + ab.length + " abiertos de " + Object.keys(R.r).length);
  for (const t of ab) console.log("REP " + JSON.stringify({ id: t.id, casa: t.casa, tipo: t.tipo, stake: t.stake, cuota: t.cuota, est: t.estado, cobro: t.cobro, partido: t.partido, ts: t.ts, patas: (t.patas || []).map(p => [p.jug, p.eq || "", p.s, p.L, p.pid || "", p.mid || "", p.hora || p.fj || "", (p.eqn || []).join("|"), p.res, p.val, p.nulo ? 1 : 0, p.manual ? 1 : 0]) }));
}
// Buscar (solo lectura): tickets de cualquier estado que tengan alguno de estos jugadores, o borrados
if (C.buscar) {
  const q = C.buscar.map(w => String(w).toLowerCase());
  for (const t of Object.values(R.r)) if ((t.patas || []).some(p => q.some(w => String(p.jug || "").toLowerCase().includes(w))))
    console.log("BUS " + JSON.stringify({ id: t.id, casa: t.casa, tipo: t.tipo, stake: t.stake, cuota: t.cuota, est: t.estado, cobro: t.cobro, sinCO: t.sinCO, ts: t.ts, mod: t.mod, patas: (t.patas || []).map(p => [p.jug, p.s, p.L, p.mid || p.cal || "", p.res, p.nulo ? 1 : 0, p.cal || "", p.calS || "", p.hora || "", p.liga || "", p.pid || ""]) }));
  console.log("BORRADOS " + Object.keys(R.del).length);
}
// Parches puntuales (correcciones revisadas a mano): { id, t: {campos del ticket}, p: { índice: { set: {…}, del: [campos] } } }
for (const c of C.parches || []) {
  const t = R.r[c.id]; if (!t || R.del[c.id]) { console.log("PARCHE sin ticket", c.id); continue; }
  Object.assign(t, c.t || {});
  for (const [k, q] of Object.entries(c.p || {})) { const pt = (t.patas || [])[+k]; if (!pt) continue; Object.assign(pt, q.set || {}); for (const f of q.del || []) delete pt[f]; if (q.set && ("res" in q.set || "nulo" in q.set)) pt.fix = 1; }
  t.mod = Date.now(); n++; console.log("PARCHE", c.id, t.estado, (t.patas || []).map(p => `${p.jug}:${p.res}${p.nulo ? "N" : ""}`).join(" "));
}
// Fusión: tickets leídos de capturas (por ejemplo, cash outs que no estaban registrados). Si ya existe uno con el mismo
// monto y la mayoría de las patas iguales (apellido + línea), se actualiza con el resultado; si no, se agrega.
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim();
const ape = n => norm(n).split(/\s+/).filter(Boolean).slice(-1)[0] || "";
const mismaPata = (p, q) => ape(p.jug) === ape(q.jug) && p.s === q.s && (p.s === "tarjetas" || p.L === q.L);
const rep = [];
for (const x of C.fusion || []) {
  const m = Object.values(R.r).find(t => t.stake && x.stake && Math.abs(t.stake - x.stake) <= x.stake * 0.01 && (!t.casa || !x.casa || t.casa === x.casa || t.casa === "Otra")
    && (!t.cuota || !x.cuota || Math.abs(t.cuota - x.cuota) <= x.cuota * 0.03)
    && Math.abs((t.patas || []).length - x.patas.length) <= 1 && x.patas.filter(q => (t.patas || []).some(p => mismaPata(p, q))).length >= (x.patas.length <= 3 ? x.patas.length : Math.ceil(x.patas.length * 0.8)));
  if (!m) { if (!x.id || R.del[x.id]) continue; R.r[x.id] = { ...x, mod: Date.now() }; n++; rep.push(`NUEVO ${x.casa} $${x.stake} → ${x.estado} ${x.cobro || ""}`); continue; }
  let c = 0;
  if (x.estado && (m.estado === "pendiente" || (m.estado === "cashout" && !m.cobro))) { m.estado = x.estado; m.autoEst = 0; c++; }
  if (x.cobro && !m.cobro) { m.cobro = x.cobro; c++; }
  for (const q of x.patas) { const p = (m.patas || []).find(p => mismaPata(p, q)); if (!p || p.res != null || p.nulo) continue;
    if (q.nulo) { p.nulo = 1; c++; } else if (q.res != null) { p.res = q.res; if (q.val != null) p.val = q.val; p.auto = 0; p.cap = 1; c++; } }
  if (c) { m.mod = Date.now(); n++; }
  rep.push(`${c ? "ACTUALIZADO" : "YA ESTABA"} ${m.id} ${m.casa} $${m.stake} → ${m.estado} ${m.cobro || ""}`);
}
if (rep.length) console.log(rep.join("\n"));
for (const d of C.del || []) { R.del[d] = Date.now(); delete R.r[d]; n++; }
// Borrados de más de 30 días ya no hacen falta
for (const [k, t] of Object.entries(R.del)) if (Date.now() - t > 30 * 86400e3) delete R.del[k];
R.ts = Date.now();
if (n) { await escribir(id, { "reg.json": R }); console.log(`Registro: ${n} cambios, ${Object.keys(R.r).length} apuestas.`); }
