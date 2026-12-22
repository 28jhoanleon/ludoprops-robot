import { gistId, leer } from "./lib.mjs";
const id = await gistId(), a = await leer(id, "audit.json"), D = a.dias || {}, F = Object.keys(D).sort();
console.log("R dias", F.length, F[0], "→", F.at(-1), "| cal", JSON.stringify(a.cal));
const sum = (get) => { const o = {}; for (const f of F) { const x = get(D[f]) || {}; for (const [k, v] of Object.entries(x)) { const t = o[k] = o[k] || {}; for (const [z, w] of Object.entries(v || {})) if (typeof w == "number") t[z] = (t[z] || 0) + w; } } return o; };
const pr = (tit, o) => { console.log("R ==", tit); for (const [k, v] of Object.entries(o).sort((x, y) => (y[1].n || 0) - (x[1].n || 0))) console.log("R", k.padEnd(10), JSON.stringify(v)); };
pr("grupos", sum(d => d.G)); pr("mercados", sum(d => d.M));
pr("tickets", sum(d => d.TK)); pr("factores-ejemplo-claves", Object.fromEntries(Object.keys(D[F.at(-1)] || {}).map(k => [k, { n: 0 }])));
// por día ✅
for (const f of F.slice(-12)) { const g = (D[f].G || {}); const s = k => g[k] ? g[k].g + "/" + g[k].n : "-"; console.log("R dia", f, "ok", s("ok"), "top", s("top"), "dud", s("dud"), "q1ok", s("q1ok"), "under", s("under"), "vivo", s("vivo")); }
const t = (await leer(id, "tk.json")) || { t: {} }, L = Object.values(t.t || {});
const mio = L.filter(x => !x.aj), ap = mio.reduce((s, x) => s + (+x.monto || 0), 0);
const st = x => { if (x.cash != null) return "cash"; const P = x.patas.filter(p => !p.anul); if (P.some(p => p.res == "p")) return "p"; if (P.length && P.every(p => p.res == "g")) return "g"; return "abierto"; };
const by = {}; let co = 0; for (const x of mio) { const s = st(x); by[s] = (by[s] || 0) + 1; if (s == "g") co += x.monto * x.cuota; if (s == "cash") co += +x.cash; }
console.log("R tickets mios", mio.length, JSON.stringify(by), "apostado", Math.round(ap), "cobrado", Math.round(co), "ajenos", L.length - mio.length);
const leg = {}; for (const x of mio) for (const p of x.patas) if (p.res && !p.anul) { const m = /^1q_/.test(p.pk) ? "1q" : p.u ? "under" : p.pk; const o = leg[m] = leg[m] || { n: 0, g: 0 }; o.n++; if (p.res == "g") o.g++; }
console.log("R patas tuyas por mercado", JSON.stringify(leg));
const pat = {}; for (const x of mio) { const s = st(x); if (s != "p") continue; const P = x.patas.filter(p => !p.anul), f = P.filter(p => p.res == "p").length; pat[f] = (pat[f] || 0) + 1; }
console.log("R tickets perdidos por cuántas patas", JSON.stringify(pat));
const cu = {}; for (const x of mio) { const s = st(x); if (s == "abierto") continue; const b = x.cuota < 3 ? "<3" : x.cuota < 10 ? "3-10" : x.cuota < 50 ? "10-50" : "50+"; const o = cu[b] = cu[b] || { n: 0, g: 0, ap: 0, co: 0 }; o.n++; o.ap += +x.monto; if (s == "g") { o.g++; o.co += x.monto * x.cuota; } if (s == "cash") o.co += +x.cash; }
console.log("R por cuota", JSON.stringify(cu));
const d = await leer(id, "data.json"); console.log("R data", d.fecha, "lineas", (d.r && (Array.isArray(d.r) ? d.r.length : Object.keys(d.r).length)), "bytes", JSON.stringify(d).length, "ts", new Date(d.ts).toISOString());
