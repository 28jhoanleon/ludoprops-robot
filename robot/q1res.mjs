// Stats del 1º cuarto por jugador (play-by-play ESPN) de una fecha. Uso: FECHA=20261210 NOMBRES="A,B" node robot/q1res.mjs
const F = process.env.FECHA || new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ""), N = (process.env.NOMBRES || "").split(",").map(s => s.trim()).filter(Boolean);
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const js = async u => (await fetch(u)).json();
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const sb = await js(`${B}/scoreboard?dates=${F}`), S = {};
for (const e of sb.events || []) {
  const su = await js(`${B}/summary?event=${e.id}`), nom = {};
  (su.boxscore?.players || []).forEach(t => t.statistics?.forEach(st => st.athletes?.forEach(a => { nom[a.athlete.id] = a.athlete.displayName + " (" + t.team.abbreviation + ")"; })));
  for (const n of Object.values(nom)) S[n] = S[n] || { pts: 0, reb: 0, ast: 0, j: e.shortName };
  for (const p of su.plays || []) {
    if ((p.period?.number) !== 1) continue;
    const ids = (p.participants || []).map(x => x.athlete?.id), t = String(p.text || ""), ty = String(p.type?.text || "");
    const s0 = nom[ids[0]]; if (!s0) continue;
    if (p.scoringPlay) S[s0].pts += p.scoreValue || 0;
    if (/rebound/i.test(ty) && !/team/i.test(t)) S[s0].reb++;
    if (p.scoringPlay && /assist/i.test(t) && nom[ids[1]]) S[nom[ids[1]]].ast++;
  }
}
for (const n of N) { const k = Object.keys(S).find(x => norm(x).includes(norm(n))); console.log("Q1", n, "→", k ? k + " " + JSON.stringify(S[k]) : "no encontrado"); }
