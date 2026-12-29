// 📏 A mano: qué hizo cada jugador en el 1º cuarto, partido por partido (EQUIPOS="GSW,DEN"). Solo datos públicos de ESPN.
import "../docs/comun.js";
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", EQ = (process.env.EQUIPOS || "").split(","), DIAS = +(process.env.DIAS || 40);
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("j:", e && e.message) } return {}; };
const D = [...Array(DIAS)].map((_, i) => new Date(Date.now() - 9 * 3600e3 - (DIAS - i) * 864e5).toISOString().slice(0, 10)), H = {}, tri = c => LP.triEspn(c.team.abbreviation);
for (let i = 0; i < D.length; i += 5) for (const [f, sb] of await Promise.all(D.slice(i, i + 5).map(async f => [f, await j(B + "scoreboard?dates=" + f.replace(/-/g, ""))])))
  for (const e of (sb.events || []).filter(e => e.status.type.state === "post")) { const T = e.competitions[0].competitors.map(tri).filter(x => EQ.includes(x)); if (!T.length) continue;
    const S = await j(B + "summary?event=" + e.id), pl = LP.jugadasDe(S), u = pl.filter(p => p.per === 1).pop(); if (!u) continue;
    for (const a of LP.vistos(S).J.filter(a => T.includes(a.eq))) { const t = LP.totalesDe(pl, a.n, u.id); (H[a.eq + " " + a.n] = H[a.eq + " " + a.n] || []).push([f.slice(5), a.st ? 1 : 0, t.pts, t.reb, t.ast, t.fg3m]); } }
for (const [n, L] of Object.entries(H).sort()) { const suyo = EQ.some(q => q.length > 3 && LP.sameName(n.slice(4), q)), X = L.filter(x => suyo || x[1]).slice(-12); if (X.length < 4 && !suyo) continue; const c = (k, v) => X.filter(x => x[k] >= v).length;
  console.log(`» ${n} (${X.length} partidos, titular ${X.map(x => x[1]).join("")}, último ${X[X.length - 1][0]}) PTS ${X.map(x => x[2]).join(" ")} | 3+:${c(2, 3)} 5+:${c(2, 5)} 6+:${c(2, 6)} 8+:${c(2, 8)} 10+:${c(2, 10)} | REB ${X.map(x => x[3]).join(" ")} | 2+:${c(3, 2)} 3+:${c(3, 3)} 4+:${c(3, 4)} | AST ${X.map(x => x[4]).join(" ")} | 1+:${c(4, 1)} 2+:${c(4, 2)} 3+:${c(4, 3)} | TRI 1+:${c(5, 1)} 2+:${c(5, 2)}`); }

// El parte de hoy de esos equipos
for (const t of (await j(B + "injuries")).injuries || []) for (const i of t.injuries || []) { const e = LP.triEspn(((i.athlete || {}).team || {}).abbreviation || ""); if (EQ.includes(e)) console.log(`» parte ${e} ${i.athlete.displayName}: ${i.status} (${String(i.date).slice(0, 16)})`); }
