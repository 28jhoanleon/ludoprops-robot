// 👀 A mano: cómo van unos jugadores hoy (titular, minutos, números del partido y del 1º cuarto) y qué dice el parte. Solo datos públicos de ESPN.
import "../docs/comun.js"; import "../docs/logic.js"; const LP = globalThis.LP, B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", log = x => console.log("» " + x), j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { } return {}; };
const N = { DET: ["Jalen Duren", "Ausar Thompson", "Duncan Robinson"], NOP: ["Derik Queen", "Jalen Green"], WAS: ["Trae Young", "AJ Dybantsa"], TOR: ["Collin Murray-Boyles", "RJ Barrett"], CHI: ["Josh Giddey", "Nic Claxton", "Tre Jones"], BOS: ["Jayson Tatum", "Neemias Queta"], NYK: ["Josh Hart", "Karl-Anthony Towns"], UTA: ["Ace Bailey", "Keyonte George"], PHI: ["VJ Edgecombe", "Tyrese Maxey"], PHX: ["Collin Gillespie", "Luke Kennard"], HOU: ["Amen Thompson", "Alperen Sengun"], GSW: ["Yaxel Lendeborg","Jabari Smith Jr.","Gui Santos","Brandin Podziemski"] };
const sb = await j(B + "scoreboard?dates=20261230"); for (const e of sb.events || []) { const S = await j(B + "summary?event=" + e.id), pl = LP.jugadasDe(S), u = pl.filter(p => p.per === 1).pop(), c = e.competitions[0].competitors; log(`${e.shortName} · ${e.status.type.shortDetail} · ${c.map(t => t.team.abbreviation + " " + t.score).join(" - ")}`);
  const J = {}; for (const t of (S.boxscore || {}).players || []) { const eq = LP.triEspn(t.team.abbreviation), s = (t.statistics || [])[0] || {}, L = s.labels || s.names || []; for (const a of s.athletes || []) J[a.athlete.displayName] = { eq, st: a.starter, v: k => (a.stats || [])[L.indexOf(k)], dnp: a.didNotPlay }; const T = (s.athletes || []).filter(a => a.starter).map(a => a.athlete.displayName); if (T.length) log("  titulares " + eq + ": " + T.join(", ")); }
  for (const t of c) for (const n of N[LP.triEspn(t.team.abbreviation)] || []) { const k = Object.keys(J).find(x => LP.sameName(x, n)), a = J[k], parte = (S.injuries || []).flatMap(x => x.injuries || []).find(i => LP.sameName(i.athlete.displayName, n)), q = u ? LP.totalesDe(pl, k || n, u.id) : null; if (!a && !parte && e.status.type.state === "pre") continue; log(`  ${n} (${LP.triEspn(t.team.abbreviation)}) ${a ? (a.st ? "TITULAR" : "suplente") : "sin datos"}${parte ? " · parte " + parte.status : ""}${a && a.v("MIN") ? ` · ${a.v("MIN")}m PTS ${a.v("PTS")} REB ${a.v("REB")} AST ${a.v("AST")} 3PT ${a.v("3PT")} FG ${a.v("FG")} F ${a.v("PF")}` : ""}${q ? ` · 1ºC: ${q.pts} pts ${q.reb} reb ${q.ast} ast` : ""}`); } }
// 1798685074
// 1798685349
// 1798686026
// 1798686959
// 1798687023
// 1798688134
// 1798688168
// 1798688232
// 1798689329
// 1798689373
// 1798690505
// 1798693266
// 1798694366
