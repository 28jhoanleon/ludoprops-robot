// Solo lectura: ¿qué habría armado el Techo nuevo (y el viejo) cada día auditado, y cuántos habrían salido?
import fs from "node:fs";
import { gistId, leer } from "./lib.mjs";
const id = await gistId();
const F = (await leer(id, "fotos.json")) || {}, RES = ((await leer(id, "res.json")) || {}).p || {}, XI = (await leer(id, "xi.json")) || {};
const AU = (await leer(id, "auditoria.json")) || { dias: {} }, RG = (await leer(id, "reg.json")) || { r: {} };
const LEGS = Object.values(RG.r).flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo })));
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const fechas = Object.keys(F).filter(f => f < hoy).sort();
const fotos = {}; for (const f of fechas) { const D = await leer(id, "foto-" + f + ".json"); if (D) fotos[f] = D; }
console.log("días con foto:", Object.keys(fotos).join(", "));
for (const [nom, ruta] of [["VIEJO", "/tmp/viejo.js"], ["NUEVO", "docs/futbol/logic.js"]]) {
  delete globalThis.FB; new Function(fs.readFileSync(ruta, "utf8"))(); const FB = globalThis.FB;
  const cal = FB.calibracion(AU, LEGS).f; const tot = { n: 0, h: 0, u: 0, f1: 0 };
  for (const [f, D0] of Object.entries(fotos)) {
    const D = JSON.parse(JSON.stringify(D0)); FB.aplicarXI(D, XI); const A = FB.analizar(D, {}, cal);
    const val = e => { const r = RES[e.p.id]; if (!r || r.e !== "terminado") return null; const j = r.j && r.j[e.j.id]; if (!j) return "nj"; const v = j.s && j.s[e.s]; return v ? v[0] : 0; };
    let n = 0, h = 0, u = 0, f1 = 0; const gan = [];
    for (const t of A.techo || []) {
      const vs = t.patas.map(val); if (vs.some(v => v == null)) continue;
      const ss = t.patas.map((e, i) => vs[i] === "nj" ? "nj" : vs[i] > e.L); const ok = ss.every(x => x === true || x === "nj"), falta = ss.filter(x => x === false).length;
      n++; if (ok) { h++; u += t.cuota - 1; gan.push(`${t.titulo} @${Math.round(t.cuota)}: ` + t.patas.map((e, i) => `${e.j.n} ${e.L + 0.5}+ (${vs[i]})`).join(", ")); } else { u -= 1; if (falta === 1) f1++; }
    }
    tot.n += n; tot.h += h; tot.u += u; tot.f1 += f1;
    console.log(`${nom} ${f}: ${h}/${n} ganados · ${f1} a una pata · ${u >= 0 ? "+" : ""}${u.toFixed(1)}u`); for (const g of gan) console.log(`   ✅ ${g}`);
  }
  console.log(`${nom} TOTAL: ${tot.h}/${tot.n} ganados · ${tot.f1} a una pata · ${tot.u >= 0 ? "+" : ""}${tot.u.toFixed(1)}u`);
}
