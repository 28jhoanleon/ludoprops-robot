import { gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), N = (process.env.NOMBRES || "").toLowerCase().split(",");
const R = (globalThis.LP ? 0 : 0, d.r || d.data || []);
const all = Array.isArray(R) ? R : Object.values(R).flat();
for (const p of all) { const s = JSON.stringify(p); if (N.some(n => s.toLowerCase().includes(n)) && /1q|cuarto/i.test(s)) console.log("L", s.slice(0, 700)); }
console.log("keys", Object.keys(d).join(","));
