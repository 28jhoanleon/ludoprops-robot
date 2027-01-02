// Datos en vivo de bet365 (MoviOdds) para la app de Jhoan: remates y arcos por jugador, reloj y la cuota en vivo de cada línea.
// La clave de MoviOdds queda acá. Solo contesta a la app, que se identifica con una huella de la clave de su registro (X-App).
// GET /vivo → los partidos en juego que traen jugadores · GET /vivo?f=id,id → el detalle de esos
const ORIGEN = "https://28jhoanleon.github.io", GRUPOS = "50554,50555", ARCO = "50554"; // Player Shots on Target · Player Shots
let U = { t: 0, l: [] }, yendo = null;
export const resumir = F => F.filter(f => f.stats && (f.stats.players || []).length).map(f => { const S = f.stats, c = S.clock || {}, q = {};
  for (const z of f.quotes || []) { const o = +z.odds_dec, n = Math.ceil(+z.handicap); if (z.suspended || !z.side || !(o > 1) || !(n > 0)) continue; const k = (String(z.group_id) === ARCO ? "a|" : "r|") + z.side; (q[k] = q[k] || {})[n] = o; }
  const T = (S.timeline || []).filter(x => x.type !== "corner" && x.type !== "offside");
  return { id: String(f.id), h: f.home, a: f.away, lg: f.league, k: f.kickoff_utc, sc: f.score || "", m: c.minute ?? null, fa: c.phase || "", u: S.updated_at || null, j: S.players.map(p => [p.name, +p.shots || 0, +p.shots_on_target || 0]), q, ev: T.slice(-6).map(x => [x.minute, x.type, String(x.text || "").slice(0, 90)]) }; });
async function traer(env) {
  if (Date.now() - U.t < 3000) return U; if (yendo) return yendo;
  yendo = (async () => { const r = await fetch(`https://moviodds.com/odds?in_play=1&stats=1&groups=${GRUPOS}`, { headers: { "X-API-Key": env.MOVIODDS_KEY }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error("MoviOdds " + r.status);
    const j = await r.json(), F = Array.isArray(j) ? j : j.matches || j.fixtures || j.events || j.data || Object.values(j).find(Array.isArray) || []; return (U = { t: Date.now(), l: resumir(F) }); })().finally(() => { yendo = null; });
  return yendo;
}
export async function vivo(req, env, iguales) {
  const H = { "Access-Control-Allow-Origin": ORIGEN, "Access-Control-Allow-Headers": "X-App", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  if (!iguales(req.headers.get("X-App"), env.APP_CLAVE)) return new Response("no", { status: 403, headers: H });
  if (!env.MOVIODDS_KEY) return Response.json({ apagado: 1 }, { headers: H });
  try { const d = await traer(env), f = (new URL(req.url).searchParams.get("f") || "").split(",").filter(Boolean);
    return Response.json({ t: d.t, l: f.length ? d.l.filter(x => f.includes(x.id)) : d.l.map(({ id, h, a, lg, k }) => ({ id, h, a, lg, k })) }, { headers: H });
  } catch (e) { console.log("vivo:", e.message); return Response.json({ error: 1 }, { status: 502, headers: H }); }
}
