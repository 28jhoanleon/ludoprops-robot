// Sincroniza los tickets de NBA entre dispositivos. La web manda los cambios cifrados: {up:[tickets], del:[ids]}.
// Se mezclan en tkc.json (cifrado) con LP.unirTk: manda la última edición tuya y los resultados se suman pata por pata.
// {ver:1, para:clavePública} devuelve los tickets cifrados para quien los pide (en el registro de GitHub solo se ve texto ilegible).
import { LP, gistId, leer, borrar, leerTk, cambiarTk, jwkRobot, escribir } from "./lib.mjs";
const FBR = globalThis.FBR;
let C; try { C = JSON.parse(process.env.CAMBIOS || "{}"); } catch { console.log("CAMBIOS inválido"); process.exit(0); }
if (C.e && C.d) { try { C = await FBR.abrirMio(jwkRobot(), C); } catch (e) { console.log("No pude abrir el mensaje:", e.message); process.exit(1); } }
const id = await gistId();
// Pasaje único: de tk.json (a la vista) a tkc.json (cifrado)
if (await leer(id, "tk.json")) {
  if (!(await leer(id, "tkc.json"))) { const T = await leerTk(id); await escribir(id, { "tkc.json": T }); console.log("Tickets pasados al archivo cifrado."); }
  const N = await leer(id, "tkc.json", true); if (N && N.t) { await borrar(id, ["tk.json"]); console.log("Borré el archivo sin cifrar."); }
}
// {solo:[{f, k, ab, e}]}: si la línea del "under de uno solo" estaba abierta (1) o cerrada (0). Son datos públicos, van a solos.json
if (Array.isArray(C.solo) && C.solo.length) { const { vacio, poda } = await import("./solos.mjs"), D = vacio(await leer(id, "solos.json", true)); let m = 0;
  for (const x of C.solo.slice(0, 40)) { if (!/^\d{4}-\d\d-\d\d$/.test(x.f) || !/^(\d+\|[cr]|[a-z0-9-]{3,50}\|v)$/.test(x.k)) continue; const d = D.d[x.f] = D.d[x.f] || {}; if (!d[x.k] && x.e && Array.isArray(x.e.L) && JSON.stringify(x.e).length < 900) d[x.k] = x.e; if (x.ab === 1 || x.ab === 0) D.ab[x.f + "|" + x.k] = x.ab; m++; }
  if (m) await escribir(id, { "solos.json": poda(D) }); }
const n = await cambiarTk(id, T => {
  const tocados = [];
  for (const x of C.up || []) {
    if (!x || !x.id || !Array.isArray(x.patas)) continue;
    if (T.del[x.id] && (x.mod || 0) <= T.del[x.id]) continue; // borrado después de esta versión
    const v = T.t[x.id], u = v ? LP.unirTk(v, x) : x; // si empatan, manda lo guardado
    if (v && LP.canonTk(u) === LP.canonTk(v)) continue;
    delete T.del[x.id]; T.t[x.id] = u; tocados.push(x.id);
  }
  // {marcar:[{si:{casa,cuota,...},pon:{...}}]}: cambia un dato de los tickets que coinciden, sin conocer su id
  for (const m of C.marcar || []) for (const t of Object.values(T.t)) if (m.si && Object.keys(m.si).length && Object.entries(m.si).every(([k, v]) => t[k] === v)) { Object.assign(t, m.pon, { mod: Date.now() }); tocados.push(t.id); }
  // {ofe:[{si:{casa,cuota,...},o:{t,v,ch?,...}}]}: suma una oferta de cash out al ticket que coincide, sin pisar las que ya tenía
  for (const m of C.ofe || []) for (const t of Object.values(T.t)) if (m.si && Object.keys(m.si).length && Object.entries(m.si).every(([k, v]) => t[k] === v)) { const L = globalThis.COMUN.sumaOf(t.of, { p: Math.round(t.monto * t.cuota) || null, ...m.o }); if (L) { t.of = L; t.mod = Date.now(); tocados.push(t.id); } }
  for (const d of C.del || []) if (!T.del[d] || T.t[d]) { T.del[d] = Date.now(); delete T.t[d]; tocados.push(d); }
  return tocados;
});
console.log(n ? `Tickets: ${n} cambios guardados.` : "Sin cambios.");
if (C.ver && C.para) console.log("CIFRADO " + JSON.stringify(await FBR.cifrarPara(C.para, await leerTk(id, true))));
