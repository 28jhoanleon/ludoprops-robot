import { LP, gistId, leer } from "./lib.mjs";
process.env.MIN = process.env.MIN || (process.env.NOMBRES || "").match(/min=(\d+)/)?.[1] || "";
const d = await leer(await gistId(), "data.json"), N = (process.env.NOMBRES || "").split(",").map(s => s.trim().toLowerCase());
const R = LP.adjuntar(LP.expandir(d.r), d), A = LP.clasificar(R, "todas");
R.forEach((p, i) => { if (!N.some(n => p.n.toLowerCase().includes(n) || String(p.eq || "").toLowerCase() == n)) return; if (process.env.MIN && LP.prob(p) * 100 < +process.env.MIN) return; const pk = LP.pkOf(p); if (process.env.SOLO1Q && !/^1q_/.test(pk)) return;
  console.log("J", Math.round(LP.prob(p) * 100), A[i].k, "v5:" + (p.v || []).slice(-5).join(","), p.n, "(" + p.eq + ")", pk, "+" + p.l, "u" + p.u, "t" + p.t + "/" + p.tn, "dvp" + p.dvp, p.mn); });
