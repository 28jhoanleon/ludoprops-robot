// Solo lectura: los Techo que armó la app (auditoría) en ciertos días, con sus patas
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), AU = (await leer(id, "auditoria.json")) || { dias: {} };
for (const d of (process.env.Q || "").split(",")) { const te = AU.dias[d] && AU.dias[d].techo; console.log("DIA", d, te ? `${te.h}/${te.n}` : "sin auditoría");
  for (const t of (te && te.det) || []) console.log(`  T ${t.ok ? "✅" : "❌"} ${t.t} | ${t.pa} @${t.c} | ${t.patas.map(p => `${p.n} ${p.sel} ${p.ok === true ? "✓" : p.ok === false ? "✗" : "–"}${p.v != null ? "(" + p.v + ")" : ""}`).join(" · ")}`);
  for (const k of ["tickets", "comb"]) for (const t of (AU.dias[d] && AU.dias[d][k] && AU.dias[d][k].det) || []) if (/Leipzig|Frosinone|Napoli|Liverpool|Twente/.test(t.pa)) console.log(`  ${k} ${t.ok ? "✅" : "❌"} ${t.pa} @${t.c} | ${t.patas.map(p => `${p.n} ${p.sel} ${p.ok === true ? "✓" : p.ok === false ? "✗" : "–"}`).join(" · ")}`);
}
