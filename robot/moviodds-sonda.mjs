// Prueba de MoviOdds (2 al 9/1/2027) contra Odds-API: qué mercados trae, de qué ligas, si coincide la cuota y quién abre antes.
// Solo lectura. En el registro (que es público) van cantidades y horas, nunca cuotas. Sin MOVIODDS_KEY solo mira lo que no pide clave.
import { gistId, leer, escribir } from "./lib.mjs"; import { MERC, etiqueta, mismoJugador, eventoDe } from "./oddsapi.mjs";
const KEY = (process.env.MOVIODDS_KEY || "").trim(), OA = (process.env.ODDSAPI_KEY || "").trim(), AUTO = process.env.AUTO === "1", FIN = Date.parse("2027-01-09T23:59:00-03:00");
if (AUTO && (!KEY || Date.now() > FIN)) { console.log(KEY ? "La prueba de MoviOdds terminó." : "Todavía no está MOVIODDS_KEY."); process.exit(0); }
const B = "https://moviodds.com", tapa = s => KEY ? String(s).replaceAll(KEY, "•") : String(s), hh = m => m ? new Date(new Date(m) - 3 * 3600e3).toISOString().slice(5, 16).replace("T", " ") : "-";
const mo = async r => { const t = Date.now(); try { const x = await fetch(B + r, { headers: { ...(KEY ? { "X-API-Key": KEY } : {}), "Accept-Encoding": "gzip" }, signal: AbortSignal.timeout(90000) }), b = await x.text(); let j = null; try { j = JSON.parse(b) } catch (e) { console.log("  respuesta que no es JSON:", e.name) } return { ok: x.ok, st: x.status, ms: Date.now() - t, kb: Math.round(b.length / 1024), j, b: j && x.ok ? "" : tapa(b.slice(0, 160)) }; } catch (e) { return { ok: false, st: 0, ms: Date.now() - t, kb: 0, j: null, b: tapa(e.message) }; } };
const lista = j => Array.isArray(j) ? j : j && (j.matches || j.fixtures || j.events || j.data || j.odds || Object.values(j).find(Array.isArray)) || [], comb = (a, b) => a + "|" + b;
// Nombre de mercado de bet365 → stat de la app
const STAT = g => { const n = String(g || "").toLowerCase(); if (/1st half|first half|2nd half|team|match|header|outside/.test(n)) return null; return /shots? on target/.test(n) ? "al_arco" : /shots?/.test(n) ? "remates" : /save/.test(n) ? "atajadas" : /fouled|to be fouled|fouls won/.test(n) ? "recibidas" : /foul/.test(n) ? "faltas" : /tackle/.test(n) ? "entradas" : null; };
const ver = process.env.VER === "1", forma = o => o && typeof o === "object" ? Object.keys(o).join(",") : typeof o;
const LIGAS = (process.env.LIGAS || "England Premier League,Spain La Liga,Italy Serie A,Germany Bundesliga I,France Ligue 1,England Championship").split(",").map(s => s.trim());
for (const sp of ["soccer", "basketball"]) { const c = await mo(`/catalog?sport=${sp}`), L = lista(c.j), lg = {}; for (const m of L) lg[m.league] = (lg[m.league] || 0) + 1;
  console.log(`CATALOGO ${sp}: estado ${c.st}, ${L.length} partidos, ${c.ms} ms, ${c.kb} KB ${c.b}`); if (L[0]) console.log("  campos:", forma(L[0])); console.log("  ligas:", Object.entries(lg).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${k} ${v}`).join(" · ")); }
if (!KEY) { console.log("Sin clave: hasta acá."); process.exit(0); }
const r = await mo(`/odds?leagues=${encodeURIComponent(LIGAS.join(","))}`), F = lista(r.j); console.log(`CUOTAS fútbol: estado ${r.st}, ${F.length} partidos, ${r.ms} ms, ${r.kb} KB ${r.b}`);
if (F[0]) { console.log("  campos partido:", forma(F[0])); console.log("  campos cuota:", forma((F[0].quotes || [])[0])); }
// Odds-API de los mismos días
const iso = m => new Date(m).toISOString().slice(0, 19) + "Z", oa = async q => { const x = await fetch("https://api.odds-api.io/v3" + q + `&apiKey=${encodeURIComponent(OA)}`, { signal: AbortSignal.timeout(30000) }); return x.ok ? x.json() : null; };
const EV = OA ? await oa(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(Date.now() - 3600e3)}&to=${iso(Date.now() + 9 * 864e5)}&limit=5000`).catch(() => null) : null, id = await gistId(), S = (await leer(id, "moviodds-prueba.json").catch(() => null)) || { p: {} }, T = {};
// Con el plan gratis no vienen remates: la cuenta de quién abre antes arranca en la primera lectura con el plan pago
if (!S.lleno && F.some(f => (f.quotes || []).some(q => STAT(q.group_name)))) { S.lleno = Date.now(); S.p = {}; console.log("PLAN con mercados de jugadores: empieza la medición"); }
const par = F.map(f => ({ f, e: eventoDe(Array.isArray(EV) ? EV : [], f.home, f.away, Date.parse(f.kickoff_utc)) })), ids = par.filter(x => x.e).map(x => x.e.e.id), O = {};
for (let i = 0; i < ids.length; i += 10) for (const o of (await oa(`/odds/multi?eventIds=${ids.slice(i, i + 10).join(",")}&bookmakers=Bet365`).catch(() => null)) || []) O[o.id] = (o.bookmakers || {}).Bet365 || [];
const grupos = {}, abre = [];
for (const { f, e } of par) { const M = {}, A = {};
  for (const q of f.quotes || []) { const g = q.group_name || q.market_name || q.group_id; (grupos[g] || (grupos[g] = new Set())).add(f.id); const s = STAT(g), n = parseInt(q.side), c = +q.odds_dec; if (!s || !q.line || !(c > 1)) continue; const N = /\+/.test(String(q.side)) ? n : Number.isFinite(+q.handicap) ? Math.ceil(+q.handicap) : n; if (N > 0) (M[s] || (M[s] = [])).push([q.line, N, c, q.ts]); }
  for (const m of (e && O[e.e.id]) || []) { const s = MERC[m.name]; if (s) for (const x of m.odds || []) if (+x.over > 1) (A[s] || (A[s] = [])).push([etiqueta(x.label).n, Math.ceil(+x.hdp), +x.over]); }
  const k = f.id, P = S.p[k] || (S.p[k] = { t: `${f.home} v ${f.away}`, h: f.kickoff_utc, lg: f.league, mo: {}, oa: {}, v0: Date.now() });
  for (const s of ["remates", "al_arco", "atajadas", "faltas", "recibidas", "entradas"]) { const a = M[s] || [], b = A[s] || [], t = T[s] || (T[s] = { mo: 0, oa: 0, com: 0, ig: 0, cerca: 0 }); if (a.length) { t.mo++; if (!P.mo[s]) { P.mo[s] = Date.now(); abre.push(`${P.t} ${s} MoviOdds ${hh(Date.now())}`); } } if (b.length) { t.oa++; if (!P.oa[s]) { P.oa[s] = Date.now(); abre.push(`${P.t} ${s} Odds-API ${hh(Date.now())}`); } }
    for (const [n, N, c] of a) { const z = b.find(y => y[1] === N && mismoJugador(y[0], n) >= 2); if (z) { t.com++; if (Math.abs(z[2] - c) < .011) t.ig++; else if (Math.abs(z[2] / c - 1) <= .08) t.cerca++; } } } }
console.log(`PARTIDOS ${F.length}, encontrados también en Odds-API ${ids.length}`);
for (const [s, t] of Object.entries(T)) console.log(`MERCADO ${s}: partidos con cuotas MoviOdds ${t.mo} · Odds-API ${t.oa} · cuotas en común ${t.com}, iguales ${t.com ? Math.round(t.ig / t.com * 100) : 0}%, parecidas ${t.com ? Math.round(t.cerca / t.com * 100) : 0}%`);
for (const a of abre.slice(0, 60)) console.log("ABRIO", a);
if (ver) console.log("GRUPOS fútbol:", Object.entries(grupos).sort((a, b) => b[1].size - a[1].size).map(([g, x]) => `${g} (${x.size})`).join(" · ").slice(0, 6000));
// Quién abrió antes: solo mercados que ninguno tenía la primera vez que vi el partido
{ const g = { mo: 0, oa: 0, ig: 0 }, d = []; for (const P of Object.values(S.p)) for (const s of Object.keys(P.mo)) if (P.oa[s] && P.mo[s] > P.v0 + 60e3 && P.oa[s] > P.v0 + 60e3) { const m = (P.oa[s] - P.mo[s]) / 60000; d.push(m); g[m > 1 ? "mo" : m < -1 ? "oa" : "ig"]++; } d.sort((a, b) => a - b); console.log(`VELOCIDAD medidos ${d.length}: antes MoviOdds ${g.mo}, antes Odds-API ${g.oa}, iguales ${g.ig}${d.length ? `, mediana ${Math.round(d[d.length >> 1])} min a favor de MoviOdds` : ""}`); }
const n = await mo("/odds?sport=basketball&league=NBA"), N = lista(n.j), gn = {}; for (const f of N) for (const q of f.quotes || []) { const k = comb(q.group_name || q.group_id, q.period || ""); (gn[k] || (gn[k] = new Set())).add(f.id); }
console.log(`NBA: estado ${n.st}, ${N.length} partidos, ${n.ms} ms ${n.b}`); if (ver) console.log("GRUPOS NBA:", Object.entries(gn).sort((a, b) => b[1].size - a[1].size).map(([g, x]) => `${g} (${x.size})`).join(" · ").slice(0, 6000));
S.ts = Date.now(); S.c = (S.c || 0) + 1; await escribir(id, { "moviodds-prueba.json": S }); console.log("fin, lectura", S.c);
