import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), mx = d.mx || {};
const R = LP.expandir(d.r).map(p => mx[p.n] ? { ...p, mx: mx[p.n] } : p).filter(p => !/^1q_/.test(LP.pkOf(p))), A = LP.clasificar(R, "todas");
R.map((p, i) => ({ p, a: A[i], pr: LP.prob(p) })).filter(x => x.a.k != "no" || x.pr > .6).sort((a, b) => b.pr - a.pr).slice(0, 40).forEach(({ p, a, pr }) =>
  console.log("O", Math.round(pr * 100), a.top ? "💎" : a.k, p.n, "(" + p.eq + ")", LP.pkOf(p), "+" + p.l, "u" + p.u, "t" + p.t, "mod" + p.mod, "dvp" + p.dvp, "b365", p.c3, "bet", p.cb, p.mn, LP.avisoMin(p) || ""));
R.map(p => ({ p, u: LP.anU(p) })).filter(x => x.u.k == "ok").sort((a, b) => b.u.pr - a.u.pr).slice(0, 25).forEach(({ p, u }) =>
  console.log("U", Math.round(u.pr * 100), p.n, "(" + p.eq + ")", LP.pkOf(p), "menos de", p.l, "u" + p.u, "t" + p.t, "mod" + p.mod, "dvp" + p.dvp, p.mn));
