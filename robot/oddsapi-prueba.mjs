import zlib from "node:zlib"; import "../docs/futbol/registro.js"; import "../docs/futbol/logic.js"; const V = globalThis.FB; await import("../docs/futbol/logic-n.js"); const N = globalThis.FB; console.log("ZZ distinto", V !== N);
const G = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/", Z = {};
for (const d of ["futbol","foto-2026-12-26","auditoria"]) { const r = await fetch(G + d + ".json?t=" + Date.now()); if (!r.ok) { console.log("ZZ", d, r.status); continue } const tx = await r.text(), D = JSON.parse(tx); Z[d] = tx;
  continue; const c = {}; for (const p of D.partidos) for (const [k, f] of Object.entries(p.q || {})) for (const v of Object.values(f)) { const s = k.split("|")[0]; c[s] = c[s] || [0, 0]; if (v[0]) c[s][0]++; if (v[1]) c[s][1]++ }
  console.log("ZZ", d, "edad h", ((Date.now() - D.ts) / 36e5).toFixed(1), "oa", JSON.stringify(D.oa || null), "partidos", D.partidos.length, "con ml", D.partidos.filter(p => p.ml).length, "cuotas b365/betano", JSON.stringify(c), "ligas", [...new Set(D.partidos.map(p => p.liga + ":" + Object.keys(p.q || {}).length))].join(", ").slice(0, 700));
}
const C = JSON.stringify(await FBR.cifrarPara("BIUGW9CqjVYD8ZIHbbHY5+2wMophjekXfRwu8TWhjhi6GIDB6ZpeclNJuwIhQvRbrsBrmyv/cYFWeECDwS3mSis=", { z: zlib.gzipSync(JSON.stringify(Z)).toString("base64") })); for (let i = 0; i < C.length; i += 30000) console.log("CIF" + C.slice(i, i + 30000));

try { const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/", sb = await (await fetch(E + "scoreboard?dates=20261227")).json();
  for (const e of sb.events || []) { if (!/Coventry/.test(e.name)) continue; const s = await (await fetch(E + "summary?event=" + e.id)).json(), C = {}, c = s.header.competitions[0];
    console.log("ZL", e.id, c.status.type.detail, c.status.displayClock, c.competitors.map(x => x.team.displayName + " " + x.score).join(" - "));
    for (const r of s.rosters || []) for (const p of r.roster || []) { const v = Object.fromEntries((p.stats || []).map(x => [x.name, x.value])); if (p.starter || p.subbedIn) console.log("ZL", r.team.displayName, p.athlete.displayName, "tit", p.starter, "sale", !!p.subbedOut, "rem", v.totalShots, "arco", v.shotsOnTarget) }
    for (const k of s.commentary || []) if (/Attempt|Goal!|Substitution/.test(k.text)) console.log("ZL", (k.time || {}).displayValue, k.text.slice(0, 130)); } } catch (e) { console.log("ZL err", e.message) }
