import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), mx = d.mx || {};
const R = LP.expandir(d.r).map(p => mx[p.n] ? { ...p, mx: mx[p.n] } : p);
console.log("líneas", R.length, "min u", Math.min(...R.map(p => p.u)), "G", JSON.stringify(d.g));
R.filter(p => (100 - p.u) >= 60 && (100 - p.t) >= 55 && p.tn >= 10).map(p => ({ p, pu: (300 - p.u - p.t - (p.mod || p.u)) / 3 }))
  .sort((a, b) => b.pu - a.pu).slice(0, 60).forEach(({ p, pu }) => console.log("U", Math.round(pu), p.n, "(" + p.eq + ")", LP.pkOf(p), "menos de", p.l, "u" + p.u, "t" + p.t + "/" + p.tn, "mod" + p.mod, "dvp" + p.dvp, p.mn, LP.avisoMin(p) || ""));
