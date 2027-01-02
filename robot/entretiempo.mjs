// 🔄 "El cambio": en el entretiempo, cuando un equipo pierde por 2 o más, avisa (solo al celular de Jhoan) qué titular que remata poco podría
// salir y qué rematador tiene en el banco, para apostar con Suplente+ antes de que arranque el segundo tiempo.
// Medido el 1/1/2027 con 1.011 partidos: perdiendo por 2+, al medio o delantero que remata poco lo cambian en el entretiempo 12 de cada 100 veces;
// perdiendo por 1, 5 de cada 100 (por eso no avisa con 1-0).
// Queda mirando hasta 9 minutos y medio: tick.yml lo arranca cada 10. Guarda cada aviso y lo que pasó después en entretiempo.json.
// PRUEBA=1 EVENTO=eng.1/123 (o eng.1/Leeds): arma el aviso de un partido ya jugado y lo muestra, sin mandar ni guardar nada.
import { pathToFileURL } from "node:url"; import { resumir } from "../cloudflare/vivo.js";
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/", MIN = 60e3;
export const LIGAS = new Set(["eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "uefa.champions", "uefa.europa", "eng.league_cup"]); // las medidas
export const POCO = 1.2, BANCO = 1.5, VECES = 2; // remates por 90 minutos: el que sale, el que entra, y cuánto más tiene que rematar

const d36 = c => c === "." || c == null ? null : parseInt(c, 36);
// Remates por partido completo (propios, sin los del reemplazo), con los últimos 20 que jugó. null = poca historia
export function ritmo(j) {
  const s = j && j.s && j.s.remates; if (!s || !j.min) return null; const v = (j.v && j.v.remates) || s; let m = 0, t = 0, n = 0;
  for (let i = 0; i < s.length && n < 20; i++) { const a = j.min.slice(i * 2, i * 2 + 2), r = d36(v[i]); if (!a || a === ".." || r == null) continue; const q = parseInt(a, 36); if (!q) continue; m += q; t += r; n++; }
  return m < 270 ? null : (t + 1) / (m / 90 + 1); }

const entre = st => !!(st && st.type) && (/HALFTIME/i.test(st.type.name || "") || /^(HT|Halftime)$/i.test(st.type.shortDetail || ""));
// Los dos equipos del resumen de ESPN. sim = reconstruye cómo estaba en el entretiempo un partido ya terminado
export function leerPartido(s, sim) {
  const c = (s.header && s.header.competitions && s.header.competitions[0]) || {}, st = c.status || {};
  const eq = (c.competitors || []).map(x => { const R = (s.rosters || []).find(r => r.team && String(r.team.id) === String(x.team && x.team.id)) || {};
    const L = (R.roster || []).map(p => ({ id: p.athlete && String(p.athlete.id), n: p.athlete && (p.athlete.displayName || p.athlete.fullName), pos: (p.position && p.position.abbreviation) || "", tit: !!p.starter, entra: !!p.subbedIn, sale: !!p.subbedOut, v: Object.fromEntries((p.stats || []).map(k => [k.name, +k.value || 0])), rem: +(((p.stats || []).find(k => k.name === "totalShots") || {}).value || 0) })).filter(p => p.n);
    return { id: String(x.team && x.team.id), n: x.team && (x.team.shortDisplayName || x.team.displayName), nl: x.team && x.team.displayName, g: sim ? +(((x.linescores || [])[0] || {}).displayValue || 0) : +x.score || 0,
      cancha: L.filter(p => sim ? p.tit : (p.tit && !p.sale) || (p.entra && !p.sale)), banco: L.filter(p => sim ? !p.tit : !p.tit && !p.entra), todos: L }; });
  const cambios = (s.keyEvents || []).filter(k => /substitution/i.test((k.type && (k.type.type || k.type.text)) || "")).map(k => { const a = (k.participants || []).map(z => z.athlete && String(z.athlete.id)); return a.length > 1 ? { entra: a[0], sale: a[1], min: parseInt((k.clock && k.clock.displayValue) || "") || 0 } : null; }).filter(Boolean);
  return { et: sim || entre(st), est: st.type && st.type.state, eq, cambios }; }

// A quién nombrar. ritmoDe(jugador, equipo) → remates por partido o null
export function candidatos(x, ritmoDe) {
  const out = []; if (!x.et || x.eq.length !== 2) return out;
  for (const k of [0, 1]) { const e = x.eq[k], r = x.eq[1 - k]; if (r.g - e.g < 2) continue;
    const con = L => L.map(p => ({ n: p.n, id: p.id, r: ritmoDe(p, e), pos: p.pos })).filter(p => p.r != null);
    const sal = con(e.cancha).filter(p => !/^(G|SW|CD|[LR]W?B)/.test(p.pos) && p.r < POCO).sort((a, b) => a.r - b.r).slice(0, 3); if (!sal.length) continue;
    const ent = con(e.banco).filter(p => p.r >= BANCO && p.r >= VECES * sal[0].r).sort((a, b) => b.r - a.r).slice(0, 3); if (!ent.length) continue;
    out.push({ id: e.id, eq: e.n, riv: r.n, g: [e.g, r.g], sal, ent }); }
  return out; }
const u = n => String(Math.round(n * 10) / 10).replace(".", ",");
// Cuotas en vivo de bet365 (MoviOdds): { jugador: { línea: cuota } } del partido. Sin clave o sin el partido: null. Nunca van al registro, que es público
export async function cuotasVivo(KEY, L, h, a, equipo, pide = fetch) { if (!KEY) return null; try { const r = await pide("https://moviodds.com/odds?in_play=1&stats=1&groups=50554,50555", { headers: { "X-API-Key": KEY }, signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; const j = await r.json(), F = resumir(Array.isArray(j) ? j : j.matches || j.fixtures || j.data || Object.values(j).find(Array.isArray) || []), d = F.find(f => equipo(f.h, h) > 0 && equipo(f.a, a) > 0); if (!d) return null;
  return { q: Object.fromEntries(Object.entries(d.q).filter(([k]) => k.startsWith("r|")).map(([k, v]) => [k.slice(2), v])) }; } catch (e) { console.log("cuotas en vivo:", e.name); return null; } }
// La línea que conviene mirar de cada uno: la más baja que pague 5 o más (para que un cambio la mueva)
export const lineaAlta = q => { const l = Object.entries(q || {}).map(([n, o]) => [+n, o]).filter(x => x[1] >= 5).sort((a, b) => a[0] - b[0])[0]; return l || null; };
const cu = o => String(Math.round(o * 100) / 100).replace(".", ",");
export const texto = c => [`🔄 Entretiempo: ${c.eq} pierde ${c.g[1]}-${c.g[0]}`, `Pueden salir (rematan poco): ${c.sal.map(p => `${p.n} ${u(p.r)}`).join(" · ")}\nRematadores en el banco: ${c.ent.map(p => `${p.n} ${u(p.r)}`).join(" · ")}${c.li && c.li.length ? `\nEn bet365 ahora: ${c.li.map(x => `${x.n} ${x.N}+ a ${cu(x.o)}`).join(" · ")}` : ""}\nEs el número de remates por partido. La mayoría de las veces no lo cambian: poca plata.`];
// Qué pasó después con los nombrados: quién entró por cada uno y cuánto remató
export const despues = (c, x) => { const e = x.eq.find(q => q.id === c.id); if (!e) return []; return x.cambios.filter(k => c.sal.some(p => p.id === k.sale)).map(k => { const p = e.todos.find(q => q.id === k.entra) || {}; return { min: k.min, sale: c.sal.find(q => q.id === k.sale).n, entra: p.n || "?", rem: p.rem || 0, nom: c.ent.some(q => q.id === k.entra) ? 1 : 0 }; }); };

async function main() {
  const { gistId, leer, escribir, avisar, COMUN } = await import("./lib.mjs");
  const json = async url => { for (let k = 0; k < 3; k++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(12000) }); if (r.ok) return await r.json(); } catch (e) { console.log("ESPN:", e.message) } await new Promise(ok => setTimeout(ok, 1500)); } return null; };
  const resumen = p => json(`${BASE}${p.s}/summary?event=${p.id}`);
  const id = await gistId(), SIM = process.env.PRUEBA === "1", partes = {}; let IDX = null;
  const parte = pid => "0123456789abcdef"[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
  // Trae la historia de los jugadores de esos equipos y devuelve la función de ritmo
  const ritmos = async x => { IDX = IDX || Object.entries((await leer(id, "jug-idx.json")) || {}).map(([pid, v]) => ({ pid, n: v[0], eq: v[1] })); const M = new Map();
    for (const e of x.eq) { const L = IDX.filter(j => COMUN.equipo(j.eq, e.nl) > 0 || COMUN.equipo(j.eq, e.n) > 0); for (const p of [...e.cancha, ...e.banco]) { const j = COMUN.elegir(p.n, L); if (!j) continue; const k = parte(j.pid); partes[k] = partes[k] || (await leer(id, `jug-${k}.json`)) || {}; M.set(p.id, ritmo(partes[k][j.pid])); } }
    return p => M.get(p.id) ?? null; };
  if (SIM) { let [s, ev] = process.env.EVENTO.split("/"); if (!/^\d+$/.test(ev)) { const q = (((await leer(id, "calendario.json")) || {}).p || []).filter(p => p.s === s && Date.parse(p.h) < Date.now() && p.e.some(t => t[1].includes(ev))).pop(); if (!q) return console.log("No lo encuentro en el calendario."); ev = q.id; }
    const x = leerPartido(await resumen({ s, id: ev }), true), f = await ritmos(x);
    for (const e of x.eq) console.log(`${e.n} ${e.g} | cancha: ${e.cancha.map(p => `${p.n}(${p.pos}) ${f(p) == null ? "—" : u(f(p))}`).join(", ")} | banco: ${e.banco.map(p => `${p.n} ${f(p) == null ? "—" : u(f(p))}`).join(", ")}`);
    // Planilla final: remates/al arco/faltas hechas/recibidas, y los cambios (datos públicos del partido)
    for (const e of x.eq) console.log(`FINAL ${e.n}: ` + e.todos.filter(p => p.tit || p.entra).map(p => `${p.n} ${["totalShots", "shotsOnTarget", "foulsCommitted", "foulsSuffered", "totalGoals", "goalAssists"].map(k => p.v[k] ?? "?").join("/")}`).join(" | "));
    console.log("CAMBIOS " + x.cambios.map(c => `${c.min}' ${c.sale}→${c.entra}`).join(" "));
    const C = candidatos(x, f); if (!C.length) console.log("No avisaría."); for (const c of C) console.log("\n" + texto(c).join("\n") + "\nDespués: " + JSON.stringify(despues(c, x))); return; }

  const E = (await leer(id, "entretiempo.json")) || { v: 1, p: {} }, CAL = (await leer(id, "calendario.json")) || {}; let cambio = false;
  // Anota cómo terminó lo que se avisó
  for (const [k, c] of Object.entries(E.p)) if (!c.fin && Date.now() - c.h > 125 * MIN && Date.now() - c.h < 3 * 864e5) { const s = await resumen({ s: c.s, id: k.split("|")[0] }); if (!s) continue; const x = leerPartido(s); if (x.est !== "post") continue; c.fin = despues(c, x); cambio = true; }
  // Cómo se mueve la cuota de los nombrados después del aviso (hasta 25 minutos): así se ve cuánto salta cuando pega el cambio
  const MK = (process.env.MOVIODDS_KEY || "").trim(), seguir = async () => { let k = 0; for (const c of Object.values(E.p)) { if (c.fin || !(c.li || []).length || !c.pq || Date.now() - c.ts > 25 * MIN || Date.now() - ((c.sg || []).at(-1) || [0])[0] < MIN) continue; const Q = await cuotasVivo(MK, null, c.pq[0], c.pq[1], COMUN.equipo); if (!Q) continue; const l = Object.entries(Q.q).map(([n, q]) => ({ n, q }));
    (c.sg = c.sg || []).push([Date.now(), c.li.map(x => { const z = COMUN.elegir(x.n, l); return (z && z.q[x.N]) || null; })]); k++; } return k; };
  const tope = Date.now() + 9.5 * MIN, hechos = new Set(), cerca = () => (CAL.p || []).filter(p => { const t = Date.now() - Date.parse(p.h); return LIGAS.has(p.s) && !hechos.has(p.id) && t > 44 * MIN && t < 80 * MIN; });
  const viene = () => (CAL.p || []).some(p => { const t = Date.parse(p.h) + 44 * MIN; return LIGAS.has(p.s) && !hechos.has(p.id) && t > Date.now() && t < tope; }); let n = 0;
  const sigue = () => Object.values(E.p).some(c => !c.fin && (c.li || []).length && Date.now() - c.ts < 25 * MIN);
  while (Date.now() < tope) { const L = cerca(); if (!L.length && !viene() && !sigue()) break; if (await seguir()) cambio = true;
    for (const p of L) { const s = await resumen(p); if (!s) continue; const x = leerPartido(s), seg = s.header.competitions[0].status; if (x.est === "post" || (seg && seg.period >= 2 && !x.et)) { hechos.add(p.id); continue; } if (!x.et) continue;
      hechos.add(p.id); if (!x.eq.some((e, k) => x.eq[1 - k] && x.eq[1 - k].g - e.g >= 2)) continue;
      for (const c of candidatos(x, await ritmos(x))) { const k = p.id + "|" + c.id; if (E.p[k]) continue; const Q = await cuotasVivo(MK, L, x.eq[0].n, x.eq[1].n, COMUN.equipo); if (Q) c.li = c.sal.map(p => { const z = COMUN.elegir(p.n, Object.entries(Q.q).map(([n, q]) => ({ n, q }))), l = z && lineaAlta(z.q); return l ? { n: p.n, N: l[0], o: l[1] } : null; }).filter(Boolean);
        const [t, b] = texto(c); if (!(await avisar(t, b, "cambio-" + p.id, "./futbol/", "futbol"))) { hechos.delete(p.id); continue; } E.p[k] = { ts: Date.now(), h: Date.parse(p.h), s: p.s, pq: [x.eq[0].n, x.eq[1].n], ...c }; n++; cambio = true; await escribir(id, { "entretiempo.json": E }); cambio = false; } }
    await new Promise(ok => setTimeout(ok, 25e3)); }
  if (cambio) await escribir(id, { "entretiempo.json": E });
  console.log(`Entretiempo: ${hechos.size} partidos mirados, ${n} avisos.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
