// 📏 A mano: ¿alguna fuente trae cuotas de bet365 de jugadores en el 1º cuarto? Mira LudoProps (data.json, live.json) y Odds-API (todos los partidos de hoy).
import { gistId, leer, LP } from "./lib.mjs";
const log = x => console.log("» " + x), id = await gistId(), d = await leer(id, "data.json"), q = (d.r || []).filter(p => /^1q_/.test(LP.pkOf(p)));
log(`LudoProps ${new Date(d.ts).toISOString().slice(0, 16)}: 1º cuarto ${q.length} · con Betano ${q.filter(p => p.cb > 1).length} · con bet365 ${q.filter(p => p.c3 > 1).length} · otro cm ${q.filter(p => p.cm > 1).length}; resto: ${d.r.length - q.length} con bet365 ${d.r.filter(p => !q.includes(p) && p.c3 > 1).length}`);
if (q[0]) log("ejemplo " + JSON.stringify({ ...q[0], v: undefined }).slice(0, 500));
const K = process.env.ODDSAPI_KEY, B = "https://api.odds-api.io/v3/", g = async u => { const r = await fetch(B + u + "&apiKey=" + K, { signal: AbortSignal.timeout(20000) }); return r.ok ? r.json() : { error: r.status }; };
const ev = await g("events?sport=basketball&league=usa-nba&status=pending,live"), hoy = (Array.isArray(ev) ? ev : []).filter(e => +new Date(e.date) < Date.now() + 18 * 36e5); log("partidos Odds-API " + hoy.length + (ev.error ? " error " + ev.error : ""));
const T = {}; for (const e of hoy.slice(0, 4)) { const o = await g("odds?eventId=" + e.id + "&bookmakers=" + encodeURIComponent("Bet365,Betano")); if (o.error) { log("error " + o.error); continue; }
  for (const [c, M] of Object.entries(o.bookmakers || {})) for (const m of M) { for (const x of m.odds || []) { const k = c + " · " + m.name + " · " + String(x.label || "").replace(/^.*\(([^)]*)\).*$/, "$1"); if (/1st|first|quarter|1q|period|cuarto/i.test(m.name + " " + (x.label || ""))) T[k] = (T[k] || 0) + 1; } } }
log("mercados con algo de cuarto: " + JSON.stringify(T).slice(0, 1800));
