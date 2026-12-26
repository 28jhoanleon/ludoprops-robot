// 📏 A mano: qué venía haciendo cada jugador antes de una fecha (PATAS="Jugador|mercado|N;…", ANTES="AAAA-MM-DD"). Solo datos públicos de ESPN.
import "../docs/logic.js";
const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", EQ = (process.env.EQUIPOS || "").split(","), ANTES = process.env.ANTES, DIAS = +(process.env.DIAS || 50);
const PT = (process.env.PATAS || "").split(";").filter(Boolean).map(x => { const [n, pk, N] = x.split("|"); return { n, pk, N: +N, v: [] }; }), COL = { pts: "PTS", reb: "REB", ast: "AST", fg3m: "3PT", stl: "STL", blk: "BLK" }, COM = { ra: ["reb", "ast"], pa: ["pts", "ast"], pr: ["pts", "reb"], pra: ["pts", "reb", "ast"] };
const j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { } return {}; };
const D = [...Array(DIAS)].map((_, i) => new Date(Date.parse(ANTES + "T12:00:00Z") - (DIAS - i) * 864e5).toISOString().slice(0, 10));
for (let i = 0; i < D.length; i += 5) for (const [f, sb] of await Promise.all(D.slice(i, i + 5).map(async f => [f, await j(B + "scoreboard?dates=" + f.replace(/-/g, ""))])))
  for (const e of (sb.events || []).filter(e => e.status.type.state === "post")) { if (!e.competitions[0].competitors.some(c => EQ.includes(LP.triEspn(c.team.abbreviation)))) continue;
    const S = await j(B + "summary?event=" + e.id);
    for (const t of (S.boxscore || {}).players || []) { const s = (t.statistics || [])[0]; if (!s) continue; const L = s.labels || s.names; for (const a of s.athletes || []) { if (!a.stats || !a.stats.length || a.didNotPlay) continue;
      for (const p of PT) if (LP.sameName(a.athlete.displayName, p.n)) p.v.push([(COM[p.pk] || [p.pk]).reduce((t, k) => t + (parseInt(a.stats[L.indexOf(COL[k])], 10) || 0), 0), parseInt(a.stats[L.indexOf("MIN")], 10) || 0, a.starter ? 1 : 0]); } } }
let todo = 1; for (const p of PT) { const V = p.v, c = X => X.filter(x => x[0] >= p.N).length, U = V.slice(-10); todo *= (c(V) + .5) / (V.length + 1);
  console.log(`» ${p.n} ${p.N}+ ${p.pk}: ${c(V)} de ${V.length} · últimos 10: ${c(U)} · de titular ${c(V.filter(x => x[2]))} de ${V.filter(x => x[2]).length} · ${U.map(x => x[0] + "(" + x[1] + "m" + (x[2] ? "T" : "") + ")").join(" ")}`); }
console.log("» todas juntas: 1 de cada " + Math.round(1 / todo));
