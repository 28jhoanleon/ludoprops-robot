import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpush from "web-push";
import "../docs/futbol/logic.js";
import "../docs/futbol/registro.js"; // FBR: cifrado y lógica del registro

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Carga la misma lógica que usa la web (docs/logic.js deja todo en globalThis.LP)
new Function(fs.readFileSync(path.join(RAIZ, "docs", "logic.js"), "utf8"))();
export const LP = globalThis.LP;

const TOKEN = process.env.GIST_TOKEN;
const DESCRIPCION = "ludoprops-robot-datos";
const API = process.env.GH_API || "https://api.github.com";
// Fecha de vencimiento del GIST_TOKEN (GitHub la manda en cada respuesta) para avisar antes de que el robot deje de andar
export let TOKEN_VENCE = null;
const anotar = r => { try { const v = r.headers.get("github-authentication-token-expiration"); if (v) TOKEN_VENCE = v; } catch (e) { } return r; };
const H = () => ({ Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" });

export async function gistId() {
  if (process.env.GIST_ID) return process.env.GIST_ID;
  if (!TOKEN) throw new Error("Falta el secreto GIST_TOKEN");
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`${API}/gists?per_page=100&page=${page}`, { headers: H() });
    if (!r.ok) throw new Error("No pude listar gists: " + r.status);
    const l = await r.json();
    const g = l.find(x => x.description === DESCRIPCION);
    if (g) return g.id;
    if (l.length < 100) break;
  }
  const r = await fetch(`${API}/gists`, { method: "POST", headers: H(), body: JSON.stringify({ description: DESCRIPCION, public: false, files: { "state.json": { content: "{}" } } }) });
  if (!r.ok) throw new Error("No pude crear el gist: " + r.status);
  return (await r.json()).id;
}

/* ---------- Datos privados ----------
   El repo y el gist se pueden ver sin permiso, así que tus apuestas se guardan cifradas. La clave sale de VAPID_PRIVATE
   (secreto del repo), nunca se escribe en ningún lado. Sin ese secreto, leer un archivo cifrado da error (nunca lo pisa). */
export const PRIVADOS = new Set(["reg.json", "subs.json", "avance.json", "avisos-reg.json", "arq-base.json", "seg-cuotas.json", "tkc.json", "atk.json"]);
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
    for (let k = 0; ; k++) { const r = anotar(await fetch(`${API}/gists/${id}`, { headers: H() })); if (r.ok) return (await r.json()).files; if (await esperaLimite(r, k)) continue; throw new Error("No pude leer el gist: " + r.status); } })() };
  let files; try { files = await BAJADA.p; } catch (e) { BAJADA = null; throw e; }
  const f = files[nombre];
  if (!f) return null;
  let txt = f.content;
  if (f.truncated) { const r = await fetch(f.raw_url); if (!r.ok) throw new Error(`No pude leer ${nombre}: ${r.status}`); txt = await r.text(); }
  let j; try { j = JSON.parse(txt); } catch { if (PRIVADOS.has(nombre)) throw new Error(nombre + " ilegible: no sigo para no pisarlo"); return null; }
  return j && j.cif === 1 ? FBR.abrir(await llaveReg(), j) : j;
}

export async function escribir(id, archivos) {
  const files = {};
  for (const [k, v] of Object.entries(archivos)) files[k] = { content: JSON.stringify(PRIVADOS.has(k) ? { cif: 1, ...(await FBR.cerrar(await llaveReg(), v)) } : v) };
  // 409 = otro robot estaba escribiendo el gist en ese mismo momento: espero un poco y reintento
  for (let k = 0, l = 0; ; k++) {
    const r = await fetch(`${API}/gists/${id}`, { method: "PATCH", headers: H(), body: JSON.stringify({ files }) });
    if (r.ok) { BAJADA = null; return; }
    if (r.status === 409 && k < 4) { await new Promise(ok => setTimeout(ok, 2000 + Math.random() * 4000 * (k + 1))); continue; }
    if (await esperaLimite(r, l++)) { k--; continue; }
    throw new Error("No pude guardar en el gist: " + r.status + " " + (await r.text()).slice(0, 200));
  }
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
  const r = await fetch(`${API}/gists/${id}`, { method: "PATCH", headers: H(), body: JSON.stringify({ files }) });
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
export async function avisar(titulo, cuerpo, tag, url, canal) {
  let sub = process.env.PUSH_SUB;
  if (canal === "futbol") { try { if (!SUBS) SUBS = (await leer(await gistId(), "subs.json")) || {}; if (SUBS.futbol) sub = JSON.stringify(SUBS.futbol); } catch (e) { } }
  const pub = VAPID_PUB, priv = process.env.VAPID_PRIVATE;
  if (!sub || !pub || !priv) { console.log("(sin avisos configurados)", titulo, "|", cuerpo); return false; }
  webpush.setVapidDetails("https://28jhoanleon.github.io/ludoprops-robot/", pub, priv.trim());
  try {
    await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ titulo, cuerpo, tag: tag || titulo, url: url || undefined,
      // Enlace a otra página (Betano): formato declarativo de Apple (iOS 18.4+), el toque abre el enlace sin pasar por la app
      ...(/^https:/.test(url || "") ? { web_push: 8030, notification: { title: titulo, body: cuerpo, tag: tag || titulo, navigate: url } } : {}) }), { TTL: 3600 });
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
  const sb = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${fecha.replace(/-/g, "")}`)).json();
  const ev = sb.events || [], P = [];
  const listo = ev.length > 0 && ev.every(e => ((((e.competitions || [])[0] || {}).status || {}).type || {}).state === "post");
  if (!listo) return { listo, P, n: ev.length };
  for (const e of ev) {
    let su = {}; try { su = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`)).json(); } catch (x) { }
    for (const t of ((su.boxscore || {}).players || [])) { const st = (t.statistics || [])[0] || {}, L = st.labels || [], eq = TRI_ESPN[t.team.abbreviation] || t.team.abbreviation;
      for (const a of st.athletes || []) {
        if (a.didNotPlay || !a.stats || !a.stats.length) { P.push({ n: a.athlete.displayName, eq, dnp: 1 }); continue; }
        const g = k => a.stats[L.indexOf(k)], ma = k => (g(k) || "0-0").split("-").map(Number);
        const [fgm, fga] = ma("FG"), [f3m, f3a] = ma("3PT"), [ftm, fta] = ma("FT");
        const x = { n: a.athlete.displayName, eq, min: +g("MIN"), pts: +g("PTS"), reb: +g("REB"), ast: +g("AST"), stl: +g("STL"), blk: +g("BLK"), tov: +g("TO"), pf: +g("PF"), oreb: +g("OREB"), dreb: +g("DREB"), fgm, fga, fg3m: f3m, fg3a: f3a, ftm, fta };
        x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; x.fg2m = fgm - f3m; x.fg2a = fga - f3a;
        x.dd = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 2 ? 1 : 0; x.td = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 3 ? 1 : 0; P.push(x); } } }
  return { listo, P, n: ev.length };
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
export async function calibrar(id) { try { const a = await leer(id, "audit.json"); if (a && a.cal) Object.assign(LP.CAL, a.cal); } catch (e) { } }
