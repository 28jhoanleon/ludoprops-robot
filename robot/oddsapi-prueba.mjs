import zlib from "node:zlib"; import "../docs/futbol/registro.js"; import "../docs/futbol/logic.js"; const V = globalThis.FB; await import("../docs/futbol/logic-n.js"); const N = globalThis.FB; console.log("ZZ distinto", V !== N);
const G = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/", Z = {};
const H = { "user-agent": "x", ...(process.env.GITHUB_TOKEN ? { authorization: "Bearer " + process.env.GITHUB_TOKEN } : {}) }; const ult = {}; let pg = 1, vis = 0;
for (; pg <= 400; pg++) { const r = await fetch("https://api.github.com/gists/6fec33d0d75a97cfdf4649cd2ea7a11c/commits?per_page=100&page=" + pg, { headers: H }); if (!r.ok) { console.log("ZZ pag", pg, r.status, r.headers.get("x-ratelimit-remaining")); break } const L = await r.json(); if (!L.length) break; vis += L.length;
  for (const c of L) { const d = new Date(new Date(c.committed_at) - 3 * 36e5).toISOString().slice(0, 10); (ult[d] = ult[d] || []).push([c.committed_at, c.version]) } }
console.log("ZZ versiones", vis, "paginas", pg, Object.keys(ult).sort().map(d => d + ":" + ult[d].length).join(" "));
const U = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/";
for (const d of Object.keys(ult).sort()) { if (d >= "2026-12-24") continue; const v = ult[d][0][1]; for (const f of ["foto-" + d]) { const r = await fetch(U + v + "/" + f + ".json"); console.log("ZZ", d, ult[d][0][0], f, r.status); if (r.ok) Z[f] = await r.text() } }
const C = JSON.stringify(await FBR.cifrarPara("BIUGW9CqjVYD8ZIHbbHY5+2wMophjekXfRwu8TWhjhi6GIDB6ZpeclNJuwIhQvRbrsBrmyv/cYFWeECDwS3mSis=", { z: zlib.gzipSync(JSON.stringify(Z)).toString("base64") })); for (let i = 0; i < C.length; i += 30000) console.log("CIF" + C.slice(i, i + 30000));
