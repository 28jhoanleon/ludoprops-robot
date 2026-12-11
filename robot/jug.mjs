import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), mx = d.mx || {}, N = (process.env.NOMBRES || "").split(",").map(s => s.trim().toLowerCase());
const R = LP.expandir(d.r).map(p => mx[p.n] ? { ...p, mx: mx[p.n] } : p), A = LP.clasificar(R, "todas");
console.log("fecha", d.fecha, "lineas", R.length);
R.forEach((p, i) => { if (!N.some(n => p.n.toLowerCase().includes(n))) return; const pk = LP.pkOf(p); if (!new RegExp(process.env.MK || "1q_").test(pk)) return;
  console.log("J", p.n, "(" + p.eq + " vs " + p.rv + ")", pk, "+" + p.l, "u" + p.u, "t" + p.t + "/" + p.tn, "mod" + p.mod, "dvp" + p.dvp, A[i].top ? "💎" : A[i].k, "U:" + (100 - p.u), p.mn, LP.avisoMin(p) || ""); });
