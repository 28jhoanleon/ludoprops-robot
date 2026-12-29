// 🔎 A mano: cómo va (o cómo terminó) el 1º cuarto de los partidos de la jornada, con el jugada a jugada de ESPN
import "../docs/comun.js";
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", j = async u => (await fetch(u, { signal: AbortSignal.timeout(20000) })).json(), EQ = (process.env.EQUIPOS || "").split(",");
const f = new Date(Date.now() - 9 * 36e5).toISOString().slice(0, 10).replace(/-/g, "");
for (const e of (await j(B + "scoreboard?dates=" + f)).events || []) { const T = e.competitions[0].competitors.map(c => LP.triEspn(c.team.abbreviation)); if (!T.some(t => EQ.includes(t))) continue; console.log("» " + e.shortName + " " + e.status.type.shortDetail); if (e.status.type.state === "pre") continue;
  const S = await j(B + "summary?event=" + e.id), pl = LP.jugadasDe(S), u = pl.filter(p => p.per === 1).pop(); if (!u) continue; const X = LP.vistos(S).J.map(a => { const t = LP.totalesDe(pl, a.n, u.id); return `${a.n} (${a.eq}) ${t.pts}p ${t.reb}r ${t.ast}a ${t.fg3m}t`; }); console.log("»   1C: " + X.join(" · ").slice(0, 1800)); }
