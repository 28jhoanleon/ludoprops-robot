import fs from "node:fs";
// Sonda: datos que usa la tarjeta para un jugador (por nombre)
import { gistId, leer } from "./lib.mjs";
const id = await gistId(), Q = (process.env.Q || "").toLowerCase();
const idx = await leer(id, "jug-idx.json");
const pids = Object.entries(idx).filter(([, v]) => String(v[0]).toLowerCase().includes(Q));
console.log("IDX", JSON.stringify(pids));
for (const [pid] of pids.slice(0, 2)) {
  const k = Math.abs([...pid].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16, hx = k.toString(16);
  const J = await leer(id, `jug-${hx}.json`); const r = J && J[pid];
  console.log("JUG", pid, JSON.stringify(r).slice(0, 1500));
  for (const t of ["1", "0"]) {
    const d = await fetch(`https://campers-tarjeta.28jhoanleon.workers.dev/d?pid=${pid}&s=remates&L=3.5&t=${t}`).then(x => x.json()).catch(e => ({ e: e.message }));
    console.log("CARD t=" + t, d.modo, (d.g || []).map(o => o.v + (o.tit === false ? "s" : "")).join(" "));
    const r = await fetch(`https://campers-tarjeta.28jhoanleon.workers.dev/t.png?pid=${pid}&s=remates&L=3.5&t=${t}&v=${Date.now()}`);
    const buf = Buffer.from(await r.arrayBuffer()); console.log("PNG t=" + t, r.status, r.headers.get("content-type"), buf.length);
    if (t === "1" && r.ok) console.log("B64 " + buf.toString("base64"));
  }
}
