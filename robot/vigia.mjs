// 👀 Vigía: mientras haya partidos con tickets tuyos en juego, mira ESPN cada 20 s y te avisa al celular
// (aunque la app esté cerrada) cuando hay tiempo muerto, fin de cuarto o entretiempo, con cómo van tus patas.
// Lo arranca el robot de avisos (tick) al empezar la noche; corre hasta que terminan los partidos (máx. ~5 h 50 min).
import { LP, gistId, leer, avisar } from "./lib.mjs";

const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const TRI = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const js = async u => { try { const r = await fetch(u, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch { return null; } };
const espera = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(), LIMITE = 5.8 * 3600e3, id = await gistId();

function stats(S) { // nombre → stats del partido (box ESPN) + 1º cuarto
  const o = {}, q1 = LP.q1De(S);
  for (const t of (S.boxscore && S.boxscore.players) || []) { const st = (t.statistics || [])[0] || {}, L = st.labels || [];
    for (const a of st.athletes || []) { if (!a.stats || !a.stats.length) continue; const g = k => a.stats[L.indexOf(k)], ma = k => String(g(k) || "0-0").split("-").map(Number);
      const x = { pts: +g("PTS") || 0, reb: +g("REB") || 0, ast: +g("AST") || 0, stl: +g("STL") || 0, blk: +g("BLK") || 0, tov: +g("TO") || 0, fg3m: ma("3PT")[0], fg3a: ma("3PT")[1], fgm: ma("FG")[0], fga: ma("FG")[1], ftm: ma("FT")[0], fta: ma("FT")[1] };
      x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; Object.assign(x, q1[a.athlete.displayName] || {}); o[a.athlete.displayName] = x; } }
  return o;
}
function pausaDe(ev, S) {
  const ty = ev.status && ev.status.type || {}, per = ev.status && ev.status.period || 0, clk = ev.status && ev.status.displayClock || "";
  if (ty.name == "STATUS_HALFTIME") return "Entretiempo";
  if (ty.state != "in") return "";
  const P = (S && S.plays) || [], u = P[P.length - 1] || {}, t = ((u.type || {}).text || "") + " " + (u.text || "");
  if (/timeout/i.test(t)) return /official|tv/i.test(t) ? "Tiempo muerto (TV)" : "Tiempo muerto";
  if (/end of (the )?(\d|1st|2nd|3rd|4th|quarter|period)|end period/i.test(t) || ((clk == "0.0" || clk == "0:00") && per < 4)) return "Fin del " + per + "º cuarto";
  return "";
}
const MN = { pts: "pts", reb: "reb", ast: "ast", fg3m: "triples", fg3a: "triples int.", pa: "P+A", pr: "P+R", ra: "R+A", pra: "PRA", stl: "robos", blk: "tapas", tov: "pérdidas", "1q_pts": "1ºC pts", "1q_reb": "1ºC reb", "1q_ast": "1ºC ast" };

const visto = {}; let vueltas = 0;
while (Date.now() - T0 < LIMITE) {
  const tk = (await leer(id, "tk.json").catch(() => null)) || { t: {} }, data = await leer(id, "data.json").catch(() => null);
  const fecha = (data && data.fecha) || LP.artParts().fecha;
  const abiertos = Object.values(tk.t || {}).filter(t => !t.aj && t.cash == null && t.patas.some(p => !p.res && !p.anul) && (t.fecha === fecha || t.patas.some(p => p.f === fecha)));
  const sb = await js(`${B}/scoreboard?dates=${fecha.replace(/-/g, "")}`), evs = (sb && sb.events) || [];
  const enJuego = evs.filter(e => ((e.status || {}).type || {}).state == "in"), quedan = evs.filter(e => ((e.status || {}).type || {}).state != "post");
  if (!quedan.length) { console.log("Terminaron todos los partidos."); break; }
  if (!abiertos.length && vueltas > 3) { console.log("No hay tickets tuyos abiertos hoy: me voy."); break; }
  for (const ev of enJuego) {
    const comp = (ev.competitions || [])[0] || {}, eq = (comp.competitors || []).map(c => TRI[c.team.abbreviation] || c.team.abbreviation);
    const S = await js(`${B}/summary?event=${ev.id}`); if (!S) continue;
    const ST = stats(S), nombres = Object.keys(ST);
    // ¿Este partido toca algún ticket tuyo?
    const mias = []; abiertos.forEach(t => t.patas.forEach(p => { if (p.res || p.anul) return; const n = nombres.find(x => LP.sameName(x, p.n)); if (n) mias.push({ t, p, v: (ST[n] || {})[p.pk] }); }));
    if (!mias.length) continue;
    const pz = pausaDe(ev, S), k = ev.id;
    if (!pz) { visto[k] = ""; continue; }
    if (visto[k] === pz) continue; visto[k] = pz;
    const st = ev.status || {}, marc = (comp.competitors || []).map(c => (TRI[c.team.abbreviation] || c.team.abbreviation) + " " + c.score).join(" - ");
    const cuerpo = mias.slice(0, 6).map(({ p, v }) => { const ok = p.u ? v < p.l : v > p.l; return (ok ? "✅ " : "") + p.n.split(" ").slice(-1)[0] + " " + (v ?? "?") + "/" + (p.u ? "<" + p.l : Math.floor(p.l) + 1) + " " + (MN[p.pk] || p.pk); }).join(" · ");
    await avisar(`⏸ ${pz} · ${LP.corto(eq[1] || "")} vs ${LP.corto(eq[0] || "")}`, `${marc} · ${st.period || ""}º C ${st.displayClock || ""}\n${cuerpo}`, "pausa-" + ev.id);
  }
  vueltas++; if (vueltas % 30 === 0) console.log(`Vigía: ${vueltas} vueltas, ${enJuego.length} en juego, ${abiertos.length} tickets abiertos`);
  await espera(enJuego.length ? 20000 : 120000);
}
console.log("Vigía terminado tras", Math.round((Date.now() - T0) / 60000), "min");
