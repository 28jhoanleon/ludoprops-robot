import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpush from "web-push";
import "../docs/comun.js"; // COMUN: nombres, pedidos, cierre de patas (lo mismo que usan las dos apps)
import "../docs/futbol/logic.js";
import "../docs/futbol/registro.js"; // FBR: cifrado y lógica del registro

export const COMUN = globalThis.COMUN;
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Carga la misma lógica que usa la web (docs/logic.js deja todo en globalThis.LP)
new Function(fs.readFileSync(path.join(RAIZ, "docs", "logic.js"), "utf8"))();
export const LP = globalThis.LP;

const TOKEN = process.env.GIST_TOKEN;
const DESCRIPCION = "ludoprops-robot-datos";
const API = process.env.GH_API || "https://api.github.com";
// Fecha de vencimiento del GIST_TOKEN (GitHub la manda en cada respuesta) para avisar antes de que el robot deje de andar
export let TOKEN_VENCE = null;
const anotar = r => { try { const v = r.headers.get("github-authentication-token-expiration"); if (v) TOKEN_VENCE = v; } catch (e) { COMUN.anota("vencimiento del token", e); } return r; };
const H = () => ({ Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" });

export async function gistId() {
  if (process.env.GIST_ID) return process.env.GIST_ID;
  if (!TOKEN) throw new Error("Falta el secreto GIST_TOKEN");
  for (let page = 1; page <= 5; page++) {
    const r = await COMUN.pedir(`${API}/gists?per_page=100&page=${page}`, { headers: H() });
    if (!r.ok) throw new Error("No pude listar gists: " + r.status);
    const l = await r.json();
    const g = l.find(x => x.description === DESCRIPCION);
    if (g) return g.id;
    if (l.length < 100) break;
  }
  const r = await fetch(`${API}/gists`, { method: "POST", headers: H(), body: JSON.stringify({ description: DESCRIPCION, public: false, files: { "inicio.json": { content: "{}" } } }) });
  if (!r.ok) throw new Error("No pude crear el gist: " + r.status);
  return (await r.json()).id;
}

/* ---------- Datos privados ----------
   El repo y el gist se pueden ver sin permiso, así que tus apuestas se guardan cifradas. La clave sale de VAPID_PRIVATE
   (secreto del repo), nunca se escribe en ningún lado. Sin ese secreto, leer un archivo cifrado da error (nunca lo pisa). */
export const PRIVADOS = new Set(["reg.json", "subs.json", "avance.json", "avisos-reg.json", "arq-base.json", "seg-cuotas.json", "tkc.json", "atk.json", "state.json", "entretiempo.json"]);
const FBR = globalThis.FBR;
let LLAVE = null;
export const llaveReg = () => { const v = (process.env.VAPID_PRIVATE || "").trim(); if (!v) throw new Error("Falta VAPID_PRIVATE para abrir los datos privados"); return LLAVE = LLAVE || FBR.hkdf(FBR.de64(v), "registro-v1"); };
// Clave privada del robot en formato JWK (la pública es la misma de los avisos): abre lo que mandan los dispositivos
export const jwkRobot = () => FBR.jwkDe(VAPID_PUB, process.env.VAPID_PRIVATE || "");
// Detalle que no puede quedar en los registros públicos de GitHub: solo se muestra corriendo en una compu
export const priv = (...a) => { if (!process.env.CI) console.log(...a); };

// GitHub limita los pedidos por hora: si avisa que se agotó (403/429), espero y reintento en vez de perder el cambio
const esperaLimite = async (r, k) => { if (r.status !== 429 && !(r.status === 403 && (r.headers.get("x-ratelimit-remaining") === "0" || r.headers.get("retry-after")))) return false; if (k >= 3) return false;
  const s = Math.min(75, +(r.headers.get("retry-after") || 0) || 25 * (k + 1)); console.log(`GitHub pidió esperar (límite de pedidos): ${s} s`); await new Promise(ok => setTimeout(ok, s * 1000)); return true; };
// Una bajada del gist trae todos los archivos: la comparto entre lecturas seguidas (antes cada archivo era un pedido)
let BAJADA = null;
export async function leer(id, nombre, fresco) {
  if (fresco || !BAJADA || BAJADA.id !== id || Date.now() - BAJADA.t > 8000) BAJADA = { id, t: Date.now(), p: (async () => {
    for (let k = 0; ; k++) { const r = anotar(await COMUN.pedir(`${API}/gists/${id}`, { headers: H(), ms: 30000 })); if (r.ok) return (await r.json()).files; if (await esperaLimite(r, k)) continue; throw new Error("No pude leer el gist: " + r.status); } })() };
  let files; try { files = await BAJADA.p; } catch (e) { BAJADA = null; throw e; }
  const f = files[nombre];
  if (!f) return null;
  let txt = f.content;
  if (f.truncated) { const r = await COMUN.pedir(f.raw_url, { ms: 30000 }); if (!r.ok) throw new Error(`No pude leer ${nombre}: ${r.status}`); txt = await r.text(); }
  let j; try { j = JSON.parse(txt); } catch { if (PRIVADOS.has(nombre)) throw new Error(nombre + " ilegible: no sigo para no pisarlo"); return null; }
  return j && j.cif === 1 ? FBR.abrir(await llaveReg(), j) : j;
}

export async function escribir(id, archivos) {
  const files = {};
  for (const [k, v] of Object.entries(archivos)) files[k] = { content: JSON.stringify(PRIVADOS.has(k) ? { cif: 1, ...(await FBR.cerrar(await llaveReg(), v)) } : v) };
  // 409 = otro robot estaba escribiendo el gist en ese mismo momento: espero un poco y reintento
  for (let k = 0, l = 0; ; k++) {
    const r = await COMUN.pedir(`${API}/gists/${id}`, { method: "PATCH", headers: H(), body: JSON.stringify({ files }), ms: 40000 });
    if (r.ok) { BAJADA = null; return; }
    if (r.status === 409 && k < 4) { await new Promise(ok => setTimeout(ok, 2000 + Math.random() * 4000 * (k + 1))); continue; }
    if (await esperaLimite(r, l++)) { k--; continue; }
    throw new Error("No pude guardar en el gist: " + r.status + " " + (await r.text()).slice(0, 200));
  }
}

/* Pasa al formato cifrado los archivos privados que todavía no lo estén. Devuelve cuántos */
export async function cifrarViejos(id) {
  const r = await COMUN.pedir(`${API}/gists/${id}`, { headers: H(), ms: 30000 }); if (!r.ok) throw new Error("No pude leer el gist: " + r.status);
  const F = (await r.json()).files || {}, todo = {};
  for (const k of [...PRIVADOS, "tk.json"]) { const f = F[k]; if (!f) continue; const t = f.truncated ? await (await COMUN.pedir(f.raw_url)).text() : f.content; let j; try { j = JSON.parse(t); } catch (e) { continue; }
    if (!j || j.cif === 1 || !Object.keys(j).length) continue; if (k === "tk.json") { if (F["tkc.json"]) todo[k] = null; continue; } todo[k] = j; } // tk.json: el viejo de NBA; ya vive cifrado en tkc.json
  const n = Object.keys(todo).length; if (!n) return 0;
  if (todo["tk.json"] === null) { delete todo["tk.json"]; await borrar(id, ["tk.json"]); } if (Object.keys(todo).length) await escribir(id, todo); return n;
}

// Cambia el registro sin pisar a otro que esté guardando a la vez: aplica, guarda, vuelve a leer y comprueba que lo suyo quedó.
// `aplicar(R)` devuelve los ids tocados (o borrados) y tiene que poder repetirse.
export async function cambiarReg(id, aplicar) {
  for (let v = 0; v < 6; v++) {
    const R = (await leer(id, "reg.json", true)) || { r: {}, del: {} }; R.r = R.r || {}; R.del = R.del || {};
    const ids = [...new Set(await aplicar(R))]; if (!ids.length) return 0;
    for (const [k, t] of Object.entries(R.del)) if (Date.now() - t > 30 * 86400e3) delete R.del[k];
    R.ts = Date.now(); await escribir(id, { "reg.json": R });
    await new Promise(ok => setTimeout(ok, 3500 + Math.random() * 2500));
    const Q = await leer(id, "reg.json", true), falta = ids.filter(i => R.del[i] ? !(Q.del || {})[i] : !(Q.r || {})[i] || (Q.r[i].mod || 0) < (R.r[i].mod || 0));
    if (!falta.length) return ids.length;
    console.log(`Otro dispositivo guardó a la vez: repito ${falta.length} cambio(s).`);
  }
  throw new Error("No pude dejar guardado el registro después de 6 intentos");
}

// Borra archivos del gist (PATCH con el archivo en null)
export async function borrar(id, nombres) {
  if (!nombres.length) return;
  BAJADA = null;
  const files = Object.fromEntries(nombres.map(n => [n, null]));
  const r = await COMUN.pedir(`${API}/gists/${id}`, { method: "PATCH", headers: H(), body: JSON.stringify({ files }) });
  if (!r.ok) throw new Error("No pude borrar del gist: " + r.status);
}

// Escribe docs/config.js con el código del gist y la clave pública de avisos (la web lo lee solo)
export function guardarConfig(id) {
  const archivo = path.join(RAIZ, "docs", "config.js");
  const vapid = VAPID_PUB;
  const nuevo = `window.LP_CONFIG=${JSON.stringify({ gist: id, vapid, user: process.env.GITHUB_REPOSITORY_OWNER || "28jhoanleon" })};\n`;
  const viejo = fs.existsSync(archivo) ? fs.readFileSync(archivo, "utf8") : "";
  if (viejo !== nuevo) { fs.writeFileSync(archivo, nuevo); return true; }
  return false;
}

// canal "futbol": usa la suscripción de la app de fútbol (subs.json del gist, la carga la web) para que el aviso
// salga con el ícono y el nombre de Props Fútbol; si todavía no está, cae en la de NBA.
let SUBS = null;
// Betano o bet365: el enlace tal cual. Avisos de fútbol: la app con la etiqueta, para que abra lo que anuncia (irAviso, en docs/futbol/app.js)
export const destino = (tag, url, canal) => /^https:/.test(url || "") ? url : canal === "futbol" ? "https://28jhoanleon.github.io/ludoprops-robot/futbol/" + (tag ? "?ir=" + encodeURIComponent(tag) : "") : null;
export async function avisar(titulo, cuerpo, tag, url, canal) {
  let sub = process.env.PUSH_SUB;
  if (canal === "futbol") { try { if (!SUBS) SUBS = (await leer(await gistId(), "subs.json")) || {}; if (SUBS.futbol) sub = JSON.stringify(SUBS.futbol); } catch (e) { console.log("Suscripción de fútbol:", e.message); } }
  const pub = VAPID_PUB, priv = process.env.VAPID_PRIVATE;
  // Destino del toque. El iPhone no le cuenta a la app qué aviso tocaste si la tenías abierta de fondo (WebKit 268797): va en el aviso mismo, en el formato declarativo de Apple (iOS 18.4+)
  const va = destino(tag, url, canal);
  if (!sub || !pub || !priv) { console.log("(sin avisos configurados)", titulo, "|", cuerpo); return false; }
  webpush.setVapidDetails("https://28jhoanleon.github.io/ludoprops-robot/", pub, priv.trim());
  try {
    await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ titulo, cuerpo, tag: tag || titulo, url: url || undefined,
      ...(va ? { web_push: 8030, notification: { title: titulo, body: cuerpo, tag: tag || titulo, navigate: va } } : {}) }), { TTL: 3600 });
    console.log("Aviso enviado:", titulo);
    return true;
  } catch (e) { console.log("No se pudo avisar:", e.statusCode || e.message, String(e.body || "").slice(0, 200)); return false; }
}

export async function navegador() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.CHROME_PATH || undefined });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 }, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"
  });
  return { browser, page: await ctx.newPage() };
}

export const VAPID_PUB = process.env.VAPID_PUBLIC || "BOU1l0fiMHo-FQeHf91_WCodcTzI_9xONhpfiPsy7Jh-F_JcA-DLw4YmWvw-wsvrs0ApHKP2muq8TulIdhzThhE";
export const URL_LP = process.env.LP_URL || "https://ludoprops.com/";

// Box scores finales de una fecha (AAAA-MM-DD) desde ESPN. listo = todos los partidos terminados.
const TRI_ESPN = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
export async function finalesESPN(fecha) {
  const sb = await COMUN.pedirJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${fecha.replace(/-/g, "")}`);
  const ev = sb.events || [], P = [], sin = [];
  let listo = ev.length > 0 && ev.every(e => ((((e.competitions || [])[0] || {}).status || {}).type || {}).state === "post");
  if (!listo) return { listo, P, n: ev.length };
  for (const e of ev) {
    let su = {}; try { su = await COMUN.pedirJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`); } catch (x) { console.log("ESPN, planilla " + e.id + ":", x.message); }
    // Una planilla que falta o viene vacía deja el día sin cerrar: se reintenta en la próxima vuelta
    if (((su.boxscore || {}).players || []).filter(t => (((t.statistics || [])[0] || {}).athletes || []).some(a => a.stats && a.stats.length)).length < 2) { listo = false; sin.push(e.id); continue; }
    for (const t of ((su.boxscore || {}).players || [])) { const st = (t.statistics || [])[0] || {}, L = st.labels || [], eq = TRI_ESPN[t.team.abbreviation] || t.team.abbreviation;
      for (const a of st.athletes || []) {
        if (a.didNotPlay || !a.stats || !a.stats.length) { P.push({ n: a.athlete.displayName, eq, dnp: 1 }); continue; }
        const g = k => a.stats[L.indexOf(k)], ma = k => (g(k) || "0-0").split("-").map(Number);
        const [fgm, fga] = ma("FG"), [f3m, f3a] = ma("3PT"), [ftm, fta] = ma("FT");
        const x = { n: a.athlete.displayName, eq, min: +g("MIN"), pts: +g("PTS"), reb: +g("REB"), ast: +g("AST"), stl: +g("STL"), blk: +g("BLK"), tov: +g("TO"), pf: +g("PF"), oreb: +g("OREB"), dreb: +g("DREB"), fgm, fga, fg3m: f3m, fg3a: f3a, ftm, fta };
        x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; x.fg2m = fgm - f3m; x.fg2a = fga - f3a;
        x.dd = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 2 ? 1 : 0; x.td = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 3 ? 1 : 0; P.push(x); } } }
  return { listo, P, n: ev.length, sin };
}

/* 🎟️ Tickets de NBA: viven cifrados en tkc.json (antes estaban a la vista en tk.json). `aplicar(T)` devuelve los ids tocados y se puede
   repetir: guarda, vuelve a leer y comprueba que lo suyo quedó, por si otro robot escribió a la vez. */
export async function leerTk(id, fresco) {
  const T = (await leer(id, "tkc.json", fresco)) || (await leer(id, "tk.json")) || {}; T.t = T.t || {}; T.del = T.del || {}; return T;
}
export async function cambiarTk(id, aplicar) {
  for (let v = 0; v < 6; v++) {
    const T = await leerTk(id, true), ids = [...new Set(await aplicar(T))]; if (!ids.length) return 0;
    for (const [k, t] of Object.entries(T.del)) if (Date.now() - t > 30 * 86400e3) delete T.del[k]; // borrados de hace más de 30 días
    const lim = new Date(Date.now() - 120 * 86400e3).toISOString().slice(0, 10); for (const [k, t] of Object.entries(T.t)) if ((t.fecha || "") < lim) delete T.t[k];
    T.ts = Date.now(); const queda = Object.fromEntries(ids.map(i => [i, T.t[i] ? LP.canonTk(T.t[i]) : null]));
    await escribir(id, { "tkc.json": T }); await new Promise(ok => setTimeout(ok, 1500 + Math.random() * 1500));
    const N = await leerTk(id, true); if (ids.every(i => (N.t[i] ? LP.canonTk(N.t[i]) : null) === queda[i])) return ids.length;
    console.log("Otro robot guardó tickets a la vez: reintento.");
  }
  throw new Error("No pude guardar los tickets: demasiados cambios a la vez");
}

// ⚙️ Aplica la calibración del Registro (audit.json) a la probabilidad de la app
export async function calibrar(id) { try { const a = await leer(id, "audit.json"); if (a && a.cal) Object.assign(LP.CAL, a.cal); } catch (e) { console.log("Calibración no disponible:", e.message); } }
