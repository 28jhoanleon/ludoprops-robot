// Solo lectura: avance al 45/60/75 de tus tickets y de los Techo auditados
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), AV = (await leer(id, "avance.json")) || {}, R = (await leer(id, "reg.json")) || { r: {} }, AU = (await leer(id, "auditoria.json")) || { dias: {} };
const filas = Object.entries(AV).map(([k, v]) => ({ t: R.r[k], ...v })).filter(x => x.t).sort((a, b) => b.av[2] - a.av[2]);
for (const x of filas) console.log(`TU | ${x.d} | ${x.t.casa} $${x.t.stake} @${x.t.cuota} ${x.t.estado} | ${x.t.patas.map(p => p.jug.split(" ").slice(-1)[0] + " " + (p.L + 0.5) + "+").join(", ")} | 45' ${Math.round(x.av[0] * 100)}% · 60' ${Math.round(x.av[1] * 100)}% · 75' ${Math.round(x.av[2] * 100)}%`);
for (const [d, X] of Object.entries(AU.dias).sort()) for (const t of (X.techo && X.techo.det) || []) if (t.av) console.log(`TECHO | ${d} | ${t.t} @${Math.round(t.c)} ${t.ok ? "✅" : "❌"} | 45' ${Math.round(t.av[0] * 100)}% · 60' ${Math.round(t.av[1] * 100)}% · 75' ${Math.round(t.av[2] * 100)}%`);
