import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), c = {};
LP.expandir(d.r).forEach(p => { const k = String(p.mn || "(vacío)").replace(/\d+/g, "#"); c[k] = (c[k] || 0) + 1; });
console.log("fecha", d.fecha, "leído", new Date(d.ts).toISOString()); Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, v]) => console.log("MN", v, k));
