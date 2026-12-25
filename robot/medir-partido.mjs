// 📏 A mano: en un partido (FECHA y EQUIPO), cuándo habría avisado la 🧹 paliza y a quién juntaba. Solo datos públicos de ESPN.
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", j = async u => (await fetch(u)).json();
const min = p => (((p.period || {}).number || 1) - 1) * 12 + 12 - (c => c.includes(":") ? +c.split(":")[0] + c.split(":")[1] / 60 : +c)(String((p.clock || {}).displayValue || "0"));
const sb = await j(B + "scoreboard?dates=" + process.env.FECHA), e = (sb.events || []).find(e => (e.competitions[0].competitors || []).some(c => LP.triEspn(c.team.abbreviation) === process.env.EQUIPO));
if (!e) { console.log("» sin partido"); process.exit(0); }
const S = await j(B + "summary?event=" + e.id), PL = S.plays || [], V = LP.vistos(S); let ya = 0;
(S.boxscore.players || []).forEach(t => (t.statistics || []).forEach(x => (x.athletes || []).forEach(a => { a.active = true; })));
const dif = t => { let x = 0; for (const p of PL) { if (min(p) > t) break; if (p.awayScore != null) x = Math.abs(p.awayScore - p.homeScore); } return x; };
for (const a of V.J.filter(a => a.st)) { const u = a.E[a.E.length - 1]; console.log(`» ${a.eq} ${a.n}: última vez en cancha min ${u.t.toFixed(1)}`); }
for (let t = 30; t < 47.5; t += .5) { const x = LP.paliza(t, dif(t), LP.titulares(S, t).J, {}); if (t % 2 === 0) console.log(`» min ${t}: diferencia ${dif(t)}`); if (x && !ya) { ya = 1; console.log(`» AVISA min ${t} dif ${x.d} ${x.eq}: ` + x.J.map(o => `${o.n} (${o.af} min)`).join(", ")); } }
