// Resultados de una jornada: box scores finales (ESPN) vs ✅/💎 de la app y patas de tickets.
import { LP, gistId, leer } from "./lib.mjs";
const FECHA = process.env.FECHA || "20261207";
const TICKETS = JSON.parse(process.env.TICKETS || "[]");
const TRI = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const sb = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${FECHA}`)).json();
const P = [];
for (const ev of sb.events || []) {
  const c = ev.competitions[0];
  console.log("PARTIDO", c.competitors.map(x => (TRI[x.team.abbreviation] || x.team.abbreviation) + " " + x.score).join(" - "), c.status.type.name, ev.date, ev.name, (c.notes || []).map(n => n.headline).join(" "));
  let su = {}; try { su = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${ev.id}`)).json(); } catch (e) { console.log("inicio:", e && e.message) }
  for (const t of ((su.boxscore || {}).players || [])) { const s = t.statistics[0], L = s.labels;
    for (const a of s.athletes) { if (a.didNotPlay || !a.stats || !a.stats.length) { P.push({ n: a.athlete.displayName, eq: TRI[t.team.abbreviation] || t.team.abbreviation, dnp: 1 }); continue; }
      const g = k => a.stats[L.indexOf(k)], ma = k => (g(k) || "0-0").split("-").map(Number);
      const [fgm, fga] = ma("FG"), [f3m, f3a] = ma("3PT"), [ftm, fta] = ma("FT");
      const x = { n: a.athlete.displayName, eq: TRI[t.team.abbreviation] || t.team.abbreviation, min: +g("MIN"), pts: +g("PTS"), reb: +g("REB"), ast: +g("AST"), stl: +g("STL"), blk: +g("BLK"), tov: +g("TO"), pf: +g("PF"), oreb: +g("OREB"), dreb: +g("DREB"), fgm, fga, fg3m: f3m, fg3a: f3a, ftm, fta };
      x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; x.fg2m = fgm - f3m; x.fg2a = fga - f3a;
      x.dd = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 2 ? 1 : 0; x.td = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 3 ? 1 : 0; P.push(x); } } }
const buscar = n => P.find(x => LP.sameName(x.n, n));
const valor = (n, pk) => { const x = buscar(n); if (!x) return { v: null, nota: "no encontrado" }; if (x.dnp) return { v: null, nota: "no jugó" }; if (/^1q_/.test(pk)) return { v: null, nota: "1º cuarto (sin dato)" }; return { v: x[pk], min: x.min }; };
// App
const id = await gistId(); const data = await leer(id, "data.json"); const state = (await leer(id, "state.json")) || {};
console.log("DATA titulo", data.titulo, "juegos", JSON.stringify(data.g), "fecha", data.fecha, "ts", new Date(data.ts).toISOString(), "lineas", data.r.length);
const R = LP.adjuntar(LP.expandir(data.r), data), cs = LP.casaSet(R), AN = LP.clasificar(R, "todas");
const ok = R.map((p, i) => ({ p, a: AN[i] })).filter(x => LP.isCasa(x.p, cs, "todas") && x.a.k == "ok");
let g = 0, t = 0, gt = 0, tt = 0; const porM = {};
for (const { p, a } of ok) { const pk = LP.pkOf(p), r = valor(p.n, pk); const res = r.v == null ? "—" : r.v > p.l ? "✅" : "❌";
  if (r.v != null) { t++; if (r.v > p.l) g++; if (a.top) { tt++; if (r.v > p.l) gt++; } const m = porM[pk] = porM[pk] || [0, 0]; m[1]++; if (r.v > p.l) m[0]++; }
  console.log("APP", a.top ? "💎" : "✅", res, p.n, p.eq, Math.floor(p.l) + 1 + "+", LP.mName(p), "| hizo", r.v ?? r.nota, r.min != null ? "(" + r.min + " min)" : "", "| u", p.u, "t", p.t, "mod", p.mod, "cons", a.cons, "cuota", p.cb || p.c3 || "-"); }
console.log("APP_TOTAL", g + "/" + t, "TOP", gt + "/" + tt, "POR_MERCADO", JSON.stringify(porM));
const fm = x => `${x.p.n} (${x.p.eq}) ${Math.floor(x.p.l) + 1}+ ${LP.mName(x.p)} | u${x.p.u} t${x.p.t}/${x.p.tn} mod${x.p.mod} cr${x.p.cr} | ${x.p.mn} | Betano ${x.p.cb || "-"} b365 ${x.p.c3 || "-"} | últ10 ${(x.p.v || []).slice(0, 10).join(",")}`;
R.map((p, i) => ({ p, a: AN[i] })).filter(x => LP.isCasa(x.p, cs, "todas") && x.a.k != "ok" && LP.CORE[LP.pkOf(x.p)] && x.a.no.length <= 1 && x.a.cons >= 70).sort((a, b) => b.a.cons - a.a.cons).slice(0, 15).forEach(x => console.log("CERCA", fm(x), "| falta:", x.a.no.join("; ")));
{ const vis = {}; data.r.forEach(p => { if (vis[p.n]) return; vis[p.n] = 1; if (p.les || p.dt) console.log("LES", p.n, p.eq, "|", p.les, "|", (p.lt || "").slice(0, 120), "|", (p.dt || "").slice(0, 140)); }); }
if (process.env.EQUIPOS) { const E = process.env.EQUIPOS.split(","); const vistos = {};
  R.map((p, i) => ({ p, a: AN[i] })).filter(x => E.includes(x.p.eq) && LP.isCasa(x.p, cs, "todas") && !/^1q_/.test(LP.pkOf(x.p)) && (x.p.cb || x.p.c3))
    .sort((a, b) => b.a.cons - a.a.cons).slice(0, 70).forEach(x => console.log("EQ", x.a.top ? "💎" : x.a.k == "ok" ? "✅" : x.a.k == "dud" ? "🟡" : "·", fm(x), "| cons", x.a.cons, "| no:", x.a.no.join("; ").slice(0, 120)));
  const vv = {}; data.r.forEach(p => { if (!E.includes(p.eq) || vv[p.n]) return; vv[p.n] = 1; console.log("JUG", p.n, p.eq, "|", p.mn, "|", p.les || "", "|", (p.dt || "").slice(0, 120)); }); }
console.log("OKPREV", JSON.stringify(state.okPrev || []).slice(0, 2000));
// Tickets
for (const tk of TICKETS) { let w = 0, l = 0, nd = 0; const L = [];
  for (const [n, pk, ln, an] of tk.p) { if (an) { L.push(`⊘ ${n} anulada`); continue; } const r = valor(n, pk), ok = r.v == null ? null : r.v > ln;
    if (ok == null) nd++; else if (ok) w++; else l++; L.push(`${ok == null ? "?" : ok ? "✅" : "❌"} ${n} ${Math.floor(ln) + 1}+ ${pk} → ${r.v ?? r.nota}${r.min != null ? " (" + r.min + "m)" : ""}`); }
  console.log("TICKET", tk.k, `${w} ok / ${l} mal / ${nd} sin dato`, l ? "PERDIDO" : nd ? "?" : "GANADO"); L.forEach(x => console.log("   ", x)); }
