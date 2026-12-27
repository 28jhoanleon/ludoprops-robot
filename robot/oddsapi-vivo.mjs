// Prueba a mano: ¿Odds-API trae líneas de jugador con el partido en juego? Y qué enlaces y señales de "puede no volver" tiene la app
import { gistId, leer, LP } from "./lib.mjs";
const KEY = (process.env.ODDSAPI_KEY || "").trim(), O = "https://api.odds-api.io/v3";
const get = async r => { const x = await fetch(`${O}${r}${r.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(KEY)}`, { signal: AbortSignal.timeout(25000) }), t = await x.text(); if (!x.ok) throw new Error(x.status + " " + t.slice(0, 200).replace(KEY, "***")); return JSON.parse(t); };
const ev = (await get("/events?sport=basketball&status=live&limit=500")).filter(e => /usa-nba$/.test((e.league || {}).slug || ""));
for (const e of ev) for (const c of ["Bet365 AR", "Bet365", "Betano"]) try { const o = await get(`/odds?eventId=${e.id}&bookmakers=${encodeURIComponent(c)}`); for (const [bk, M] of Object.entries(o.bookmakers || {})) console.log("» " + e.home + " " + bk + ": " + M.map(m => m.name + (m.odds || []).filter(x => x.label).length).join(", ").slice(0, 900)); console.log("»   " + JSON.stringify(o.urls || {})); } catch (x) { console.log("» " + e.home + " " + c + ": " + x.message); }
const id = await gistId(), A = await leer(id, "ambulancia.json"), R = await leer(id, "rot.json"); console.log("» ambulancia " + JSON.stringify(A).slice(0, 1800)); console.log("» señales " + JSON.stringify((R || {}).med));
