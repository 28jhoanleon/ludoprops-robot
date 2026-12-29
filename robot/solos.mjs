// ❄️ Registro de los "under de uno solo": anota cada uno la primera vez que aparece, después lo corrige con el final y guarda si la línea estaba abierta.
// solos.json = { d: { fecha: { "id|c": entrada } }, ab: { "fecha|id|c": 1 abierta / 0 cerrada } }. Son jugadores y estadísticas públicas: nada de tickets.
// Si la casa seguía ofreciendo la línea en vivo no hay dato público: lo automático es qué líneas tenía Betano en el descanso (b). Lo seguro es lo que contesta Jhoan (ab).
import { LP, leer, escribir } from "./lib.mjs";
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/", trae = async u => { for (let k = 0; k < 3; k++) try { const r = await fetch(B + u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { console.log("inicio:", e && e.message) } return {}; };
export const clave = x => x.id + "|" + (x.corto ? "c" : "r");
export const vacio = D => { const X = D && D.d ? D : { d: {} }; X.ab = X.ab || {}; return X; };
/* Anota los nuevos. Devuelve cuántos sumó */
export function anota(D, fecha, X, t, lin) { const dia = D.d[fecha] = D.d[fecha] || {}; let n = 0; for (const x of X) { const k = clave(x); if (dia[k]) continue; dia[k] = LP.soloEntrada(x, t, lin); n++; } return n; }
/* Corrige con las jugadas del partido terminado */
export function corrige(dia, pl, eqs, V) { let n = 0; for (const e of Object.values(dia || {})) { if (e.g != null || !eqs.includes(e.eq)) continue;
  if (e.v) { const j = V && V.J.find(x => x.eq === e.eq && LP.sameName(x.n, e.n)); if (!j) continue; e.g = j.E.some(q => q.t > e.t + .01 && !q.out) ? 0 : 1; n++; continue; } // 🚑 salió si no volvió a entrar
  const f = LP.totalesDe(pl, e.n, 1e12); e.x = e.L.filter(p => f[p[0]] > p[1]).map(p => [p[0], f[p[0]]]); e.g = e.x.length ? 0 : 1; n++; } return n; }
export const poda = D => { const l = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10); for (const f in D.d) if (f < l) delete D.d[f]; for (const k in D.ab) if (k < l) delete D.ab[k]; return D; };
/* Desde el tick: busca los partidos ya terminados de lo que falta corregir */
export async function pendientes(id) {
  const D0 = await leer(id, "solos.json"); if (!D0 || !D0.d) return 0; const F = Object.keys(D0.d).filter(f => Object.values(D0.d[f]).some(e => e.g == null)); if (!F.length) return 0;
  const T = []; for (const f of F.slice(-4)) { const falta = new Set(Object.values(D0.d[f]).filter(e => e.g == null).map(e => e.eq)), sb = await trae("scoreboard?dates=" + f.replace(/-/g, ""));
    for (const ev of sb.events || []) { const c = ev.competitions[0], eqs = c.competitors.map(x => LP.triEspn(x.team.abbreviation)); if (c.status.type.state !== "post" || !eqs.some(e => falta.has(e))) continue; const S = await trae("summary?event=" + ev.id); if ((S.plays || []).length > 100) T.push([f, LP.jugadasDe(S), eqs, LP.vistos(S)]); } }
  if (!T.length) return 0; const D = vacio(await leer(id, "solos.json", true)); let n = 0; for (const [f, pl, eqs, V] of T) n += corrige(D.d[f], pl, eqs, V); if (n) await escribir(id, { "solos.json": poda(D) }); return n;
}
