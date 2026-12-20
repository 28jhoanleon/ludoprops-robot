// Solo lectura: tickets pendientes con partidos de hoy y cómo van (ESPN, con Suplente+ cuando ESPN da el cambio)
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId();
const R = (await leer(id, "reg.json")) || { r: {}, del: {} }, CAL = (await leer(id, "calendario.json")) || { p: [] };
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), fArt = h => new Date(Date.parse(h) - 3 * 3600e3).toISOString().slice(0, 10);
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();
const tk = t => norm(t).split(/\s+/).filter(w => w.length > 2 && !["club", "the", "town", "city", "united"].includes(w));
const parecido = (a, b) => tk(a).some(x => tk(b).some(y => x === y || x.startsWith(y) || y.startsWith(x)));
const CAMPO = { remates: "totalShots", al_arco: "shotsOnTarget", atajadas: "saves", faltas: "foulsCommitted", recibidas: "foulsSuffered" };
const SUM = {};
async function partido(pt) {
  const eqs = [pt.eq, ...(pt.eqn || [])].filter(Boolean);
  const ev = (CAL.p || []).find(e => (pt.cal && String(e.id) === String(pt.cal)) || (fArt(e.h) === (pt.fj || (pt.hora && fArt(pt.hora))) && e.e.some(q => eqs.some(n => parecido(n, q[1])))));
  if (!ev) return null;
  if (!(ev.id in SUM)) SUM[ev.id] = fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${ev.s}/summary?event=${ev.id}`).then(r => r.ok ? r.json() : null).then(r => {
    if (!r) return null; const c = r.header.competitions[0], st = c.status;
    const sc = c.competitors.map(x => `${x.team.shortDisplayName} ${x.score ?? ""}`).join(" - ");
    return { est: st.type.state, det: st.type.shortDetail, sc, ros: (r.rosters || []).flatMap(x => x.roster || []) };
  }).catch(() => null);
  return SUM[ev.id];
}
const stat = (a, s) => { const z = (a.stats || []).find(z => z.name === CAMPO[s]); return z ? +z.value : 0; };
for (const t of Object.values(R.r)) {
  if (R.del[t.id] || !["pendiente", "cashout"].includes(t.estado)) continue;
  if (!(t.patas || []).some(p => (p.fj || (p.hora && fArt(p.hora))) === hoy)) continue;
  const lin = []; let ok = 0, mal = 0, nul = 0, viv = 0;
  for (const p of t.patas) {
    if (p.nulo) { nul++; lin.push(`   ${p.jug}: anulada`); continue; }
    if (p.res === 1 || p.res === 0) { p.res ? ok++ : mal++; lin.push(`   ${p.jug} ${p.sel}: ${p.res ? "✅" : "❌"} (${p.val ?? "?"})`); continue; }
    const x = await partido(p);
    if (!x || !x.ros.length) { lin.push(`   ${p.jug} ${p.sel}: sin datos en vivo${x ? " · " + x.det : ""}`); continue; }
    const a = x.ros.find(a => a.athlete && FB.mismoJugador(p.jug, a.athlete.displayName));
    if (!a || (!a.starter && x.est !== "pre")) { nul++; lin.push(`   ${p.jug} ${p.sel}: no es titular → se anula · ${x.sc} ${x.det}`); continue; }
    if (x.est === "pre") { lin.push(`   ${p.jug} ${p.sel}: por jugar · ${x.det}`); continue; }
    let v = stat(a, p.s), rep = "";
    const nec = p.s === "tarjetas" ? 1 : p.L + 0.5;
    if (a.subbedOut) { const r = x.ros.find(b => b.subbedIn && b.subbedInFor && b.subbedInFor.athlete && b.subbedInFor.athlete.id === a.athlete.id); if (r) { v += stat(r, p.s); rep = ` (+ ${r.athlete.displayName})`; } else rep = " (salió)"; }
    const sal = v >= nec; if (sal) ok++; else if (x.est === "post") mal++; else viv++;
    lin.push(`   ${p.jug} ${p.sel}: ${v}/${nec} ${sal ? "✅" : x.est === "post" ? "❌" : "⏳"}${rep} · ${x.sc} ${x.det}`);
  }
  console.log(`TK | ${t.casa} $${t.stake} @${t.cuota} | ${t.partido || ""} | ${ok} salieron, ${mal} fallaron, ${viv} en juego, ${nul} anuladas`);
  lin.forEach(l => console.log(l));
}
console.log("fin");
