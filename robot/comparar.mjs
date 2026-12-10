// Compara ✅/💎 con la lógica anterior y la nueva sobre la jornada guardada.
import fs from "node:fs"; import vm from "node:vm";
import { LP, gistId, leer } from "./lib.mjs";
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL("./logic-antes.js", import.meta.url), "utf8"), ctx);
const VIEJO = ctx.LP, d = await leer(await gistId(), "data.json"), mx = d.mx || {};
const R = LP.expandir(d.r).map(p => mx[p.n] ? { ...p, mx: mx[p.n] } : p), cs = LP.casaSet(R), en = R.map(p => LP.isCasa(p, cs, "todas"));
const A = VIEJO.clasificar(R, "todas"), N = LP.clasificar(R, "todas");
const e = (a) => a.top ? "💎" : a.k == "ok" ? "✅" : a.k;
let ca = 0, cn = 0, ta = 0, tn = 0;
R.forEach((p, i) => { if (!en[i]) return; if (A[i].k == "ok") ca++; if (N[i].k == "ok") cn++; if (A[i].top) ta++; if (N[i].top) tn++;
  if (e(A[i]) != e(N[i]) && (A[i].k == "ok" || N[i].k == "ok")) console.log(e(A[i]), "→", e(N[i]), p.n, "(" + p.eq + " vs " + p.rv + ")", p.l, p.pk, "DvP", p.dvp, "|", N[i].no.join("; ")); });
console.log("✅ antes", ca, "ahora", cn, "· 💎 antes", ta, "ahora", tn);
