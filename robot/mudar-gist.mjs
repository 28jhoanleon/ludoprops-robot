// Pasa los datos a un gist nuevo, sin historial (el de ahora acumula miles de versiones).
//   PASO=copiar        crea el nuevo, copia todo (lo privado, cifrado), comprueba archivo por archivo y pasa a usarlo. El viejo queda como respaldo
//   PASO=borrar-viejo  borra el viejo con todo su historial (no se puede deshacer). Pide CONFIRMO=BORRAR
// Ojo: "Registro NBA" lee versiones viejas para auditar días anteriores. Antes de borrar conviene que el Registro esté al día.
import fs from "node:fs"; import { PRIVADOS, COMUN, llaveReg, guardarConfig } from "./lib.mjs";
const API = process.env.GH_API || "https://api.github.com", FBR = globalThis.FBR, D = "ludoprops-robot-datos", PASO = process.env.PASO || "copiar";
const H = { Authorization: "Bearer " + process.env.GIST_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const api = async (r, op = {}) => { const x = await COMUN.pedir(API + r, { headers: H, ms: 60000, ...op }); if (!x.ok) throw new Error(`GitHub ${x.status} en ${op.method || "GET"} ${r.split("?")[0].replace(/[0-9a-f]{20,}/, "…")}`); return x.status === 204 ? null : x.json(); };
const buscar = async d => { for (let p = 1; p <= 5; p++) { const l = await api(`/gists?per_page=100&page=${p}`), g = l.find(x => x.description === d); if (g) return g.id; if (l.length < 100) break; } return null; };
const texto = async f => { if (!f.truncated && f.content) return f.content; const r = await COMUN.pedir(f.raw_url, { ms: 60000 }); if (!r.ok) throw new Error("no pude leer un archivo: " + r.status); return r.text(); };
const cerrado = t => /^\{"cif":1/.test(t);
async function preparar(k, t) { if (!PRIVADOS.has(k) || cerrado(t)) return t; return JSON.stringify({ cif: 1, ...(await FBR.cerrar(await llaveReg(), JSON.parse(t))) }); }
async function pasar(viejo, nuevo, solo) { // de a tandas de 3 MB
  const F = (await api("/gists/" + viejo)).files, hechos = {}; let tanda = {}, peso = 0; const mandar = async () => { if (Object.keys(tanda).length) await api("/gists/" + nuevo, { method: "PATCH", body: JSON.stringify({ files: tanda }) }); tanda = {}; peso = 0; };
  for (const [k, f] of Object.entries(F)) { if (k === "tk.json") continue; /* el viejo de NBA: ya está en tkc.json */ const t = await texto(f); if (!t || solo && solo[k] === t) { if (solo) hechos[k] = t; continue; } hechos[k] = t; const c = await preparar(k, t); tanda[k] = { content: c }; peso += c.length; if (peso > 3e6) await mandar(); }
  await mandar(); return hechos;
}
if (PASO === "copiar") {
  const viejo = await buscar(D); if (!viejo) throw new Error("No encuentro el gist de datos"); if (await buscar(D + "-viejo")) throw new Error("Ya hay una mudanza hecha: falta borrar el viejo");
  await llaveReg(); // sin la llave no se puede cifrar: mejor cortar antes de empezar
  const nuevo = (await api("/gists", { method: "POST", body: JSON.stringify({ description: D + "-nuevo", public: false, files: { "inicio.json": { content: "{}" } } }) })).id;
  const v1 = await pasar(viejo, nuevo); await pasar(viejo, nuevo, v1); // la segunda pasada trae lo que cambió mientras copiaba
  const A = (await api("/gists/" + viejo)).files, B = (await api("/gists/" + nuevo)).files; let mal = 0, vista = 0;
  for (const k of Object.keys(A)) { if (k === "tk.json") continue; if (!B[k]) { if (await texto(A[k])) mal++; continue; } if (PRIVADOS.has(k)) { const t = await texto(B[k]); if (!cerrado(t) && t !== "{}") vista++; } }
  if (mal || vista) { await api("/gists/" + nuevo, { method: "DELETE" }); throw new Error(`La copia no quedó bien (${mal} faltan, ${vista} sin cifrar): la descarto y sigue todo como estaba`); }
  await api("/gists/" + viejo, { method: "PATCH", body: JSON.stringify({ description: D + "-viejo" }) }); await api("/gists/" + nuevo, { method: "PATCH", body: JSON.stringify({ description: D }) });
  await pasar(viejo, nuevo, v1).catch(e => console.log("Última pasada:", e.message)); // lo que algún robot escribió en el viejo justo antes del cambio
  if (!process.env.PRUEBA) { guardarConfig(nuevo); fs.writeFileSync("cloudflare/gist.js", fs.readFileSync("cloudflare/gist.js", "utf8").replace(/[0-9a-f]{32}/, nuevo)); }
  console.log(`✅ Copiados ${Object.keys(B).length} archivos. La app pasa a leer del gist nuevo cuando se publique. El viejo sigue como respaldo.`);
} else if (PASO === "borrar-viejo") {
  if (process.env.CONFIRMO !== "BORRAR") throw new Error('Falta escribir BORRAR para confirmar'); const viejo = await buscar(D + "-viejo"), hoy = await buscar(D); if (!viejo || !hoy || viejo === hoy) throw new Error("No hay un gist viejo para borrar");
  const F = (await api("/gists/" + hoy)).files; if (!F["futbol.json"] || !F["data.json"] || !F["reg.json"]) throw new Error("Al gist nuevo le faltan datos: no borro nada"); await api("/gists/" + viejo, { method: "DELETE" }); console.log("🗑️ Gist viejo borrado con todo su historial.");
} else throw new Error("Paso desconocido");
