import zlib from "node:zlib"; import "../docs/futbol/registro.js"; import "../docs/futbol/logic.js"; const V = globalThis.FB; await import("../docs/futbol/logic-n.js"); const N = globalThis.FB; console.log("ZZ distinto", V !== N);
const G = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/", Z = {};
for (const d of ["futbol","xi","xi-ig"]) { const r = await fetch(G + d + ".json?t=" + Date.now()); console.log("ZZ", d, r.status); if (r.ok) Z[d] = await r.text() }
const C = JSON.stringify(await FBR.cifrarPara("BIUGW9CqjVYD8ZIHbbHY5+2wMophjekXfRwu8TWhjhi6GIDB6ZpeclNJuwIhQvRbrsBrmyv/cYFWeECDwS3mSis=", { z: zlib.gzipSync(JSON.stringify(Z)).toString("base64") })); for (let i = 0; i < C.length; i += 30000) console.log("CIF" + C.slice(i, i + 30000));

try { const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/", sb = await (await fetch(E + "scoreboard?dates=20261227")).json();
  for (const e of sb.events || []) { if (!/Forest|Arsenal/.test(e.name)) continue; const s = await (await fetch(E + "summary?event=" + e.id)).json(), C = {}, c = s.header.competitions[0];
    console.log("ZL", e.id, c.status.type.detail, c.status.displayClock, c.competitors.map(x => x.team.displayName + " " + x.score).join(" - "));
    for (const r of s.rosters || []) for (const p of r.roster || []) { const v = Object.fromEntries((p.stats || []).map(x => [x.name, x.value])); if (p.starter || p.subbedIn) console.log("ZL", r.team.displayName, p.athlete.displayName, "tit", p.starter, "sale", !!p.subbedOut, "rem", v.totalShots, "arco", v.shotsOnTarget) }
    for (const k of s.commentary || []) if (/Attempt|Goal!|Substitution/.test(k.text)) console.log("ZL", (k.time || {}).displayValue, k.text.slice(0, 130)); } } catch (e) { console.log("ZL err", e.message) }
