// 🔎 A mano: mira planillas en vivo hasta que cambie algo importante (ESPN, público)
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", j = async u => { try { const r = await fetch(u + "&_=" + Date.now(), { signal: AbortSignal.timeout(9000) }); if (r.ok) return await r.json(); } catch (e) { } return null; }, t0 = Date.now();
const M = { "Luka Doncic": 31, "Luka Dončić": 31, "Quentin Grimes": 9, "Aday Mara": 11, "Jared McCain": 16, "Devin Booker": 26, "Miles Bridges": 14 }, ya = (process.env.YA || "YAYA").split(","), FIN = [];
const sb = await j(B + "scoreboard?dates=20261231"), ids = sb.events.filter(e => /OKC|LAL|PHX/.test(e.shortName)).map(e => e.id); let u = "";
for (;;) { const O = []; const hay = []; let fines = 0;
  for (const S of await Promise.all(ids.map(i => j(B + "summary?event=" + i)))) { if (!S) continue; const c = S.header.competitions[0], post = c.status.type.state === "post"; O.push(c.competitors.map(x => x.team.abbreviation + " " + x.score).join("-") + " " + c.status.type.shortDetail);
    for (const t of S.boxscore.players) { const s = t.statistics[0], L = s.labels || s.names; for (const a of s.athletes) { const m = M[a.athlete.displayName]; if (!m) continue; const g = k => +(a.stats || [])[L.indexOf(k)] || 0, n = a.athlete.displayName.split(" ").pop(); O.push(`${n} ${g("PTS")}/${m} ${g("MIN")}m f${g("PF")}`); if (g("PTS") >= m) hay.push(n); else if (post) hay.push("PERDIO-" + n); } } }
  u = O.join(" · "); const nu = hay.filter(x => !ya.includes(x));
  if (nu.some(x => /Mara|PERDIO/.test(x)) || nu.length >= +(process.env.NN || 9)) { console.log("» AVISO " + nu.join(",") + " || " + u); break; }
  if (Date.now() - t0 > 240000) { console.log("» SIGUE " + hay.join(",") + " || " + u); break; } await new Promise(r => setTimeout(r, 6000)); }
// 1798772939
// 1798773211
// 1798773480
// 1798773754
