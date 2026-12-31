// Pone el número de versión solo, al publicar (lo llama pruebas.yml sobre la copia que se sube). En el repo siempre queda en 0: no hay que tocarlo a mano nunca.
// Forma: 20261231z0512 (hora de Argentina). La «z» lo deja por delante de las versiones puestas a mano ese mismo día (20261231d), que se comparan como texto.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
export const nueva = (ms = Date.now()) => { const t = new Date(ms - 108e5).toISOString(); return t.slice(0, 10).replace(/-/g, "") + "z" + t.slice(11, 16).replace(":", ""); };
export function sellar(dir, v) {
  let n = 0; const anda = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { anda(p); continue; }
    if (!/\.(html|css)$/.test(f.name) && p !== path.join(dir, "futbol/app.js") && p !== path.join(dir, "futbol/version.json")) continue;
    const a = fs.readFileSync(p, "utf8"), b = /\.(html|css)$/.test(f.name) ? a.replace(/\?v=\w+/g, "?v=" + v) : /json$/.test(f.name) ? JSON.stringify({ v }) : a.replace(/const VER = "\w+"/, `const VER = "${v}"`);
    if (a !== b) { fs.writeFileSync(p, b); n++; } } }; anda(dir);
  const A = fs.readFileSync(path.join(dir, "index.html"), "utf8"), F = fs.readFileSync(path.join(dir, "futbol/app.js"), "utf8"); if (!A.includes(`app.js?v=${v}"`) || !F.includes(`const VER = "${v}"`)) throw new Error("No quedó puesta la versión " + v); // antes de publicar algo que los celulares no van a bajar, corta
  return n;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const v = nueva(); console.log(`Versión ${v} en ${sellar(process.argv[2] || "docs", v)} archivos.`); }
