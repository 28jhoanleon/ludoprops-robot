// Sonda: qué devuelve ESPN de un partido (estado y jugadores con remates)
const [ligas, fecha, eq] = [process.env.LIGA, process.env.FECHA, (process.env.EQ || "").toLowerCase()];
const B = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
for (const liga of ligas.split(",")) {
const sb = await fetch(`${B}${liga}/scoreboard?dates=${fecha}`).then(r => r.ok ? r.json() : ({ events: [], err: r.status })).catch(e => ({ events: [], err: e.message }));
console.log("LIGA", liga, (sb.events || []).length, sb.err || "");
for (const ev of sb.events || []) {
  if (!ev.name.toLowerCase().includes(eq)) continue;
  console.log("EVENTO", ev.id, ev.name, ev.date, ev.status && ev.status.type && ev.status.type.detail);
  const s = await (await fetch(`${B}${liga}/summary?event=${ev.id}`)).json();
  console.log("rosters:", (s.rosters || []).length, (s.rosters || []).map(r => (r.team && r.team.displayName) + ":" + (r.roster || []).length));
  for (const r of s.rosters || []) for (const x of r.roster || []) { const v = {}; for (const k of x.stats || []) v[k.name] = k.value; console.log(" ", x.athlete && x.athlete.displayName, x.starter ? "TIT" : "sup", "totalShots=" + v.totalShots, "shotsOnTarget=" + v.shotsOnTarget, "nstats=" + (x.stats || []).length); }
}
}
