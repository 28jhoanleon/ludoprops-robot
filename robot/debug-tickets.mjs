// Diagnóstico puntual: ¿qué decía la app de estas patas antes del partido?
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
new Function(fs.readFileSync("docs/futbol/logic.js", "utf8"))();
const id = await gistId(), D = await leer(id, "futbol.json"), XI = (await leer(id, "xi.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {};
FB.aplicarXI(D, XI);
const A = FB.analizar(D, {});
const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PATAS = [
  ["T1 atajadas", "Safonov", "atajadas", 4.5, 3.40], ["T1 atajadas", "Garcia", "atajadas", 4.5, 4.00], ["T1 atajadas", "Lammens", "atajadas", 4.5, 5.50], ["T1 atajadas", "Svilar", "atajadas", 3.5, 2.75],
  ["T2 faltas", "Lucas Hernandez", "recibidas", 3.5], ["T2 faltas", "Hakimi", "recibidas", 3.5],
  ["T3 6 patas", "Mbeumo", "faltas", 1.5], ["T3 6 patas", "Banzuzi", "faltas", 1.5], ["T3 6 patas", "Bruno Fernandes", "recibidas", 1.5], ["T3 6 patas", "Gruda", "recibidas", 1.5], ["T3 6 patas", "Mount", "entradas", 2.5], ["T3 6 patas", "Raum", "entradas", 2.5],
  ["T4 remates", "Baku", "remates", 2.5], ["T4 remates", "Banzuzi", "remates", 2.5], ["T4 remates", "Nusa", "remates", 3.5], ["T4 remates", "Gruda", "remates", 3.5]
];
for (const [t, n, s, L, c] of PATAS) {
  const evs = A.todos.filter(e => norm(e.j.n).includes(norm(n)) && e.s === s);
  const e = evs.find(e => e.L === L);
  if (!e) { console.log(`ROW|${t}|${n}|${s}|${L + 0.5}+|sin datos (${evs.length ? "hay otras líneas" : "jugador/stat no está"})`); continue; }
  const r = RES[e.p.id] && RES[e.p.id].j && RES[e.p.id].j[e.j.id], v = r && r.s && r.s[s];
  const enPick = A.picks.includes(e), enTk = A.tickets.some(k => k.patas.includes(e));
  console.log(`ROW|${t}|${e.j.n}|${s}|${L + 0.5}+|últ10 ${e.W[10].h}/${e.W[10].n}|últ40 ${e.W[40].h}/${e.W[40].n}=${Math.round(e.hit * 100)}%|b365 ${e.cuota || "-"}|betano ${e.betano || "-"}|edge ${e.edge != null ? Math.round(e.edge * 1000) / 10 : "-"}|${e.clase}|tit ${e.j.tit}|pick ${enPick}|ticket ${enTk}|real ${v ? v[0] : "?"}`);
}
console.log("TICKETS_APP|" + A.tickets.length + "|" + A.tickets.slice(0, 8).map(k => k.p.eq.map(q => q.n).join("-") + ":" + k.patas.map(e => e.j.n.split(" ").pop() + " " + FB.sel(e.s, e.L)).join(",") + "@" + Math.round(k.cuota)).join(" || "));
