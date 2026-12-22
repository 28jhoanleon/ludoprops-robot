// Solo lectura: qué trae el relato de ESPN (tipos de jugada) para ver faltas, recibidas y barridas.
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), CAL = (await leer(id, "calendario.json")) || { p: [] };
const ev = CAL.p.filter(e => Date.now() - Date.parse(e.h) > 3 * 3600e3 && Date.now() - Date.parse(e.h) < 3 * 864e5 && /eng\.1|esp\.1|ger\.1/.test(e.s)).slice(0, 2);
for (const e of ev) {
  const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${e.s}/summary?event=${e.id}`)).json();
  const com = s.commentary || [], tipos = {};
  for (const c of com) { const ty = (c.play && c.play.type && c.play.type.text) || "(sin tipo)"; tipos[ty] = (tipos[ty] || 0) + 1; }
  console.log("\n==", e.s, e.id, e.e.map(x => x[1]).join(" vs "), "comentarios:", com.length); console.log(tipos);
  for (const c of com.filter(c => /foul|free kick|tackle/i.test(((c.play && c.play.type && c.play.type.text) || "") + " " + (c.text || ""))).slice(0, 8))
    console.log(" ·", c.time && c.time.displayValue, "|", c.play && c.play.type && c.play.type.text, "|", (c.play && c.play.participants || []).map(p => p.athlete && p.athlete.displayName).join(" / "), "|", (c.text || "").slice(0, 120));
  // ¿hay estadísticas por jugador con faltas en el box score?
  const b = (s.rosters || [])[0]; const a = b && b.roster && b.roster.find(x => x.stats); if (a) console.log(" stats roster:", a.stats.map(x => x.abbreviation || x.name).join(","));
}
