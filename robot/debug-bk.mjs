import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
new Function(fs.readFileSync("docs/futbol/logic.js", "utf8"))();
const D = await leer(await gistId(), "futbol.json"); const A = FB.analizar(D, {});
const sin = A.picks.filter(e => e.betano && !(D.bk || {})[FB.claveBk([e])]).slice(0, 2);
const t = A.tickets.find(t => t.patas.every(e => e.betano) && !(D.bk || {})[FB.claveBk(t.patas)]);
const out = [...sin.map(e => [e.p.id, e.j.id, e.s, e.L].join("|")), t ? t.patas.map(e => [e.p.id, e.j.id, e.s, e.L].join("|")).join(",") : null].filter(Boolean).join(";");
console.log("PICKS con betano:", A.picks.filter(e => e.betano).length, "con link:", A.picks.filter(e => (D.bk || {})[FB.claveBk([e])]).length, "total", A.picks.length);
fs.writeFileSync("/tmp/patas.txt", out); console.log("PATAS", out);
