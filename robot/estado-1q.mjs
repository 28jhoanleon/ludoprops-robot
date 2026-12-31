// 🔎 A mano: titulares, bajas y línea de los partidos de hoy (ESPN, público)
import { LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", log = x => console.log("» " + x), j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); } catch (e) { } return {}; };
const sb = await j(B + "scoreboard?dates=20261231");
for (const e of (sb.events || []).filter(e => Date.parse(e.date) < Date.parse("2026-12-31T23:30:00Z"))) { const c = e.competitions[0], S = await j(B + "summary?event=" + e.id), o = (c.odds || [])[0]; log(`${e.shortName} ${e.status.type.shortDetail} ${o ? o.details + " o/u " + o.overUnder : ""}`);
  for (const t of (S.boxscore || {}).players || []) { const A = ((t.statistics || [])[0] || {}).athletes || []; log(`  ${t.team.abbreviation} titulares: ${A.filter(a => a.starter).map(a => a.athlete.displayName).join(", ") || "todavía no"} · no juegan: ${A.filter(a => a.didNotPlay || a.active === false).map(a => a.athlete.displayName).join(", ")}`); }
  log("  parte: " + (S.injuries || []).map(t => t.team.abbreviation + ": " + (t.injuries || []).map(i => i.athlete.displayName + " " + i.status).join(", ")).join(" || ")); }
// 1798738426
// 1798739499
