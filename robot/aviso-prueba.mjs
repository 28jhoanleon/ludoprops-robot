// Manda al celular del dueño un aviso de prueba de la app de fútbol, para ver que el toque abra lo que anuncia (29/12)
import { gistId, leer, avisar } from "./lib.mjs";
// Un arquero exigido de verdad, el último de la lista: tiene que abrir Arqueros con ese jugador marcado
const FB = globalThis.FB, id = await gistId(), D = await leer(id, "futbol.json"), XI = await leer(id, "xi.json"); FB.aplicarXI(D, XI || {});
const l = ((FB.analizar(D, {}, {}) || {}).exig || { lista: [] }).lista.filter(x => Date.parse(x.p.hora) > Date.now() + 36e5).slice(0, 8), x = l[l.length - 1];
console.log("Prueba:", x ? await avisar("🧤 Prueba: tocame", `Tiene que abrir a ${x.j.n} (${x.p.eq[x.j.eq].n}) marcado`, `arq-exig-${x.p.id}.${x.j.id}`, "./futbol/", "futbol") : "no hay arqueros");
