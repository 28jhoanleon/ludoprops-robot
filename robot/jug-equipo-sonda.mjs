// Solo lectura: en qué partido/equipo figura un jugador en la foto del día y en futbol.json
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), Q = (process.env.Q || "konsa,guimar").split(",").map(s => s.toLowerCase());
for (const f of (process.env.ARCH || "foto-2026-12-20.json,futbol.json,futuro-2026-12-21.json").split(",")) {
  const D = await leer(id, f); if (!D) { console.log(f, "no está"); continue; }
  console.log("==", f, D.fecha, "partidos", (D.partidos || []).length);
  for (const p of D.partidos || []) for (const j of p.j || []) if (Q.some(q => (j.n || "").toLowerCase().includes(q)))
    console.log(`JUG ${j.n} id ${j.id} | eq idx ${j.eq} → ${p.eq[j.eq] && p.eq[j.eq].n} | partido ${p.id} ${p.eq.map(e => e.n).join(" vs ")} | pos ${j.pos} tit ${j.tit}`);
  const ars = (D.partidos || []).find(p => p.eq.some(e => /arsenal/i.test(e.n)));
  if (ars) { const ji = ars.eq.findIndex(e => /arsenal/i.test(e.n)); console.log("ARSENAL", ars.id, "jugadores:", (ars.j || []).filter(j => j.eq === ji).map(j => j.n).join(", ")); }
}
