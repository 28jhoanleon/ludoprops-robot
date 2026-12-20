// Sonda de solo lectura: calibración, ganancias por mercado y resultados del Techo
import { gistId, leer } from "./lib.mjs";
const id = await gistId();
const AUD = (await leer(id, "auditoria.json")) || {}, R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const dias = Object.keys(AUD.dias || {}).sort();
console.log("AUD dias:", dias.length, dias[0], "→", dias.slice(-1)[0]);
const ult = dias.slice(-30), st = {};
for (const d of ult) for (const [s, g] of Object.entries(AUD.dias[d].st || {})) { const x = st[s] = st[s] || { n: 0, h: 0, esp: 0, espRaw: 0, u: 0 }; x.n += g.n; x.h += g.h; x.esp += g.esp; x.espRaw += g.espRaw ?? g.esp; x.u += g.u || 0; }
for (const [s, x] of Object.entries(st)) console.log("AUDST", s, JSON.stringify({ n: x.n, salio: +(x.h / x.n).toFixed(3), prometia: +(x.espRaw / x.n).toFixed(3), u: +x.u.toFixed(1) }));
// Techo por guion
const T = {};
for (const d of dias) for (const t of (AUD.dias[d].techo && AUD.dias[d].techo.det) || []) { const k = (t.t || "?").replace(/^Ataque de .*/, "Ataque de X"); const x = T[k] = T[k] || { n: 0, h: 0, u: 0, falta: 0, f1: 0, f2: 0, c: 0, pat: 0, pok: 0 }; x.n++; x.c += t.c; if (t.falta === 1) x.f1++; if (t.falta === 2) x.f2++; for (const pa of t.patas || []) { if (pa.ok === true || pa.ok === false) { x.pat++; if (pa.ok === true) x.pok++; } } if (t.ok) { x.h++; x.u += t.c - 1 } else x.u -= 1; x.falta += t.falta || 0; }
for (const [k, x] of Object.entries(T)) console.log("TECHO", k, JSON.stringify({ n: x.n, ganados: x.h, u: +x.u.toFixed(1), patasFalladasProm: +(x.falta / x.n).toFixed(1), aUnaPata: x.f1, aDos: x.f2, cuotaProm: Math.round(x.c / x.n), patasQueSalen: +(x.pok / x.pat).toFixed(2) }));
const dTech = {}; for (const d of dias) { const te = AUD.dias[d].techo; if (te) dTech[d] = `${te.h}/${te.n} f1=${(te.det || []).filter(t => t.falta === 1).length}`; } console.log("TECHODIA", JSON.stringify(dTech));
// Tickets del registro cerrados
const tks = Object.values(R.r).filter(t => !R.del[t.id] && ["ganada", "perdida", "cashout"].includes(t.estado) && t.stake);
const grupo = t => { const ss = [...new Set((t.patas || []).map(p => p.s === "al_arco" ? "remates" : p.s))]; return ss.length === 1 ? ss[0] : ss.length ? "mixto(" + ss.sort().join("+") + ")" : "sin patas"; };
const aN = v => typeof v === "number" ? v : +String(v || "").replace(/\./g, "").replace(",", ".") || 0;
const G = {};
for (const t of tks) { const k = grupo(t), x = G[k] = G[k] || { n: 0, g: 0, co: 0, p: 0, stake: 0, cobro: 0 }; x.n++; x.stake += aN(t.stake); const cob = t.estado === "perdida" ? 0 : (aN(t.cobro) || (t.estado === "ganada" ? aN(t.stake) * aN(t.cuota) : 0)); x.cobro += cob; x[t.estado === "ganada" ? "g" : t.estado === "cashout" ? "co" : "p"]++; }
for (const [k, x] of Object.entries(G).sort((a, b) => (b[1].cobro - b[1].stake) - (a[1].cobro - a[1].stake))) console.log("REG", k, JSON.stringify({ n: x.n, ganadas: x.g, cashout: x.co, perdidas: x.p, apostado: Math.round(x.stake), cobrado: Math.round(x.cobro), neto: Math.round(x.cobro - x.stake) }));
// Patas cerradas con probabilidad (lo que usa la calibración "tuyas")
const P = {}; for (const t of Object.values(R.r)) for (const p of t.patas || []) if (p.p40 != null && (p.res === 0 || p.res === 1) && !p.nulo) { const x = P[p.s] = P[p.s] || { n: 0, h: 0, esp: 0 }; x.n++; x.h += p.res; x.esp += p.p40; }
for (const [s, x] of Object.entries(P)) console.log("TUYAS", s, JSON.stringify({ n: x.n, salio: +(x.h / x.n).toFixed(3), prometia: +(x.esp / x.n).toFixed(3) }));
for (const t of tks.filter(t => grupo(t) === "remates" && t.estado !== "perdida").sort((a, b) => aN(b.cobro) - aN(a.cobro)).slice(0, 25)) console.log("GAN", t.casa, t.estado, aN(t.stake), aN(t.cobro), t.cuota, new Date(t.ts).toISOString().slice(0, 10));
console.log("TOTAL tickets cerrados:", tks.length, "primer ts:", new Date(Math.min(...tks.map(t => t.ts || Date.now()))).toISOString().slice(0, 10));
