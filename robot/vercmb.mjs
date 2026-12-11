import { gistId, leer } from "./lib.mjs";
const a = await leer(await gistId(), "audit.json");
for (const [f, d] of Object.entries(a.dias)) { console.log("DIA", f, "okConCuota:", (d.L||[]).filter(x=>(x.k=="ok"||x.k=="top")&&!/^1q_/.test(x.pk)&&(x.cb||x.c3)).map(x=>x.hit).join(""), "okTodas:", (d.L||[]).filter(x=>x.k=="ok"||x.k=="top").map(x=>x.hit).join(""));
  (d.cmb || []).forEach(c => console.log("C", f, c.t, c.casa, "@" + c.q, c.g ? "GANÓ" : "perdió", "|", c.p.map(x => (x.hit ? "✓" : "✗") + x.n + " " + x.pk + " " + x.l + "(" + x.v + ")").join(" · "))); }
