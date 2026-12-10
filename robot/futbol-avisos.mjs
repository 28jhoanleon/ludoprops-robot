// Avisos al celular sobre las apuestas registradas (reg.json, el registro compartido):
//  ❌ un jugador tuyo quedó en el banco con el XI oficial
//  🔥 a un ticket le falta una sola pata y el partido sigue (en vivo, con ESPN)
//  ✅/❌ el ticket se liquidó (con los resultados de res.json)
// Cada aviso sale una sola vez (avisos-reg.json).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gistId, leer, escribir, avisar } from "./lib.mjs";
import "../docs/futbol/logic.js"; // FB.mismoJugador para reconocer por nombre

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = globalThis;
new Function(fs.readFileSync(path.join(RAIZ, "docs/futbol/vivo.js"), "utf8"))();
const VIVO = globalThis.VIVO;
const URL_APP = "./futbol/";

const id = await gistId();
const REG = (await leer(id, "reg.json")) || { r: {} };
const abiertas = Object.values(REG.r || {}).filter(r => r.estado === "pendiente");
if (!abiertas.length) { console.log("Avisos: sin apuestas abiertas."); process.exit(0); }
const [XI, RESx, D, AV0] = await Promise.all([leer(id, "xi.json"), leer(id, "res.json"), leer(id, "futbol.json"), leer(id, "avisos-reg.json")]);
const RES = (RESx || {}).p || {}, AV = AV0 || {};
const xi = XI || {}, ahora = Date.now();
const plata = n => "$" + Math.round(n).toLocaleString("es-AR");
const ape = n => String(n).split(" ").slice(-1)[0];
const desc = r => `${r.tipo} en ${r.casa || "bet365"} @${r.cuota}${r.stake ? ` · ${plata(r.stake)} → ${plata(r.stake * (r.cuota || 0))}` : ""}`;
const info = pt => { const p = D && D.partidos && D.partidos.find(q => q.id === pt.mid); return p ? { mid: p.id, liga: p.liga, hora: p.hora, eq: p.eq.map(q => q.n) } : pt.hora ? { mid: pt.mid, liga: pt.liga, hora: pt.hora, eq: pt.eqn || [] } : null; };
let enviados = 0;
async function una(clave, titulo, cuerpo) { if (AV[clave]) return; if (await avisar(titulo, cuerpo, clave, URL_APP, "futbol")) enviados++; AV[clave] = ahora; }
const hizo = pt => { const x = RES[pt.mid], j = x && x.j && x.j[pt.pid], v = j && j.s && j.s[pt.s]; return v ? v[0] : 0; };

// Resultado de una pata con res.json (igual que la web): 1 salió, 0 no, "n" nula, null todavía
function resPata(pt) {
  const x = RES[pt.mid]; if (!x || !x.e) return null;
  if (x.e === "cancelado") return "n";
  if (Object.keys(x.j || {}).length < 10) return null;
  const j = x.j[pt.pid]; if (!j) return "n";
  const v = j.s && j.s[pt.s]; return (v ? v[0] : 0) > pt.L ? 1 : 0;
}

const vivos = {};
for (const r of abiertas) {
  // 1) Liquidación
  const rs = r.patas.map(pt => pt.res != null && !pt.auto ? pt.res : resPata(pt));
  if (rs.some(x => x === 0)) {
    const malas = r.patas.filter((p, i) => rs[i] === 0).map(p => `${ape(p.jug)} (${p.sel}: hizo ${hizo(p)})`).join(", ");
    await una("fin|" + r.id, "❌ Apuesta perdida", `${desc(r)}\nNo salió: ${malas}`); continue;
  }
  if (rs.every(x => x === 1 || x === "n") && rs.some(x => x === 1)) {
    const nAn = rs.filter(x => x === "n").length, qd = r.patas.filter((p, i) => rs[i] === 1), cE = !nAn ? r.cuota : qd.every(p => p.cuota) ? Math.min(r.cuota || 1e9, qd.reduce((a, p) => a * p.cuota, 1)) : null;
    await una("fin|" + r.id, `✅ ¡Ganaste${r.stake && cE ? (nAn ? " ~" : " ") + plata(r.stake * cE) : ""}!`, `${desc(r)}\nSalieron: ${qd.map(p => ape(p.jug)).join(", ")}${nAn ? `\n${nAn} anulada${nAn > 1 ? "s" : ""}: la casa recalcula la cuota sin ${nAn > 1 ? "ellas" : "ella"}.` : ""}`); continue;
  }

  // 2) Banco con el XI oficial (antes de que empiece)
  for (const pt of r.patas) {
    const x = xi[pt.mid], i = info(pt);
    if (!x || x.xi !== "confirmed" || !x.tit || !x.tit.length || !i || new Date(i.hora) < ahora - 10 * 60000) continue;
    const titular = pt.pid ? x.tit.map(String).includes(String(pt.pid)) : Object.values(x.nom || {}).some(v => globalThis.FB.puedeSer(pt.jug, v[0]));
    if (!pt.pid && Object.keys(x.nom || {}).length < 20) continue; // sin la lista de nombres no puedo saber si juega
    if (!titular) await una(`banco|${r.id}|${pt.pid || pt.jug}`, `⚠️ ${pt.jug} arranca en el banco`, `${i.eq.join(" vs ")} · empieza ${new Date(i.hora).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" })}\nTu pata: ${pt.sel} — ${desc(r)}\nAl no ser titular, la pata se anula (aunque entre después) y la cuota del ticket baja.`);
  }

  // 3) En vivo: le falta una sola pata
  const est = [];
  for (const pt of r.patas) {
    const i = info(pt); if (!i) { est.push(null); continue; }
    const t = new Date(i.hora).getTime();
    if (ahora < t) { est.push({ fut: 1 }); continue; }
    if (ahora > t + 150 * 60000) { est.push(null); continue; }
    if (!vivos[i.mid]) vivos[i.mid] = await VIVO.partido({ ...i, sofa: false }).catch(() => ({ sin: 1 }));
    const x = vivos[i.mid]; est.push({ x, v: VIVO.pata(x, pt) });
  }
  if (est.some(e => !e || e.fut)) continue;
  const faltan = est.map((e, k) => ({ e, pt: r.patas[k] })).filter(({ e }) => !(e.v && e.v.ok));
  if (faltan.length !== 1) continue;
  const { e, pt } = faltan[0], min = parseInt(e.x && e.x.reloj) || 0;
  if (!e.x || e.x.est !== "in" || min > 88) continue;
  const lleva = e.v && e.v.val != null ? `${e.v.val}/${e.v.nec}` : "sin dato en vivo";
  await una("falta1|" + r.id, `🔥 ¡Te falta una sola pata!`, `${pt.jug} · ${pt.sel}: lleva ${lleva} · ${e.x.reloj}\n${desc(r)}\nTocá para ver el cashout.`);
}
for (const [k, t] of Object.entries(AV)) if (ahora - t > 4 * 86400e3) delete AV[k];
if (enviados || JSON.stringify(AV) !== JSON.stringify(AV0 || {})) await escribir(id, { "avisos-reg.json": AV });
console.log(`Avisos de apuestas: ${abiertas.length} abiertas, ${enviados} avisos enviados.`);
