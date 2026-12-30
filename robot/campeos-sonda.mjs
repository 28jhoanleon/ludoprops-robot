// Solo lectura: estado de los campeos (archivos campeo-<mid>.json del gist)
import { gistId, leer } from "./lib.mjs";
const id = await gistId();
const r = await fetch(`https://api.github.com/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" } });
const g = await r.json();
for (const [n, f] of Object.entries(g.files || {}).filter(([n]) => n.startsWith("campeo-"))) {
  let c = f.content; if (f.truncated) c = await (await fetch(f.raw_url)).text();
  const x = JSON.parse(c), hace = Math.round((Date.now() - (x.ts || 0)) / 60000);
  console.log("CAMPEO", n, "|", x.txt, "|", x.hora || "", "| revisado hace", hace, "min |", JSON.stringify(x.casas || {}));
}
// A qué hora abrió cada mercado (BUSCA="everton|villa"): lo que vio el campeo, Odds-API y LudoProps. Solo horas y cantidades
const hh = x => x ? new Date(new Date(x) - 3 * 3600e3).toISOString().slice(5, 19).replace("T", " ") : "-", [ba, bb] = String(process.env.BUSCA || "").toLowerCase().split("|");
if (ba && bb) {
  for (const v of ((await leer(id, "velocidad.json").catch(() => null)) || { L: [] }).L.slice(-14)) console.log("VEL", v.txt, "|", v.merc, "| visto", hh(v.visto), "| antes", hh(v.antes), "| Odds-API", hh(v.upd));
  const K = (process.env.ODDSAPI_KEY || "").trim(), B = "https://api.odds-api.io/v3", get = async (r, q) => { const x = await fetch(`${B}${r}?apiKey=${K}&${q}`); return x.json().catch(() => null); }, iso = m => new Date(m).toISOString().slice(0, 19) + "Z";
  const L = await get("/events", `sport=football&bookmaker=Bet365&status=pending&to=${iso(Date.now() + 9 * 864e5)}&limit=5000`), es = (Array.isArray(L) ? L : []).filter(e => (e.home + " " + e.away).toLowerCase().includes(ba) && (e.home + " " + e.away).toLowerCase().includes(bb)); console.log("eventos", Array.isArray(L) ? L.length : JSON.stringify(L).slice(0, 150).replaceAll(K, "•"), es.length);
  for (const e of es.slice(0, 2)) { const o = await get("/odds", `eventId=${e.id}&bookmakers=Bet365`), M = (o && o.bookmakers && o.bookmakers.Bet365) || []; console.log("OA", e.home, "vs", e.away, hh(e.date), "| ahora", hh(Date.now()));
    for (const m of M) if (/player|shot/i.test(m.name)) console.log("  mercado", m.name, "| actualizado", hh(m.updatedAt), "| cuotas", (m.odds || []).length, "| jugadores", new Set((m.odds || []).map(x => x.label)).size);
    for (const n of ["Player Shots", "Player Shots on Target"]) { const m = M.find(x => x.name === n), T = []; for (const q of (m && m.odds || []).slice(0, 6)) { const r = await get("/odds/movements", `eventId=${e.id}&bookmaker=Bet365&market=${encodeURIComponent(n)}&marketLine=${encodeURIComponent(q.label)}`); const J = JSON.stringify(r || {}); for (const z of J.match(/\d{4}-\d\d-\d\dT[\d:.]+Z/g) || []) T.push(Date.parse(z)); for (const z of J.match(/"(?:timestamp|time|ts)":(\d{10,13})/g) || []) { const k = +z.match(/\d{10,13}/)[0]; T.push(k < 1e12 ? k * 1000 : k); } } console.log("  primera cuota vista", n, T.length ? hh(Math.min(...T)) : "sin historial", "| movimientos", T.length); } }
}
console.log("fin");
