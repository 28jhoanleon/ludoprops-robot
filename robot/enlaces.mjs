// 🔗 Enlace directo a cada partido de NBA en Betano, con Odds-API.io (la casa tiene que estar elegida en el plan). Sin clave o sin datos devuelve {}
import { fileURLToPath } from "node:url";
const B = "https://api.odds-api.io/v3";
const get = async (ruta, q = "") => { const r = await fetch(`${B}${ruta}?apiKey=${encodeURIComponent((process.env.ODDSAPI_KEY || "").trim())}&${q}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(ruta + " " + r.status); return r.json(); };
const arr = j => Array.isArray(j) ? j : (j && (j.data || j.events || j.bookmakers || j.items)) || [];
/* La API da el enlace de otra Betano (betano.de/live/equipos/ID/). El número del partido es el mismo: se arma el de Argentina */
export const aArgentina = u => { const m = String(u || "").match(/^https:\/\/[^/]*betano\.[^/]+\/([^/]+)\/([a-z0-9-]+)\/(\d+)\/?/i); return m ? `https://www.betano.bet.ar/${m[1] === "live" ? "live" : "cuotas-de-partido"}/${m[2]}/${m[3]}/` : ""; };
export async function enlacesBetano(log = () => { }) {
  if (!(process.env.ODDSAPI_KEY || "").trim()) return [];
  const sel = arr(await get("/bookmakers/selected").catch(e => { log("elegidas: " + e.message); return []; })).map(x => x.name || x.bookmaker || x).filter(x => typeof x === "string");
  log("casas elegidas: " + sel.join(", "));
  const casa = sel.find(x => /^betano.*(ar|arg)/i.test(x)) || sel.find(x => /^betano$/i.test(x)) || sel.find(x => /betano/i.test(x)) || "Betano", iso = m => new Date(m).toISOString().slice(0, 19) + "Z", out = [];
  const ev = arr(await get("/events", `sport=basketball&league=usa-nba&from=${iso(Date.now() - 5 * 36e5)}&to=${iso(Date.now() + 20 * 36e5)}&limit=200`)).filter(e => !e.league || /usa-nba$/.test(e.league.slug || ""));
  log(casa + ": " + ev.length + " partidos");
  for (const e of ev.slice(0, 16)) { const o = await get("/odds", `eventId=${e.id}&bookmakers=${encodeURIComponent(casa)}`).catch(x => { log(e.home + ": " + x.message); return null; }); if (!o) continue;
    const u = (o.urls || {})[casa] || Object.values(o.urls || {})[0] || "", ar = aArgentina(u), M = (o.bookmakers || {})[casa] || []; log(`${e.home} - ${e.away} · ${e.status} · ${M.length} mercados · ${ar || "sin enlace"}`); if (ar) out.push({ h: e.home, a: e.away, u: ar, vivo: e.status === "live" ? 1 : 0 }); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await enlacesBetano(x => console.log("» " + x)).catch(e => console.log("» error: " + e.message));
