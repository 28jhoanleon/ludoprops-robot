// Solo lectura: lista las simples que mostraba la app cada día (puntaje actual) y las de la regla nueva, para comparar con lo que pasó
import { gistId } from "./lib.mjs"; import "../docs/futbol/logic.js"; const FB = globalThis.FB, id = await gistId();
const H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "r" };
const g = await (await fetch(`https://api.github.com/gists/${id}`, { headers: H })).json(); const fs_ = Object.keys(g.files).filter(f => /^foto-\d/.test(f)).sort(); console.log("FOTOS", fs_.join(" "));
for (const f of fs_) { const D = JSON.parse(await (await fetch(g.files[f].raw_url)).text()); if (!D || D.v !== 2) continue; const A = FB.analizar(D, {}, {}), P = new Map(A.picks.map((e, i) => [e, i + 1]));
  for (const e of A.todos) { const c = e.b365 || e.cuota || e.betano, v = e.s === "remates" && e.b365 ? FB.chanceRem(e, e.b365) : null, vn = v ? v * e.b365 : 0; if (!P.has(e) && !(vn >= 0.95 && e.j.tit && !e.j.baja)) continue;
    console.log("S|" + [f.slice(5, 15), e.p.hora.slice(0, 16), e.p.eq[0].n, e.p.eq[1].n, e.j.n, e.s, e.L, c, P.get(e) || 0, vn.toFixed(3), e.pj ? e.pj.v : ""].join("|")); } }
