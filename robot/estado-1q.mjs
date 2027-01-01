// 🔎 A mano: planilla en vivo de hoy (ESPN, público)
import { LP } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", j = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(u + "&_=" + Date.now(), { signal: AbortSignal.timeout(9000) }); if (r.ok) return await r.json(); } catch (e) { } return null; };
const N = ["Victor Wembanyama", "Dylan Harper", "Trae Young", "Alex Sarr", "AJ Dybantsa", "Harrison Barnes", "Ja'Kobe Walter", "Jakob Poeltl", "Wendell Carter Jr.", "Ausar Thompson", "Desmond Bane", "Anthony Black", "Kevin Porter Jr.", "LeBron James", "Tari Eason", "Alperen Sengun", "Keyonte George", "Lauri Markkanen", "Payton Pritchard"];
const t = await j(B + "scoreboard?dates=20270101"); for (const e of t.events) { if (e.status.type.state === "pre") continue; const S = await j(B + "summary?event=" + e.id); console.log("»", e.shortName, e.competitions[0].competitors.map(c => c.team.abbreviation + " " + c.score).join(" - "), e.status.type.shortDetail); let pl = [], u; try { pl = LP.jugadasDe(S); u = pl.filter(p => p.per === 1).pop(); } catch (x) { }
  for (const q of S.boxscore.players || []) { const s = q.statistics[0], L = s.labels || s.names; for (const a of s.athletes) { const n = a.athlete.displayName; if (!N.includes(n)) continue; const g = k => (a.stats || [])[L.indexOf(k)] || "-"; let q1 = ""; try { const z = LP.totalesDe(pl, n, u.id); q1 = ` | 1C p${z.pts} r${z.reb} a${z.ast}`; } catch (x) { } console.log(`»   ${n} ${g("MIN")}m ${g("PTS")}p ${g("REB")}r ${g("AST")}a 3t ${g("3PT")} tl ${g("FT")} to ${g("TO")} f${g("PF")}${q1}`); } } }
// 1798847013
// 1798847492
// 1798847850
