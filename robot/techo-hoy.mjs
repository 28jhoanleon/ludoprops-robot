// Sonda: qué Techo arma la app con los datos de hoy, sin y con calibración
import { gistId, leer } from "./lib.mjs";
import "../docs/futbol/logic.js";
const id = await gistId(), D = await leer(id, "futbol.json"), AUD = await leer(id, "auditoria.json");
const cal = globalThis.FB.calibracion(AUD, []).f; console.log("CAL", JSON.stringify(cal), "partidos", D.partidos.length, D.fecha, D.partidos.map(p => p.eq.map(q => q.n).join("-") + " " + p.hora.slice(11, 16)).join(" · "));
for (const [nom, c] of [["SIN", {}], ["CON", cal]]) {
  const A = globalThis.FB.analizar(D, [], c);
  console.log(nom, "techos:", (A.techo || []).length);
  for (const t of A.techo || []) console.log(" ", nom, t.emoji, t.titulo, "@" + t.cuota.toFixed(0), "prob " + (t.prob * 100).toFixed(1) + "%", "|", t.patas.map(e => `${e.j.n} ${globalThis.FB.sel(e.s, e.L)}`).join(", "));
}
// Leipzig: candidatos de remates
const A = globalThis.FB.analizar(D, [], cal);
for (const e of A.todos.filter(e => /leipzig/i.test(e.p.eq.map(q => q.n).join()) && e.s === "remates" && e.L >= 2.5)) console.log("LEI", e.j.n, e.p.eq[e.j.eq].n, globalThis.FB.sel(e.s, e.L), "w10", e.W[10].pct, "w40", e.W[40].pct, "hit", e.hit?.toFixed(2), "betano", e.betano, "b365", e.b365, "tit", e.j.tit, "pos", e.j.pos);
