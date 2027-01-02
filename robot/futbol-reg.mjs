// Sincroniza el Registro entre dispositivos: la web manda los cambios (CAMBIOS = {up:[apuestas], del:[ids]})
// y este robot los mezcla en reg.json del gist (gana la versión con "mod" más nuevo; los borrados quedan anotados).
import { gistId, leer, escribir, cambiarReg, jwkRobot, llaveReg, priv } from "./lib.mjs";
const FBR = globalThis.FBR;
let C; try { C = JSON.parse(process.env.CAMBIOS || "{}"); } catch { console.log("CAMBIOS inválido"); process.exit(0); }
// Desde los dispositivos llega cifrado: acá (y en los registros públicos de GitHub) solo se ve texto ilegible
if (C.e && C.d) { try { C = await FBR.abrirMio(jwkRobot(), C); } catch (e) { console.log("No pude abrir el mensaje:", e.message); process.exit(1); } }
const id = await gistId();
// Dispositivo nuevo: le dejo la clave del registro cifrada para él (solo quien tiene el token del repo puede pedirla)
if (C.dev && /^[a-z0-9]{6,20}$/.test(C.dev.id || "") && C.dev.pub) { const L = (await leer(id, "llaves.json")) || {}; for (const [k, v] of Object.entries(L)) if (Date.now() - (v.ts || 0) > 90 * 864e5) delete L[k];
  L[C.dev.id] = { ...(await FBR.cifrarPara(C.dev.pub, { k: FBR.b64(await llaveReg()) })), ts: Date.now() }; await escribir(id, { "llaves.json": L }); console.log("Dispositivo habilitado."); }
// Suscripción de avisos de la app de fútbol (la manda la web al tocar "Activar avisos")
if (C.sub && C.sub.endpoint) { const S = (await leer(id, "subs.json")) || {}; S.futbol = C.sub; S.ts = Date.now(); await escribir(id, { "subs.json": S }); console.log("Suscripción de avisos de fútbol guardada."); }
// Lo que se pide leer (reporte/buscar) vuelve cifrado para quien lo pidió (C.para = su clave pública)
const SAL = [], sale = x => { SAL.push(x); priv(x); };
// Cuotas de una lista de patas en las dos casas, de la última lectura de LudoProps: { cuotas: [{ eq: "leeds", jug: "okafor", s: "remates", L: 3.5 }] }
const CUO = []; if (C.cuotas) for (const a of ["futbol.json", ...[0, 1, 2].map(d => `futuro-${new Date(Date.now() - 3 * 3600e3 + d * 864e5).toISOString().slice(0, 10)}.json`)]) {
  const D = await leer(id, a).catch(() => null); if (!D || !Array.isArray(D.partidos)) continue; const lim = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const c of C.cuotas) for (const p of D.partidos) if (p.eq.some(e => lim(e.n).includes(lim(c.eq)))) for (const j of p.j || []) if (lim(j.n).includes(lim(c.jug))) { const q = ((p.q || {})[`${c.s}|${c.L}`] || {})[j.id] || [];
    CUO.push("CUO " + JSON.stringify({ archivo: a, leido: new Date(D.ts).toISOString(), partido: p.eq.map(e => e.n).join(" v "), jug: j.n, pid: j.id, s: c.s, L: c.L, bet365: q[0] ?? null, betano: q[1] ?? null })); }
}
const { unirTicket } = FBR;
const n0 = await cambiarReg(id, R => {
const tocados = [], marca = i => tocados.push(i); SAL.length = 0;
for (const x of C.up || []) { if (!x || !x.id || R.del[x.id]) continue; const antes = JSON.stringify(R.r[x.id] || null); R.r[x.id] = R.r[x.id] ? unirTicket(x, R.r[x.id]) : x; if (JSON.stringify(R.r[x.id]) !== antes) marca(x.id); }
// Reporte (solo lectura): deja en el log los tickets abiertos con sus patas, para revisar qué quedó colgado
if (C.reporte) {
  const ab = Object.values(R.r).filter(t => !R.del[t.id] && (t.estado === "pendiente" || (t.estado === "cashout" && !t.sinCO)));
  sale("REPORTE " + ab.length + " abiertos de " + Object.keys(R.r).length);
  for (const t of ab) sale("REP " + JSON.stringify({ id: t.id, casa: t.casa, tipo: t.tipo, stake: t.stake, cuota: t.cuota, est: t.estado, cobro: t.cobro, partido: t.partido, ts: t.ts, patas: (t.patas || []).map(p => [p.jug, p.eq || "", p.s, p.L, p.pid || "", p.mid || "", p.hora || p.fj || "", (p.eqn || []).join("|"), p.res, p.val, p.nulo ? 1 : 0, p.manual ? 1 : 0]) }));
}
// Buscar (solo lectura): tickets de cualquier estado que tengan alguno de estos jugadores, o borrados
for (const x of CUO) sale(x);
if (C.buscar) {
  const q = C.buscar.map(w => String(w).toLowerCase()); // "@rehechas" = las que pasaron de una cuota a otra
  for (const t of Object.values(R.r)) if (q.includes("@rehechas") && ((t.antes || []).length || t.vuelve) || (t.patas || []).some(p => q.some(w => String(p.jug || "").toLowerCase().includes(w))))
    sale("BUS " + JSON.stringify({ id: t.id, casa: t.casa, tipo: t.tipo, stake: t.stake, cuota: t.cuota, est: t.estado, cobro: t.cobro, sinCO: t.sinCO, antes: t.antes, vuelve: t.vuelve, ts: t.ts, mod: t.mod, orig: t.orig, patas: (t.patas || []).map(p => [p.jug, p.s, p.L, p.mid || p.cal || "", p.res, p.nulo ? 1 : 0, p.cal || "", p.calS || "", p.hora || "", p.liga || "", p.pid || "", p.ss ? 1 : 0, (p.eqn || []).join("|")]) }));
  sale("BORRADOS " + Object.keys(R.del).length);
}
// Parches puntuales (correcciones revisadas a mano): { id, t: {campos del ticket}, p: { índice: { set: {…}, del: [campos] } } }
for (const c of C.parches || []) {
  const t = R.r[c.id]; if (!t || R.del[c.id]) { sale("PARCHE sin ticket " + c.id); continue; }
  Object.assign(t, c.t || {});
  for (const [k, q] of Object.entries(c.p || {})) { const pt = (t.patas || [])[+k]; if (!pt) continue; Object.assign(pt, q.set || {}); for (const f of q.del || []) delete pt[f]; if (q.set && ("res" in q.set || "nulo" in q.set)) pt.fix = 1; }
  t.mod = Date.now(); marca(t.id); sale(`PARCHE ${t.id} ${t.estado} ` + (t.patas || []).map(p => `${p.jug}:${p.res}${p.nulo ? "N" : ""}`).join(" "));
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
  if (!m) { if (!x.id || R.del[x.id]) continue; R.r[x.id] = { ...x, mod: Date.now() }; marca(x.id); rep.push(`NUEVO ${x.casa} $${x.stake} → ${x.estado} ${x.cobro || ""}`); continue; }
  let c = 0;
  if (x.estado && (m.estado === "pendiente" || (m.estado === "cashout" && !m.cobro))) { m.estado = x.estado; m.autoEst = 0; c++; }
  if (x.cobro && !m.cobro) { m.cobro = x.cobro; c++; }
  for (const q of x.patas) { const p = (m.patas || []).find(p => mismaPata(p, q)); if (!p || p.res != null || p.nulo) continue;
    if (q.nulo) { p.nulo = 1; c++; } else if (q.res != null) { p.res = q.res; if (q.val != null) p.val = q.val; p.auto = 0; p.cap = 1; c++; } }
  if (c) { m.mod = Date.now(); marca(m.id); }
  rep.push(`${c ? "ACTUALIZADO" : "YA ESTABA"} ${m.id} ${m.casa} $${m.stake} → ${m.estado} ${m.cobro || ""}`);
}
if (rep.length) sale(rep.join("\n"));
for (const d of C.del || []) { R.del[d] = Date.now(); delete R.r[d]; marca(d); }
return tocados;
});
if (n0) console.log(`Registro: ${n0} cambios guardados.`);
if (C.para && SAL.length) console.log("CIFRADO " + JSON.stringify(await FBR.cifrarPara(C.para, SAL)));
