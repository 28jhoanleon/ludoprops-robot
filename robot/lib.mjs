import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpush from "web-push";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Carga la misma lógica que usa la web (docs/logic.js deja todo en globalThis.LP)
new Function(fs.readFileSync(path.join(RAIZ, "docs", "logic.js"), "utf8"))();
export const LP = globalThis.LP;

const TOKEN = process.env.GIST_TOKEN;
const DESCRIPCION = "ludoprops-robot-datos";
const API = process.env.GH_API || "https://api.github.com";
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

export async function leer(id, nombre) {
  const r = await fetch(`${API}/gists/${id}`, { headers: H() });
  if (!r.ok) throw new Error("No pude leer el gist: " + r.status);
  const f = (await r.json()).files[nombre];
  if (!f) return null;
  let txt = f.content;
  if (f.truncated) txt = await (await fetch(f.raw_url)).text();
  try { return JSON.parse(txt); } catch { return null; }
}

export async function escribir(id, archivos) {
  const files = {};
  for (const [k, v] of Object.entries(archivos)) files[k] = { content: JSON.stringify(v) };
  const r = await fetch(`${API}/gists/${id}`, { method: "PATCH", headers: H(), body: JSON.stringify({ files }) });
  if (!r.ok) throw new Error("No pude guardar en el gist: " + r.status + " " + (await r.text()).slice(0, 200));
}

// Borra archivos del gist (PATCH con el archivo en null)
export async function borrar(id, nombres) {
  if (!nombres.length) return;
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
    await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ titulo, cuerpo, tag: tag || titulo, url: url || undefined }), { TTL: 3600 });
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
