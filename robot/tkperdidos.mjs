// Busca tickets que existieron en versiones anteriores de tk.json y ya no están. Con FIX=1 los restaura.
import { gistId, leer, escribir } from "./lib.mjs";
const API = "https://api.github.com", H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const id = await gistId(), T = (await leer(id, "tk.json")) || { t: {} };
const cur = T.t || {};
const res = t => `${t.id} ${t.fecha} ${t.casa} @${t.cuota} $${t.monto} ${t.aj ? "AJENO " : ""}${(t.patas || []).map(p => p.n.split(" ").pop() + " " + p.pk + " " + p.l + (p.res ? "[" + p.res + "]" : "")).join(" | ")}`;
console.log("ACTUAL:", Object.keys(cur).length, "tickets"); for (const t of Object.values(cur)) if (t.fecha >= "2026-12-14") console.log("  ", res(t));
if (T.del) console.log("del:", JSON.stringify(T.del).slice(0, 500));
const perd = {}; let vistos = 0, prevN = null;
for (let pg = 1; pg <= 4; pg++) {
  const cm = await (await fetch(`${API}/gists/${id}/commits?per_page=100&page=${pg}`, { headers: H })).json();
  if (!cm.length) break;
  for (const c of cm) {
    if (new Date(c.committed_at) < new Date("2026-12-15T00:00:00Z")) { pg = 99; break; }
    const g = await (await fetch(`${API}/gists/${id}/${c.version}`, { headers: H })).json();
    const f = g.files && g.files["tk.json"]; if (!f) continue;
    let txt = f.content; if (f.truncated) txt = await (await fetch(f.raw_url, { headers: H })).text();
    let d; try { d = JSON.parse(txt); } catch { continue; } vistos++;
    const n = Object.keys(d.t || {}).length; if (n !== prevN) { console.log(c.committed_at, "tickets:", n); prevN = n; }
    for (const [k, t] of Object.entries(d.t || {})) if (!cur[k] && !perd[k]) perd[k] = { t, at: c.committed_at };
  }
}
console.log("versiones revisadas:", vistos, "| perdidos:", Object.keys(perd).length);
for (const { t, at } of Object.values(perd)) console.log("  ✗", at, res(t));
if (process.env.FIX === "1" && Object.keys(perd).length) {
  const T2 = (await leer(id, "tk.json")) || { t: {} };
  for (const [k, { t }] of Object.entries(perd)) { t.mod = Date.now() + 60000; T2.t[k] = t; if (T2.del) { if (Array.isArray(T2.del)) T2.del = T2.del.filter(x => x !== k); else delete T2.del[k]; } }
  T2.ts = Date.now(); await escribir(id, { "tk.json": T2 }); console.log("✅ Restaurados", Object.keys(perd).length);
}
