// Sonda: qué ve Odds-API (bet365) de un partido ahora, y qué estado guardó el campeo
const KEY = (process.env.ODDSAPI_KEY || "").trim(), Q = (process.env.Q || "").toLowerCase().split(/\s+/).filter(Boolean), OA = "https://api.odds-api.io/v3";
const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
const L = await (await fetch(`${OA}/events?apiKey=${KEY}&sport=football&bookmaker=Bet365&from=${iso(Date.now() - 6 * 3600e3)}&to=${iso(Date.now() + 30 * 864e5)}&limit=3000`)).json();
const evs = (Array.isArray(L) ? L : []).filter(e => Q.every(w => (e.home + " " + e.away).toLowerCase().includes(w)));
console.log("eventos:", evs.map(e => `${e.id} ${e.home} vs ${e.away} ${e.date} ${e.status}`));
for (const e of evs.slice(0, 2)) {
  const r = await fetch(`${OA}/odds?apiKey=${KEY}&eventId=${e.id}&bookmakers=Bet365`); const o = await r.json();
  console.log("HTTP", r.status, "url:", o.urls && o.urls.Bet365);
  for (const m of ((o.bookmakers || {}).Bet365 || [])) console.log(" -", m.name, "|", (m.odds || []).length, "cuotas |", m.updatedAt, "|", JSON.stringify((m.odds || [])[0] || {}).slice(0, 120));
}
for (const mid of (process.env.MIDS || "").split(",").filter(Boolean)) { const r = await fetch(`https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/campeo-${mid}.json?t=${Date.now()}`); console.log("estado", mid, r.status, (await r.text()).slice(0, 400)); }
