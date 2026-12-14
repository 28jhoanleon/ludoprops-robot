import { LP, gistId, leer } from "./lib.mjs";
const d = await leer(await gistId(), "data.json"), R = LP.expandir(d.r);
console.log("KEYS", JSON.stringify(Object.keys(d)), "fecha", d.fecha);
const p = R.find(x => /randle/i.test(x.n) && LP.pkOf(x) == "pts") || R[0]; console.log("LINEA", JSON.stringify(p));
console.log("RAW", JSON.stringify(d.r[0]).slice(0, 900));
const f = Object.values(d.f || {})[0]; console.log("FICHA", JSON.stringify(f).slice(0, 1500));
