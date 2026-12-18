// Prueba de TheStatsAPI: ¿ya muestra los remates de bet365 de partidos lejanos? (solo lectura, no guarda nada)
const KEY = (process.env.STATSAPI_KEY || "").trim();
if (!KEY) { console.log("FALTA el secreto STATSAPI_KEY en GitHub"); process.exit(1); }
const B = "https://api.thestatsapi.com/api";
const H = { Authorization: "Bearer " + KEY, Accept: "application/json" };
// Prueba con cupo chico (200 consultas, ~12 por minuto): pocas consultas y con pausa
const dormir = ms => new Promise(r => setTimeout(r, ms));
let n = 0;
const get = async ruta => { n++; await dormir(6000); const r = await fetch(B + ruta, { headers: H }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = { raw: t.slice(0, 300) } } return { st: r.status, j }; };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const BUSCO = [["roma", "frosinone", "2027-01-02"], ["paderborn", "leipzig", "2027-01-09"], ["lille", "strasbourg", "2027-01-03"], ["paris fc", "havre", "2027-01-03"], ["liverpool", "tottenham", "2026-12-19"], ["aston villa", "liverpool", "2026-12-30"]];
const hoy = new Date(), f = d => new Date(hoy.getTime() + d * 864e5).toISOString().slice(0, 10);
const todos = [];
for (const fecha of [...new Set(BUSCO.map(x => x[2]))]) {
  for (let page = 1; page <= 3; page++) {
    const { st, j } = await get(`/football/matches?date_from=${fecha}&date_to=${fecha}&per_page=100&page=${page}`);
    if (st !== 200) { console.log(`matches ${fecha} → HTTP ${st}`, JSON.stringify(j).slice(0, 300)); break; }
    const L = Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : (j.data && j.data.matches) || [];
    if (!todos.length && L.length) console.log("forma de la respuesta:", JSON.stringify(L[0]).slice(0, 400));
    console.log(`${fecha}: ${L.length} partidos (página ${page})`);
    todos.push(...L); if (L.length < 100) break;
  }
}
console.log("Partidos encontrados en esas fechas:", todos.length);
const nom = m => [m.home_team && (m.home_team.name || m.home_team), m.away_team && (m.away_team.name || m.away_team)].map(norm);
for (const [a, b] of BUSCO) {
  const m = todos.find(x => { const [h, w] = nom(x); return (h.includes(a) && w.includes(b)) || (h.includes(b) && w.includes(a)); });
  if (!m) { console.log(`\n❓ ${a} vs ${b}: no está en la lista`); continue; }
  const id = m.id || m.match_id;
  const { st, j } = await get(`/v2/football/matches/${id}/odds/players?bookmaker=bet365`);
  if (st !== 200) { console.log(`\n${nom(m).join(" vs ")} (${id}) → HTTP ${st}`, JSON.stringify(j).slice(0, 200)); continue; }
  const bk = ((j.data && j.data.bookmakers) || []).find(x => /bet365/i.test(x.bookmaker)) || { markets: [] };
  const mk = Object.fromEntries(bk.markets.map(x => [x.name, x.players.length]));
  console.log(`\n${j.data.home_team.name} vs ${j.data.away_team.name} · ${j.data.kickoff_at}`);
  console.log("  bet365 mercados:", Object.keys(mk).length ? JSON.stringify(mk) : "ninguno todavía");
  const sh = bk.markets.find(x => x.name === "player_shots");
  if (sh) console.log("  ejemplo remates:", sh.players.slice(0, 4).map(p => `${p.name} ${p.market_type || ""} ${p.line ?? ""} @${p.odd}`).join(" | "));
}
console.log("\nConsultas usadas:", n);
