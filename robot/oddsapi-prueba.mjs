import { MERC } from "./oa-main.mjs";
const K = encodeURIComponent((process.env.ODDSAPI_KEY || "").trim()), B = "https://api.odds-api.io/v3";
const g = async r => { const x = await fetch(`${B}${r}${r.includes("?") ? "&" : "?"}apiKey=${K}`); if (!x.ok) console.log("ZZ", r.split("?")[0], x.status, (await x.clone().text()).slice(0, 200)); return x.json() };
const S = await g("/bookmakers/selected"); console.log("ZZ elegidas", JSON.stringify(S)); if (!(S.bookmakers || []).includes("Bet365 AR")) process.exit(0);
const now = Date.now(), iso = m => new Date(m).toISOString().slice(0, 19) + "Z", rango = `&from=${iso(now)}&to=${iso(now + 14 * 864e5)}&limit=5000`;
const A = await g(`/events?sport=football&bookmaker=Bet365%20AR&status=pending${rango}`), I = await g(`/events?sport=football&bookmaker=Bet365&status=pending${rango}`);
console.log("ZZ eventos AR", A.length, "INT", I.length, "solo AR", A.filter(a => !I.some(i => i.id === a.id)).length, "solo INT", I.filter(a => !A.some(i => i.id === a.id)).length);
const todos = [...new Map([...A, ...I].map(e => [e.id, e])).values()].filter(e => /England - (Premier League$|Champ)|Spain - LaLiga|Italy - Serie [AB]$|Germany - (2\. )?Bundesliga|France - Ligue|Scotland - Prem|Portugal - Liga|Belgium - First|Netherlands - Ere|Australia - A-League$|Saudi Arabia - Saudi P|Argentin|Champions League|Europa/.test(e.league.name));
const T = {}, C = {}, noms = {}; let edA = [], edI = [];
for (let i = 0; i < todos.length; i += 10) for (const o of await g(`/odds/multi?eventIds=${todos.slice(i, i + 10).map(e => e.id).join(",")}&bookmakers=${encodeURIComponent("Bet365,Bet365 AR")}`)) {
  const n = todos.find(e => e.id === o.id).league.name, X = (o.bookmakers || {})["Bet365 AR"] || [], Y = (o.bookmakers || {}).Bet365 || [], t = T[n] = T[n] || { p: 0, ar: 0, int: 0, mAR: {}, mINT: {} }; t.p++;
  X.forEach(m => noms[m.name] = 1); if (X.some(m => MERC[m.name])) t.ar++; if (Y.some(m => MERC[m.name])) t.int++;
  for (const [M, k] of [[X, "mAR"], [Y, "mINT"]]) for (const m of M) if (MERC[m.name]) t[k][MERC[m.name]] = (t[k][MERC[m.name]] || 0) + 1;
  const mapa = M => { const r = new Map(); for (const m of M) if (MERC[m.name]) for (const x of m.odds || []) if (+x.over > 1) r.set(MERC[m.name] + "|" + x.label + "|" + x.hdp, +x.over); return r };
  const a = mapa(X), b = mapa(Y); for (const m of X) if (MERC[m.name]) edA.push((now - Date.parse(m.updatedAt)) / 6e4); for (const m of Y) if (MERC[m.name]) edI.push((now - Date.parse(m.updatedAt)) / 6e4);
  for (const [k, v] of a) { const s = k.split("|")[0], c = C[s] = C[s] || { ambas: 0, ig: 0, sube: 0, baja: 0, soloAR: 0, soloINT: 0, r: [] }; if (!b.has(k)) { c.soloAR++; continue } c.ambas++; const z = v / b.get(k); c.r.push(z); if (Math.abs(z - 1) < .005) c.ig++; else if (z > 1) c.sube++; else c.baja++ }
  for (const k of b.keys()) if (!a.has(k)) { const s = k.split("|")[0]; (C[s] = C[s] || { ambas: 0, ig: 0, sube: 0, baja: 0, soloAR: 0, soloINT: 0, r: [] }).soloINT++ } }
for (const [k, v] of Object.entries(T)) console.log("ZZ", k, JSON.stringify(v));
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const [s, c] of Object.entries(C)) console.log("ZZ cmp", s, JSON.stringify({ ...c, r: c.r.length ? [Math.min(...c.r), med(c.r), Math.max(...c.r)].map(x => +x.toFixed(3)) : 0 }));
console.log("ZZ edad min mediana AR", med(edA), "INT", med(edI)); console.log("ZZ nombres AR", Object.keys(noms).join(" | ").slice(0, 1500));

try { const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/", sb = await (await fetch(E + "scoreboard?dates=20261227")).json();
  for (const e of sb.events || []) { if (!/Coventry/.test(e.name)) continue; const s = await (await fetch(E + "summary?event=" + e.id)).json(), C = {}, c = s.header.competitions[0];
    console.log("ZL", e.id, c.status.type.detail, c.status.displayClock, c.competitors.map(x => x.team.displayName + " " + x.score).join(" - "));
    for (const r of s.rosters || []) for (const p of r.roster || []) { const v = Object.fromEntries((p.stats || []).map(x => [x.name, x.value])); if (p.starter || p.subbedIn) console.log("ZL", r.team.displayName, p.athlete.displayName, "tit", p.starter, "sale", !!p.subbedOut, "rem", v.totalShots, "arco", v.shotsOnTarget) }
    for (const k of s.commentary || []) if (/Attempt|Goal!|Substitution/.test(k.text)) console.log("ZL", (k.time || {}).displayValue, k.text.slice(0, 130)); } } catch (e) { console.log("ZL err", e.message) }
