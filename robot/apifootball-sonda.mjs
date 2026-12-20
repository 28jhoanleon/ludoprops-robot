// Sonda: API-Football, un partido por fecha + equipo, y las estadísticas de sus jugadores
const KEY = (process.env.APIFOOTBALL_KEY || "").trim(), B = "https://v3.football.api-sports.io";
const pedir = async p => { const r = await fetch(B + p, { headers: { "x-apisports-key": KEY } }); const j = await r.json();
  console.log("PEDIDO", p.split("?")[0], r.status, "quedan hoy:", r.headers.get("x-ratelimit-requests-remaining"), j.errors && Object.keys(j.errors).length ? JSON.stringify(j.errors) : ""); return j; };
const F = await pedir(`/fixtures?date=${process.env.FECHA || "2026-12-19"}&timezone=America/Argentina/Buenos_Aires`);
const q = (process.env.Q || "belgrano").toLowerCase();
const fx = (F.response || []).find(f => (f.teams.home.name + " " + f.teams.away.name).toLowerCase().includes(q));
console.log("PARTIDOS ese día:", (F.response || []).length, "·", fx ? `${fx.fixture.id} ${fx.teams.home.name} ${fx.goals.home}-${fx.goals.away} ${fx.teams.away.name} · ${fx.league.name} · ${fx.fixture.status.short}` : "no está");
if (fx) {
  const P = await pedir(`/fixtures/players?fixture=${fx.fixture.id}`);
  for (const eq of P.response || []) for (const x of eq.players || []) { const s = x.statistics[0] || {};
    console.log("JUG", eq.team.name, "|", x.player.name, "| min", s.games?.minutes, "| remates", s.shots?.total, "| al arco", s.shots?.on, "| atajadas", s.goals?.saves, "| faltas", s.fouls?.committed, "| recibidas", s.fouls?.drawn, "| barridas", s.tackles?.total); }
}
