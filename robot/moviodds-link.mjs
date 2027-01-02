// Links de MoviOdds al partido en bet365 y los números de selección (para probar un cupón ya cargado). Sin cuotas
const KEY = (process.env.MOVIODDS_KEY || "").trim(), B = "https://moviodds.com"; if (!KEY) { console.log("Sin MOVIODDS_KEY."); process.exit(0); }
const r = await fetch(B + "/odds?links=1&groups=50554,50555&league=" + encodeURIComponent("England Premier League"), { headers: { "X-API-Key": KEY }, signal: AbortSignal.timeout(60000) }); const j = await r.json(), F = Array.isArray(j) ? j : j.matches || j.fixtures || j.data || Object.values(j).find(Array.isArray) || [];
const re = new RegExp(process.env.BUSCA || "bournemouth", "i"), M = F.filter(f => !f.in_play && re.test(f.home + " " + f.away)).slice(0, 3);
for (const f of M) { console.log(`PARTIDO ${f.id} ${f.home} v ${f.away} ${f.kickoff_utc}`); for (const [k, v] of Object.entries(f)) if (/link|url/i.test(k)) console.log(`LINK ${k}: ${JSON.stringify(v)}`);
  for (const q of f.quotes || []) if (+q.handicap === 1.5 || +q.handicap === .5) console.log(`SEL ${q.fixture_id}-${q.sel_id} ${q.group_name} ${q.side} ${q.label || q.handicap}`); }
