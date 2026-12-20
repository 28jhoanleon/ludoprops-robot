// Solo lectura: qué arma la app hoy (Simples, Tickets, Combis, Techo) con la lógica actual y la de antes.
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
const id = await gistId();
const D0 = await leer(id, "futbol.json"), AU = (await leer(id, "auditoria.json")) || {}, R = (await leer(id, "reg.json")) || { r: {} };
const legs = Object.values(R.r).flatMap(t => t.patas || []);
for (const [nom, ruta] of [["ANTES", process.env.VIEJO], ["AHORA", "docs/futbol/logic.js"]]) {
  if (!ruta || !fs.existsSync(ruta)) continue;
  delete globalThis.FB; new Function(fs.readFileSync(ruta, "utf8"))();
  const FB = globalThis.FB, D = JSON.parse(JSON.stringify(D0));
  const cal = FB.calibracion(AU, legs).f, A = FB.analizar(D, {}, cal);
  const futuro = A.picks.filter(e => Date.parse(e.p.hora) > Date.now());
  console.log(nom, "fecha", D.fecha, "partidos", D.partidos.length, "| simples", A.picks.length, "(por jugar", futuro.length + ")", "| tickets", A.tickets.length, "| combis", A.comb.length, "| techo", (A.techo || []).length, "| cal", JSON.stringify(cal));
  for (const e of A.picks.slice(0, 8)) console.log("  ", nom, e.j.n, e.s, e.L + 0.5, "@" + e.cuota, e.fuente, "pj", e.pj.v, "hit", Math.round(e.hit * 100));
  const rech = A.todos.filter(e => e.mejorEscalon && e.clase === "valor" && e.j.tit && e.s !== "atajadas" && !A.picks.includes(e));
  const motivo = {}; for (const e of rech) { const k = !["remates", "al_arco"].includes(e.s) ? "mercado" : !e.pj || e.pj.v < 40 ? "puntaje<40" : e.cuota > 3.5 ? "cuota>3.5" : "otro"; motivo[k] = (motivo[k] || 0) + 1; }
  console.log(nom, "fuera de Simples:", JSON.stringify(motivo));
}
