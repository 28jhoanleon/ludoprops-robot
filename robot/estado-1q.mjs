// 🔎 A mano: planilla en vivo de los partidos de hoy (ESPN, público)
import { LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", log = x => console.log("» " + x), j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); } catch (e) { } return {}; };
const N = ["Devin Booker", "Mikal Bridges", "Miles Bridges", "Davion Mitchell", "Karl-Anthony Towns", "Luka Doncic", "Quentin Grimes", "Shai Gilgeous-Alexander", "Nikola Jokic", "Victor Wembanyama", "Carter Bryant", "Tobias Harris", "Dylan Harper", "Julian Champagnie", "Naz Reid", "Dennis Schroder", "Brandon Miller", "Christian Anderson", "Brayden Burries", "Ousmane Dieng", "Kel'el Ware", "Onyeka Okongwu", "Kingston Flemings", "James Harden", "Brook Lopez", "Kevin Porter Jr.", "Wendell Carter Jr.", "Tristan da Silva", "Kelly Oubre Jr.", "Aaron Nesmith", "Rudy Gobert", "Trey Lyles", "Donte DiVincenzo", "Ayo Dosunmu", "Julius Randle", "Zach LaVine", "Darius Acuff Jr.", "Tyler Bilodeau", "Jared McCain", "Aday Mara", "Klay Thompson", "Devin Booker", "Miles Bridges", "Josh Hart"];
const sb = await j(B + "scoreboard?dates=20261231");
for (const e of (sb.events || []).filter(e => e.status.type.state !== "pre")) { const S = await j(B + "summary?event=" + e.id), c = e.competitions[0].competitors; log(`== ${e.shortName} ${e.status.type.shortDetail} · ` + c.map(x => x.team.abbreviation + " " + x.score).join(" - "));
  for (const t of (S.boxscore || {}).players || []) { const s = (t.statistics || [])[0] || {}, L = s.labels || s.names || []; for (const a of s.athletes || []) { if (!N.some(n => LP.sameName(n, a.athlete.displayName))) continue; const g = k => (a.stats || [])[L.indexOf(k)] || 0; log(`  ${t.team.abbreviation} ${a.athlete.displayName}${a.starter ? " T" : ""}: ${g("MIN")}m ${g("PTS")}p ${g("REB")}r ${g("AST")}a · FG ${g("FG")} 3P ${g("3PT")} FT ${g("FT")} · tap ${g("BLK")} f ${g("PF")} per ${g("TO")} rob ${g("STL")}`); } } }
// 1798740926
// 1798747266
// 1798756566
{ const e = (sb.events || []).find(e => /BKN/.test(e.shortName)), S = await j(B + "summary?event=" + e.id); log("RANDLE " + e.shortName + " " + e.status.type.shortDetail + " parte: " + (S.injuries || []).map(t => t.team.abbreviation + ": " + (t.injuries || []).map(i => i.athlete.displayName + " " + i.status).join(", ")).join(" || ")); }
// 1798756607
{ const e = (sb.events || []).find(e => /DEN/.test(e.shortName)), S = await j(B + "summary?event=" + e.id); for (const p of (S.plays || []).filter(p => /Jokic/.test(p.text || "")).slice(-14)) log("JOK " + p.period.number + "C " + p.clock.displayValue + " " + p.text); for (const p of (S.plays || []).filter(p => /foul|injur/i.test(p.text || "") && /Jokic/.test(p.text)).slice(-6)) log("JOKF " + p.period.number + "C " + p.clock.displayValue + " " + p.text); }
// 1798757275
// 1798757647
// 1798758950
// 1798759374
// 1798760457
{ const e = (sb.events || []).find(e => /BKN/.test(e.shortName)), S = await j(B + "summary?event=" + e.id); for (const p of (S.plays || []).filter(p => /Randle/.test(p.text || "") && /enters|rebound/.test(p.text)).slice(-8)) log("RAN " + p.period.number + "C " + p.clock.displayValue + " " + p.text); }
// 1798760579
// 1798761946
// 1798763128
// 1798765847
// 1798766589
// 1798772808
// 1798774844
// 1798780161
