// Vuelve data.json a la última versión buena del gist (con líneas), por si una corrida guardó vacío.
import { gistId, escribir } from "./lib.mjs";
const API = "https://api.github.com", TOKEN = process.env.GIST_TOKEN;
const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const id = await gistId();
const cm = await (await fetch(`${API}/gists/${id}/commits?per_page=100`, { headers: H })).json();
console.log("versiones:", cm.length);
for (const c of cm.slice(1)) {
  const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json();
  const f = g.files && g.files["data.json"]; if (!f) continue;
  let txt = f.content; if (f.truncated) txt = await (await fetch(f.raw_url, { headers: H })).text();
  let d; try { d = JSON.parse(txt); } catch { continue; }
  const n = (d.r || []).length;
  console.log(c.committed_at, d.fecha, n, "líneas");
  if (n >= 100) { await escribir(id, { "data.json": d }); console.log("✅ Restaurado data.json de", c.committed_at, "con", n, "líneas"); process.exit(0); }
}
console.log("No encontré una versión buena"); process.exit(1);
