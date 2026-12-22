import { gistId, leer } from "./lib.mjs";
const t = (await leer(await gistId(), "tk.json")) || { t: {} };
const L = Object.values(t.t).filter(x => !x.aj).map(x => { const P = x.patas.filter(p => !p.anul); const s = x.cash != null ? "cash" : P.some(p => p.res == "p") ? "p" : P.length && P.every(p => p.res == "g") ? "g" : "a"; return { x, s, co: s == "g" ? x.monto * x.cuota : s == "cash" ? +x.cash : 0 }; });
L.filter(o => o.co).sort((a, b) => b.co - a.co).forEach(o => console.log("W", o.x.fecha, o.x.casa, "@" + o.x.cuota, "$" + o.x.monto, o.s, "cobró", Math.round(o.co), o.x.patas.length + "p"));
const n = L.filter(o => o.s != "a"), pl = n.reduce((s, o) => s + o.x.patas.length, 0) / n.length; console.log("W patas promedio", pl.toFixed(1), "cuota mediana", n.map(o => o.x.cuota).sort((a, b) => a - b)[n.length >> 1]);
const ab = L.filter(o => o.s == "a"); console.log("W abiertos", ab.length, ab.map(o => o.x.fecha).join(","));
