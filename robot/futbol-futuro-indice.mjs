// Índice de los archivos de Próximos días (futuro.json) y limpieza de los días que ya pasaron
import { gistId, escribir, borrar } from "./lib.mjs";
const API = process.env.GH_API || "https://api.github.com";
const id = await gistId();
const g = await (await fetch(`${API}/gists/${id}`, { headers: { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json" } })).json();
const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const arch = Object.keys(g.files || {}).filter(f => /^futuro-\d{4}-\d\d-\d\d\.json$/.test(f));
const viejos = arch.filter(f => f.slice(7, 17) <= hoy), vivos = arch.filter(f => f.slice(7, 17) > hoy).sort();
const I = { ts: Date.now(), dias: vivos.map(f => ({ fecha: f.slice(7, 17), kb: Math.round((g.files[f].size || 0) / 1024) })) };
await escribir(id, { "futuro.json": I });
if (viejos.length) await borrar(id, viejos);
console.log(`Próximos días: ${vivos.map(f => f.slice(7, 17)).join(", ") || "ninguno"}${viejos.length ? ` · borré ${viejos.length} viejos` : ""}`);
