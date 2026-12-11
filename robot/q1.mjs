import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), mx = d.mx || {};
const R = LP.expandir(d.r).map(p => mx[p.n] ? { ...p, mx: mx[p.n] } : p), A = LP.clasificar(R, "todas");
const tt = {}; (d.g || []).forEach(g => { tt[JSON.stringify(g).slice(0, 0)] = 0; });
console.log("G", JSON.stringify((d.g || []).slice(0, 2)).slice(0, 600));
const L = R.map((p, i) => ({ p, a: A[i] })).filter(x => /^1q_/.test(LP.pkOf(x.p)));
console.log("1Q líneas:", L.length);
L.map(x => ({ ...x, pr: LP.prob(x.p) })).sort((a, b) => b.pr - a.pr).slice(0, 70).forEach(({ p, a, pr }) =>
  console.log("Q", Math.round(pr * 100), a.top ? "💎" : a.k, p.n, "(" + p.eq + ")", "vs", p.rv, LP.pkOf(p), "+" + p.l, "u" + p.u, "t" + p.t + "/" + p.tn, "mod" + p.mod, "dvp" + p.dvp, "b365", p.c3, "bet", p.cb, p.mn, LP.avisoMin(p) || ""));
