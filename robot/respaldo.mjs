// Respaldo para cuando LudoProps está caída: cuotas de jugadores de bet365 (Odds-API.io, con todos los escalones)
// + partido por partido de cada jugador (ESPN) para sacar los % de últimos 20 y temporada.
// Solo escribe data.json si hoy no hubo una lectura completa de LudoProps. Con PRUEBA=1 no guarda nada.
import { LP, gistId, leer, escribir, COMUN } from "./lib.mjs"; import { fileURLToPath } from "node:url";
import { minutos, calendario, js, lotes, mismo, esp, B } from "./minutos.mjs";
const KEY = (process.env.ODDSAPI_KEY || "").trim(), OA = "https://api.odds-api.io/v3";
const PK = { "Points": "pts", "Rebounds": "reb", "Assists": "ast", "3 Point FG": "fg3m", "Pts+Asts": "pa", "Pts+Rebs": "pr", "Pts+Rebs+Asts": "pra", "Rebs+Asts": "ra", "Steals": "stl", "Blocks": "blk", "Steals+Blocks": "sb" };
const NBA = Object.fromEntries(Object.entries(LP.TM).map(([id, t]) => [t, id]));
export const triEq = n => Object.keys(LP.TEAM).find(t => LP.TEAM[t] === n) || LP.triDe(String(n).replace(/^LA Clippers$/, "Los Angeles Clippers"));

/* Stats de un partido de ESPN → valor de cada mercado */
export function valores(names, S) {
  const v = k => { const i = names.findIndex(n => n === k || n.startsWith(k + "-")); return i < 0 ? 0 : parseInt(S[i]) || 0; };
  const p = v("points"), r = v("totalRebounds"), a = v("assists"), s = v("steals"), b = v("blocks");
  return { min: v("minutes"), pts: p, reb: r, ast: a, fg3m: v("threePointFieldGoalsMade"), pa: p + a, pr: p + r, pra: p + r + a, ra: r + a, stl: s, blk: b, sb: s + b };
}
/* Arma las filas de un jugador: un renglón por escalón de bet365 que tenga sentido mirar */
export function filas(jug, partidos, cuotas) {
  const J = partidos.filter(x => x.min > 0); if (J.length < 5) return [];
  const u5 = J.slice(-5), min = Math.round(u5.reduce((s, x) => s + x.min, 0) / u5.length), out = [];
  for (const [pk, l, q] of cuotas) {
    const V = J.map(x => x[pk]), v = V.slice(-20), u = LP.pctV(v, l, 20), t = Math.round(100 * V.filter(x => x > l).length / V.length);
    if (q < 1.35 || q > 8 || u < 40) continue; // menos de 1,35 no suma nada a una combinada
    out.push({ ...jug, pk, m: (LP.MK[pk] || [pk])[0].toLowerCase(), l, cb: 0, cm: 0, c3: q, mod: 0, u, t, tn: V.length, h2: 0, h2n: 0, dvp: 0, cr: "", ven: 0, b3: v.slice(-3).filter(x => x > l).length, rot: min < 20 ? 1 : 0, v, mn: min + " min", oa: 1 });
  }
  return out;
}

export async function respaldo() {
  if (!KEY) { console.log("Respaldo: falta ODDSAPI_KEY"); return; }
  const id = await gistId(), jor = LP.artParts(new Date(Date.now() - 6 * 36e5)).fecha, prev = await leer(id, "data.json").catch(() => null);
  if (!process.env.PRUEBA && prev && prev.fecha === jor && !prev.prov && !prev.oa && (prev.r || []).length >= 100) { console.log("Respaldo: LudoProps ya se leyó hoy, no hace falta."); return; }
  let n = 0; const get = async (ruta, q) => { n++; const r = await COMUN.pedir(`${OA}${ruta}?apiKey=${encodeURIComponent(KEY)}&${q}`); if (!r.ok) throw new Error("Odds-API HTTP " + r.status); return r.json(); };
  const ev = (await get("/events", "sport=basketball&bookmaker=Bet365&status=pending&limit=2000")).filter(e => e.league && e.league.slug === "usa-nba" && LP.artParts(new Date(Date.parse(e.date) - 6 * 36e5)).fecha === jor);
  if (!ev.length) { console.log("Respaldo: bet365 no tiene partidos por empezar en la jornada " + jor); return; }
  const porJugar = new Set(ev.flatMap(e => [triEq(e.home), triEq(e.away)]));
  // De la lectura anterior guardo lo de LudoProps y los partidos que ya empezaron (la API solo da los que faltan)
  const dela = prev && prev.fecha === jor ? prev : null, viejas = dela ? (dela.r || []).filter(p => !p.oa || !porJugar.has(p.eq)) : [], hh = d => new Date(d).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hour12: false });
  const g = dela ? dela.g : ev.map(e => [triEq(e.home), triEq(e.away), hh(e.date), "oa" + e.id]);
  const inj = {}; for (const t of ((await js(`${B}/injuries`)) || {}).injuries || []) for (const x of t.injuries || []) if (x.athlete) inj[x.athlete.displayName] = x.status || "";
  const r = [], sinJug = [];
  for (const e of ev) {
    const M = ((await get("/odds", `eventId=${e.id}&bookmakers=Bet365`)).bookmakers || {}).Bet365 || [], P = {};
    for (const m of M) if (m.name === "Player Props") for (const x of m.odds || []) { const q = String(x.label).match(/^(.*) \(([^()]*)\)$/), pk = q && PK[q[2]]; if (pk && x.hdp != null && +x.over > 1) (P[q[1]] = P[q[1]] || []).push([pk, +x.hdp, +x.over]); }
    const eqs = [triEq(e.home), triEq(e.away)], pl = {};
    for (const t of eqs) { const [ro, cal] = await Promise.all([js(`${B}/teams/${esp(t)}/roster`), calendario(t)]); pl[t] = { cal, ath: ((ro || {}).athletes || []).flatMap(a => a.items ? a.items : [a]) }; }
    await lotes(Object.entries(P), 6, async ([nom, cu]) => {
      let eq = null, a = null;
      for (const igual of [x => LP.sameName(x, nom), x => mismo(x, nom)]) for (const t of eqs) if (!a && (a = pl[t].ath.find(x => igual(x.displayName || x.fullName)))) eq = t;
      if (!a) { sinJug.push(nom); return; }
      const j = await js(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${a.id}/gamelog`), G = {};
      for (const st of (j || {}).seasonTypes || []) if (!/preseason/i.test(st.displayName)) for (const c of st.categories || []) for (const x of c.events || []) if (x.stats) G[x.eventId] = valores(j.names || [], x.stats);
      // Por orden de fecha. Incluye lo que jugó en otro equipo esta temporada
      const orden = Object.keys(G).sort((x, y) => String(((j.events || {})[x] || {}).gameDate) < String(((j.events || {})[y] || {}).gameDate) ? -1 : 1), cal = pl[eq].cal, ult = cal[cal.length - 1];
      const vieja = viejas.find(p => p.n === nom), les = inj[a.displayName] || "";
      if (/^out$/i.test(les)) return;
      const rv = eqs.find(t => t !== eq);
      r.push(...filas({ n: nom, eq, pos: (a.position || {}).abbreviation || "", rv: NBA[rv] || rv, id: (vieja || {}).id || "e" + a.id, b2b: ult && Date.parse(e.date) - Date.parse(ult.d) < 30 * 36e5 ? 1 : 0, les: /day/i.test(les) ? "en duda" : "", lt: "", dt: "" }, orden.map(k => G[k]), cu));
    });
  }
  if (r.length < 50) { console.log("Respaldo: solo " + r.length + " líneas, no guardo."); return; }
  // Conservo lo de anoche (tiene Betano, modelo y rival) y le pongo la cuota de bet365 de ahora
  const k = p => p.n + "|" + p.pk + "|" + p.l, V = Object.fromEntries(viejas.map(p => [k(p), { ...p }]));
  let R = [...Object.values(V), ...r.filter(p => { const w = V[k(p)]; if (w) w.c3 = p.c3; return !w; })];
  let mx = {}, sx = {}; try { const t = await minutos(R); for (const [x, v] of Object.entries(t)) if (LP.avisoMin({ mx: v })) mx[x] = v; sx = t.__sx || {}; } catch (e) { console.log("Minutos: " + e.message); }
  const data = { ...(dela || {}), fecha: jor, ts: Date.now(), g, r: R, f: {}, un: 20, prov: 2, oa: 1, mx, sx }; delete data.dif; delete data.difTs;
  let txt = JSON.stringify(data); for (const piso of [45, 50, 55, 60, 65, 70]) { if (txt.length < 850000) break; data.r = data.r.filter(p => !p.oa || p.u >= piso); txt = JSON.stringify(data); }
  const RR = LP.adjuntar(LP.expandir(data.r), data), pr = LP.enPrueba(RR);
  console.log(`🛟 Respaldo ${jor}: ${ev.length} partidos, ${r.length} líneas de bet365, ${data.r.length} guardadas (${Math.round(txt.length / 1024)} KB), ${new Set(r.map(p => p.n)).size} jugadores, 🧪 ${pr.length}, consultas ${n}. Sin identificar: ${sinJug.join(", ") || "nadie"}`);
  if (process.env.PRUEBA) return { data, RR, pr, prev };
  await escribir(id, { "data.json": data });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await respaldo().catch(e => { console.log("Respaldo no disponible: " + e.message); process.exitCode = 1; });
