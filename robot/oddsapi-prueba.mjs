// Prueba de Odds-API.io (solo lectura): ¿ya muestra los remates de bet365 de partidos lejanos?
const KEY = (process.env.ODDSAPI_KEY || "").trim();
if (!KEY) { console.log("FALTA el secreto ODDSAPI_KEY en GitHub"); process.exit(1); }
const B = "https://api.odds-api.io/v3";
let n = 0;
const get = async (ruta, q) => { n++; const u = `${B}${ruta}?apiKey=${encodeURIComponent(KEY)}&${q}`; const r = await fetch(u); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = { raw: t.slice(0, 300) } } return { st: r.status, j }; };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const BUSCO = [["roma", "frosinone"], ["paderborn", "leipzig"], ["lille", "strasbourg"], ["paris fc", "havre"], ["aston villa", "liverpool"], ["liverpool", "tottenham"]];
const hasta = new Date(Date.now() + 45 * 864e5).toISOString().slice(0, 19) + "Z"; // sin "to" la API corta a 14 días
const { st, j } = await get("/events", `sport=football&bookmaker=Bet365&status=pending&to=${hasta}&limit=5000`);
if (st !== 200) { console.log("events → HTTP", st, JSON.stringify(j).slice(0, 300)); process.exit(1); }
const ev = Array.isArray(j) ? j : j.data || j.events || [];
console.log("Partidos de fútbol pendientes en bet365:", ev.length, "· forma:", JSON.stringify(ev[0] || {}).slice(0, 300));
const ligas = {}; for (const e of ev) { const l = (e.league && e.league.name) || "?"; if (/argentin|brazil|brasil/i.test(l)) ligas[l] = (ligas[l] || 0) + 1; }
console.log("Argentina/Brasil en los próximos 45 días:", JSON.stringify(ligas));
const nom = e => [e.home, e.away, e.home_team, e.away_team, e.homeTeam, e.awayTeam].filter(Boolean).map(x => norm(x.name || x));
for (const [a, b] of BUSCO) {
  const e = ev.find(x => { const t = nom(x).join(" | "); return t.includes(a) && t.includes(b); });
  if (!e) { console.log(`\n❓ ${a} vs ${b}: no está en la lista de bet365`); continue; }
  const o = await get("/odds", `eventId=${e.id}&bookmakers=Bet365`);
  if (o.st !== 200) { console.log(`\n${nom(e).join(" vs ")} → HTTP ${o.st}`, JSON.stringify(o.j).slice(0, 200)); continue; }
  if (!globalThis._vi) { globalThis._vi = 1; console.log("  claves de la respuesta:", Object.keys(o.j).join(", "), "| urls:", JSON.stringify(o.j.urls || o.j.bookmakerUrls || o.j.links || null).slice(0, 300)); const txt = JSON.stringify(o.j); const m = txt.match(/https?:[^"]+bet365[^"]*/i); console.log("  link bet365 en la respuesta:", m ? m[0] : "ninguno"); }
  const mk = ((o.j.bookmakers || {}).Bet365 || []);
  const nombres = mk.map(m => `${m.name}(${(m.odds || []).length})`);
  const jug = mk.filter(m => /player|shot|remate|tiro|save/i.test(m.name));
  console.log(`\n${nom(e).join(" vs ")} · ${e.date || e.startTime || e.commence_time || ""}`);
  console.log("  mercados de jugadores:", jug.length ? jug.map(m => `${m.name} (${m.odds.length}) act. ${m.updatedAt}`).join(" | ") : "ninguno todavía");
  if (jug[0]) console.log("  ejemplo:", JSON.stringify(jug[0].odds.slice(0, 3)).slice(0, 300));
  if (!jug.length) console.log("  (todos los mercados:", nombres.slice(0, 25).join(", "), ")");
}
console.log("\nConsultas usadas:", n);
