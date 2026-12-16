// El ticket de Stake del 13/12 tiene patas del 12/12: les pongo su fecha y las desanulo
import { gistId, leer, escribir } from "./lib.mjs";
const id = await gistId(), T = await leer(id, "tk.json"), t = T.t["mxmz59p5"];
if (t) { t.patas.forEach(p => { if (p.anul && ["Cedric Coward", "Cam Spencer", "Draymond Green", "LeBron James", "Tristan da Silva", "Karl-Anthony Towns"].includes(p.n)) { delete p.anul; delete p.dnp; p.f = "2026-12-12"; } }); t.mod = Date.now(); }
T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("ok", JSON.stringify(t && t.patas));
