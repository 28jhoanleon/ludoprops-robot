// AUDITORÍA 2: solo lectura (rama aparte)
import { gistId } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId(), H = { Authorization: "Bearer " + process.env.GIST_TOKEN };
const g = await (await fetch("https://api.github.com/gists/" + id, { headers: H })).json();
const get = async n => { const f = g.files[n]; if (!f) return null; const t = f.truncated ? await (await fetch(f.raw_url)).text() : f.content; try { return JSON.parse(t) } catch { return null } };
const LP = "https://ludoprops.com/futbol/", LH = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15", Accept: "application/json", Referer: LP };
for (const f of ["2026-12-22", "2026-12-23"]) { const r = await fetch(LP + "api/dia?fecha=" + f, { headers: LH }); const d = r.ok ? await r.json() : null; const L = (d && d.ligas || []).flatMap(l => l.partidos.map(p => [p.id, l.id, l.nombre, p.fecha, p.local.nombre + " vs " + p.visita.nombre, p.estado || p.status || ""])); console.log("LP", f, r.status, L.length); for (const x of L.filter(x => /inter\b|lazio|super|copa|cup/i.test(x.join(" ")))) console.log("  ", x.join(" | ")); }
const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
for (const s of ["ita.super_cup", "esp.super_cup", "ger.super_cup", "fra.super_cup", "por.super_cup", "eng.charity_shield", "eng.trophy", "conmebol.recopa", "uefa.super_cup", "uefa.nations", "fifa.friendly", "egy.1", "arg.copa", "tur.cup", "uefa.wchampions", "bra.copa_do_brazil"]) { const r = await fetch(E + s + "/scoreboard?dates=20261218-20270112"); const j = r.ok ? await r.json() : {}; console.log("ESPN", s, r.status, (j.events || []).length, (j.events || []).slice(0, 4).map(e => e.date + " " + e.name).join("; ")); }
const RES = ((await get("res.json")) || {}).p || {}; for (const m of [5795569, 5868172, 5837177]) { const x = RES[m]; console.log("RES", m, x ? x.e + " j=" + Object.keys(x.j || {}).length : "NO ESTÁ"); }
const R = await get("reg.json"), T = Object.values(R.r).filter(t => !R.del[t.id]);
// rendimiento por tipo, mercado, línea, casa
const cob = t => t.estado === "ganada" ? t.stake * t.cuota : +t.cobro || 0, ag = {};
const add = (k, t) => { const a = ag[k] = ag[k] || { n: 0, g: 0, co: 0, st: 0, cob: 0, max: 0 }; a.n++; a.st += +t.stake || 0; const c = cob(t); a.cob += c; a.max = Math.max(a.max, c); if (t.estado === "ganada") a.g++; if (t.estado === "cashout") a.co++; };
const cer = T.filter(t => ["ganada", "perdida", "cashout"].includes(t.estado));
for (const t of cer) { add("TOTAL", t); add("casa " + t.casa, t); add("tipo " + t.tipo, t); const ms = [...new Set((t.patas || []).map(p => p.s))]; add("merc " + (ms.length === 1 ? ms[0] : "mixto"), t); add("orig " + (t.orig || "-"), t); const d = new Date(t.ts - 3 * 36e5).toISOString().slice(0, 10); add("dia " + d, t); add("patas " + Math.min(7, t.patas.length), t); }
for (const [k, a] of Object.entries(ag).sort()) console.log("TK", k, `n=${a.n} g=${a.g} co=${a.co} ap=${Math.round(a.st)} cob=${Math.round(a.cob)} neto=${Math.round(a.cob - a.st)} roi=${Math.round(100 * (a.cob / a.st - 1))}% max=${Math.round(a.max)}`);
console.log("COBRO0", cer.filter(t => t.estado === "cashout" && !+t.cobro).length, "sin stake", T.filter(t => !+t.stake).length);
console.log("COSINCO", JSON.stringify(cer.filter(t => t.estado === "cashout").reduce((a, t) => { a[t.sinCO || "?"] = (a[t.sinCO || "?"] || 0) + 1; return a }, {})));
const pl = {}; for (const t of T) for (const p of t.patas || []) if (p.res != null) { const k = p.s + " " + (p.L + .5) + "+"; const a = pl[k] = pl[k] || { n: 0, h: 0, pr: 0, np: 0 }; a.n++; a.h += p.res; if (p.p40 != null) { a.pr += p.p40; a.np++ } } for (const [k, a] of Object.entries(pl).sort((a, b) => b[1].n - a[1].n).slice(0, 14)) console.log("PATA", k, a.n, Math.round(100 * a.h / a.n) + "%", "app decía", a.np ? Math.round(100 * a.pr / a.np) + "%" : "-");
// pendientes de más de 6 h
for (const t of T.filter(t => t.estado === "pendiente")) for (const p of t.patas) { const h = Date.parse(p.hora || ""); if (h && Date.now() - h > 6 * 36e5 && p.res == null && !p.nulo) { const x = RES[p.mid]; const jj = x && x.j && x.j[p.pid]; console.log("COLG", t.id, p.jug, p.s, p.L, "pid", p.pid || "-", x ? x.e : "sin res", jj ? JSON.stringify(jj).slice(0, 140) : "sin jugador"); } }
// posibles duplicados
const cl = t => t.casa + "|" + Math.round(t.stake) + "|" + (t.patas || []).map(p => FB.normT(p.jug).split(" ").pop() + p.L).sort().join(","); const du = {}; for (const t of T) (du[cl(t)] = du[cl(t)] || []).push(t.id + "@" + t.cuota + t.estado); for (const [k, v] of Object.entries(du)) if (v.length > 1) console.log("DUP", k, v.join(" "));
// API-Football: estado del plan y qué da en vivo
const K = process.env.APIFOOTBALL_KEY; if (K) { const a = async p => { const r = await fetch("https://v3.football.api-sports.io" + p, { headers: { "x-apisports-key": K } }); return r.json(); };
  const st = await a("/status"); console.log("AF", JSON.stringify(st.response && { s: st.response.subscription && { plan: st.response.subscription.plan, end: st.response.subscription.end }, r: st.response.requests }));
  const lv = (await a("/fixtures?live=all")).response || []; console.log("AFLIVE", lv.length, lv.slice(0, 40).map(f => f.fixture.id + ":" + f.league.name + ":" + f.teams.home.name + "-" + f.teams.away.name + " " + f.fixture.status.elapsed).join(" ; "));
  let k = 0; for (const f of lv) { if (k >= 5) break; const j = (await a("/fixtures/players?fixture=" + f.fixture.id)).response || []; k++; const ps = j.flatMap(e => e.players); console.log("AFP", f.fixture.id, f.league.name, ps.length, ps.length ? j[0].team.update : "", ps.filter(p => p.statistics[0].tackles.total || p.statistics[0].fouls.committed || p.statistics[0].shots.total).slice(0, 5).map(p => p.player.name + JSON.stringify({ s: p.statistics[0].shots, t: p.statistics[0].tackles.total, f: p.statistics[0].fouls })).join(" ")); } }
else console.log("AF sin clave en este workflow");
