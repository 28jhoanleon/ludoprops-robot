// AUDITORÍA: solo lectura (rama aparte)
import { gistId } from "./lib.mjs";
import "../docs/futbol/logic.js";
const FB = globalThis.FB, id = await gistId(), H = { Authorization: "Bearer " + process.env.GIST_TOKEN };
const rl = await (await fetch("https://api.github.com/rate_limit", { headers: H })).json(); console.log("RATE", JSON.stringify(rl.resources.core));
const gr = await fetch("https://api.github.com/gists/" + id, { headers: H }), g = await gr.json(); console.log("PUBLIC", g.public, "vence", gr.headers.get("github-authentication-token-expiration"), "scopes", gr.headers.get("x-oauth-scopes"));
const get = async n => { const f = g.files[n]; if (!f) return null; const t = f.truncated ? await (await fetch(f.raw_url)).text() : f.content; try { return JSON.parse(t) } catch { return "ROTO" } };
let tot = 0; for (const f of Object.values(g.files).sort((a, b) => b.size - a.size)) { tot += f.size; console.log("F", f.filename, Math.round(f.size / 1024) + "KB"); } console.log("TOTAL", Object.keys(g.files).length, Math.round(tot / 1024) + "KB");
const CAL = await get("calendario.json"); console.log("CAL", new Date(CAL.ts).toISOString(), CAL.p.length);
const ligas = {}; for (const p of CAL.p) ligas[p.s] = (ligas[p.s] || 0) + 1; console.log("LIGAS", JSON.stringify(ligas));
for (const p of CAL.p.filter(p => p.e.some(e => /inter\b|internazionale|lazio/i.test(e[1])))) console.log("CALP", p.id, p.s, p.h, p.e.map(e => e[1]).join(" vs "), p.st);
const D = await get("futbol.json"); console.log("FUT", D.fecha, new Date(D.ts).toISOString(), D.partidos.length); for (const p of D.partidos) console.log("P", p.id, p.hora, p.liga, p.eq.map(e => e.n).join(" vs "), "j=" + (p.j || []).length, "tit=" + (p.j || []).filter(j => j.tit).length, "b365=" + (p.j || []).filter(j => j.b || j.b365).length, Object.keys(p).join(","));
const R = await get("reg.json"); const T = Object.values(R.r); console.log("REG", T.length, "del", Object.keys(R.del).length);
const c = {}; for (const t of T) c[t.estado] = (c[t.estado] || 0) + 1; console.log("EST", JSON.stringify(c));
for (const t of T.filter(t => t.estado === "pendiente")) console.log("PEND", JSON.stringify({ id: t.id, casa: t.casa, tipo: t.tipo, st: t.stake, c: t.cuota, pa: t.partido, x: t.patas.map(p => [p.jug, p.eq, p.s, p.L, p.fj, p.hora, p.mid || "", p.cal || "", p.res, p.nulo ? "N" : "", p.suelta ? "S" : ""].join("|")) }));
for (const n of Object.keys(g.files).filter(n => /^futuro-/.test(n))) { const x = await get(n); console.log("FU", n, x && x.partidos ? x.partidos.length : x, x && x.partidos ? x.partidos.filter(p => p.eq.some(e => /^inter|lazio/i.test(e.n))).map(p => p.hora + " " + p.eq.map(e => e.n).join(" vs ")).join(";") : ""); }
const V = await get("velocidad.json"); console.log("VEL", JSON.stringify(V));
const F = await get("formaciones-estado.json"); console.log("FORM", JSON.stringify(F).slice(0, 2500));
const A = await get("auditoria.json"); for (const [d, x] of Object.entries(A.dias || {})) console.log("AUD", d, JSON.stringify(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, z]) => typeof z !== "object")) : typeof v === "object" ? "arr" + v.length : v]))));
for (const n of ["res.json", "xi.json", "ofertas.json", "avance.json", "estado-tick.json", "bk.json"]) { const x = await get(n); console.log("X", n, x ? JSON.stringify(x).slice(0, 250) : x); }
const cs = await (await fetch(`https://api.github.com/gists/${id}/commits?per_page=100`, { headers: H })).json(); console.log("COMMITS", cs.length, cs[0].committed_at, cs.at(-1).committed_at);
