// Agrega los avisos de minutos/lesión (ESPN) a la jornada ya guardada, sin volver a leer LudoProps.
import { LP, gistId, leer, escribir } from "./lib.mjs";
import { minutos } from "./minutos.mjs";
const id = await gistId(), d = await leer(id, "data.json");
if (!d || !d.r || !d.r.length) { console.log("No hay jornada guardada"); process.exit(0); }
const todo = await minutos(d.r), mx = {};
for (const [n, v] of Object.entries(todo)) if (LP.avisoMin({ mx: v })) mx[n] = v;
console.log("⚠️ Minutos/lesión:", Object.entries(mx).map(([n, v]) => n + " " + JSON.stringify(v)).join(" | ") || "nadie");
const R = LP.adjuntar(LP.expandir(d.r), { mx, sx: todo.__sx }), AN = LP.clasificar(R, "todas");
const antes = LP.clasificar(LP.expandir(d.r), "todas");
R.forEach((p, i) => { if (antes[i].k == "ok" && AN[i].k != "ok") console.log("Sale de ✅:", p.n, "(" + p.eq + ")", p.l, p.pk, "→", AN[i].no.join("; ")); });
d.mx = mx; d.sx = todo.__sx || {}; await escribir(id, { "data.json": d }); console.log("Guardado");
