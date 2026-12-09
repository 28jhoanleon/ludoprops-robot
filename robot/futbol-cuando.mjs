// ¿Hace falta una lectura extra del robot de fútbol? Sí cuando un partido que todavía no empezó tiene el
// XI oficial posterior a la última lectura (justo ahí Betano publica las líneas de jugador y las cuotas se
// mueven), y la última lectura tiene más de 40 minutos. Escribe leer=true/false en GITHUB_OUTPUT.
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
const id = await gistId();
const [D, XI] = await Promise.all([leer(id, "futbol.json"), leer(id, "xi.json")]);
const ahora = Date.now();
let leer_ = false, motivo = "";
if (D && D.partidos && ahora - (D.ts || 0) > 40 * 60000) {
  const p = D.partidos.find(p => { const t = new Date(p.hora).getTime(), x = XI && XI[p.id]; return t > ahora + 10 * 60000 && t < ahora + 120 * 60000 && x && x.xi === "confirmed" && x.ts > D.ts; });
  if (p) { leer_ = true; motivo = `XI oficial de ${p.eq[0].n} vs ${p.eq[1].n} después de la última lectura`; }
}
console.log(leer_ ? `Lectura extra: ${motivo}.` : "Sin lectura extra.");
// Próximos días: se relee cada 6 horas (entre las 7 y las 23 de Argentina)
const F = await leer(id, "futuro.json"), horaAR = new Date(ahora - 3 * 3600e3).getUTCHours();
const futuro = horaAR >= 7 && horaAR < 23 && (!F || ahora - (F.ts || 0) > 6 * 3600e3);
console.log(futuro ? "Toca leer los próximos días." : "Próximos días al día.");
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `leer=${leer_}\nfuturo=${futuro}\n`);
