// Todos los jugadores NBA (planteles ESPN) → gist jug.json, para que la web reconozca nombres en los tickets aunque no jueguen hoy.
import { gistId, leer, escribir } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba", TRI = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const js = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { console.log("js:", e && e.message) } } return null; };
export async function plantillas(forzar) {
  const id = await gistId(), prev = await leer(id, "jug.json");
  if (!forzar && prev && prev.num && Date.now() - prev.ts < 3 * 864e5) return prev;
  const t = await js(`${B}/teams`), eqs = (((t || {}).sports || [])[0]?.leagues?.[0]?.teams || []).map(x => x.team);
  const j = {}, num = {}, eqN = {};
  await Promise.all(eqs.map(async e => { const tri = TRI[e.abbreviation] || e.abbreviation; eqN[tri] = [e.displayName, e.shortDisplayName, e.name, e.location].filter(Boolean);
    const r = await js(`${B}/teams/${e.id}/roster`); ((r || {}).athletes || []).flatMap(a => a.items ? a.items : [a]).forEach(a => { const n = a.displayName || a.fullName; j[n] = tri; if (a.jersey != null && a.jersey !== "") num[n] = String(a.jersey); }); }));
  if (Object.keys(j).length < 300) { console.log("Planteles incompletos:", Object.keys(j).length); return prev; }
  const out = { ts: Date.now(), j, num, eq: eqN }; await escribir(id, { "jug.json": out }); console.log("Planteles:", Object.keys(j).length, "jugadores"); return out;
}
if (process.argv[1] && process.argv[1].endsWith("plantillas.mjs")) { const o = await plantillas(true); if (process.env.VOLCAR) console.log("JUGJSON " + JSON.stringify(o)); }
