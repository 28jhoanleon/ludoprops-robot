// Solo lectura: nombres y valores de las estadísticas por jugador que da ESPN en un partido del calendario
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), CAL = (await leer(id, "calendario.json")) || { p: [] }, Q = (process.env.Q || "arsenal").toLowerCase();
const ev = CAL.p.filter(e => e.e.some(q => q[1].toLowerCase().includes(Q))).sort((a, b) => Math.abs(Date.parse(a.h) - Date.now()) - Math.abs(Date.parse(b.h) - Date.now()))[0];
console.log("EV", ev.id, ev.s, ev.e.map(q => q[1]).join(" vs "), ev.h);
const r = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${ev.s}/summary?event=${ev.id}`)).json();
for (const t of r.rosters || []) for (const a of (t.roster || []).filter(a => a.starter).slice(0, 6))
  console.log("JUG", t.team.displayName, "|", a.athlete.displayName, "|", (a.stats || []).map(z => `${z.name}=${z.value}`).join(" "));
// Totales del equipo (para comparar faltas)
for (const t of (r.boxscore && r.boxscore.teams) || []) console.log("EQ", t.team.displayName, (t.statistics || []).filter(z => /foul|tackl/i.test(z.name)).map(z => `${z.name}=${z.displayValue}`).join(" "));
