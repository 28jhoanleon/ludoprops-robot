// Solo mira el formato de los archivos en las versiones del gist. El registro de Actions es público: imprime cuentas, sin nombres ni contenidos.
import { gistId, PRIVADOS, COMUN } from "./lib.mjs";
const H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" }, A = "https://api.github.com/gists/";
const id = await gistId(), V = [];
for (let p = 1; p <= 300; p++) { const l = await COMUN.pedirJson(`${A}${id}/commits?per_page=100&page=${p}`, { headers: H }); V.push(...l.map(c => [c.version, c.committed_at])); if (l.length < 100) break; }
const N = +(process.env.MUESTRA || 80), paso = Math.max(1, Math.floor(V.length / N)); let n = 0, con = 0, vistos = 0, sinLeer = 0, ult = ""; const tipos = {};
for (let i = 0; i < V.length; i += paso) {
  const g = await COMUN.pedirJson(`${A}${id}/${V[i][0]}`, { headers: H }).catch(() => null); if (!g) continue; n++; let hay = 0;
  for (const [k, f] of Object.entries(g.files || {})) { if (!(PRIVADOS.has(k) || k === "tk.json")) continue; vistos++;
    let t = String(f.content || ""); if (f.truncated || !t) { const r = await COMUN.pedir(f.raw_url).catch(() => null); if (!r || !r.ok) { sinLeer++; continue; } t = await r.text(); } t = t.slice(0, 40); if (t.length < 5 || /^\{"cif":1/.test(t) || t === "{}") continue; hay = 1; tipos[k] = (tipos[k] || 0) + 1; }
  if (hay) { con++; if (V[i][1] > ult) ult = V[i][1]; }
}
console.log(`REVISION ${V.length}/${n}/${con}/${Object.keys(tipos).length}/${(V.at(-1) || [])[1] || "-"}/${ult || "-"}/${vistos}/${sinLeer}`);
const K = [...PRIVADOS, "tk.json"]; console.log("DET " + Object.entries(tipos).map(([k, v]) => K.indexOf(k) + ":" + v).join(" "));
