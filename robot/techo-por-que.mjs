// AUDITORÍA 5: solo lectura
const { chromium } = await import("playwright"); const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "America/Argentina/Cordoba", serviceWorkers: "block" })).newPage();
await p.goto("https://28jhoanleon.github.io/ludoprops-robot/futbol/"); await p.waitForTimeout(16000);
const ls = await p.evaluate(() => Object.entries(localStorage)); await b.close();
let A = null; for (const [k, v] of ls) { let j; try { j = JSON.parse(v) } catch { continue } const a = Array.isArray(j) ? j : j && j.r; console.log("ZLS " + k + " " + v.length); if (Array.isArray(a) && a[0] && a[0].patas && a[0].stake !== undefined && (!A || a.length > A.length)) A = a }
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0 };
const ef = r => { if (!r.cuota) return null; const q = r.patas.filter(x => !x.nulo); if (q.length === r.patas.length) return r.cuota; if (!q.length) return 1; if (q.some(x => !x.cuota)) return null; return Math.min(r.cuota, q.reduce((a, x) => a * x.cuota, 1)) };
const cob = r => r.estado === "ganada" ? num(r.cobro) || (r.stake || 0) * (ef(r) || r.cuota || 0) : r.estado === "cashout" ? num(r.cobro) : r.estado === "anulada" ? r.stake || 0 : 0;
const sum = (n, l) => { const s = {}; for (const r of l) { const a = s[r.estado] = s[r.estado] || { n: 0, st: 0, cob: 0 }; a.n++; a.st += r.stake || 0; a.cob += Math.round(cob(r)) } console.log("ZSUM " + n + " " + l.length + " " + JSON.stringify(s)) };
if (A) { sum("navegador", A); for (const r of A.filter(r => r.estado === "ganada" || cob(r) > 60000)) console.log("ZG " + [r.id, r.estado, r.stake, r.cuota, "cobro", r.cobro, "calc", Math.round(cob(r)), "nulas", r.patas.filter(x => x.nulo).length + "/" + r.patas.length, r.sinCO || ""].join(" ")) }
const cfg = await (await fetch("https://raw.githubusercontent.com/28jhoanleon/ludoprops-robot/main/docs/config.js")).text(); const id = (cfg.match(/[0-9a-f]{32}/) || [])[0];
const g = await (await fetch(`https://gist.githubusercontent.com/28jhoanleon/${id}/raw/reg.json?x=${Date.now()}`)).json(); sum("gist", g.r);
if (A) { const m = new Map(g.r.map(r => [r.id, r])); let d = 0; for (const r of A) { const o = m.get(r.id); if (!o || o.estado !== r.estado || cob(o) !== cob(r)) { d++; console.log("ZDIF " + r.id + " stake " + r.stake + " @" + r.cuota + " | gist " + (o ? o.estado + " " + Math.round(cob(o)) : "no") + " → app " + r.estado + " " + Math.round(cob(r))) } } console.log("ZDIFS " + d) }
