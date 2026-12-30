// Vuelca (comprimido) el minuto a minuto de ESPN ya guardado: es información pública. Sirve para hacer mediciones afuera.
import { gzipSync } from "node:zlib"; import { gistId, leer } from "./lib.mjs";
const id = await gistId(), o = {}; for (let d = Date.parse("2026-12-08T00:00:00Z"); d < Date.now() - 864e5; d += 864e5) { const f = new Date(d).toISOString().slice(0, 10), r = await leer(id, `ritmo-${f}.json`).catch(() => null); o[f] = r && r.ev ? Object.values(r.ev).filter(v => v.t) : []; console.log(f, o[f].length); }
const RES = ((await leer(id, "res.json")) || {}).p || {}; console.log("resultados guardados:", Object.keys(RES).length);
const b = gzipSync(JSON.stringify(o).replace(/"(\d+)"/g, '"$1"'), { level: 9 }).toString("base64"); console.log("tamaño", b.length); for (let i = 0; i < b.length; i += 9000) console.log("RIT " + b.slice(i, i + 9000));
