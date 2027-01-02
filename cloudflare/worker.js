// Bot de Telegram "Campers Props" en Cloudflare Workers: contesta al instante (Telegram le avisa por webhook).
// Comandos (solo administradores del grupo o usuarios de TG_USUARIOS):
//   /campear <link de Betano o "Equipo vs Equipo">   /campeos   /parar <número>   /ayuda
// Secretos que hay que cargar en Cloudflare (Settings → Variables and Secrets):
//   TG_TOKEN        token del bot (@BotFather)
//   TG_CHAT         id del grupo, por ejemplo -1005883278473
//   GH_TOKEN        token de GitHub con permiso "Actions: Read and write" sobre ludoprops-robot
//   WEBHOOK_SECRET  una clave inventada (letras y números), para que solo Telegram pueda hablarle al bot
//   TG_USUARIOS     (opcional) usuarios de Telegram sin @, separados por coma, que pueden dar órdenes aunque no sean admins
// Una vez cargados:  curl https://<tu-worker>.workers.dev/setup -H "X-Clave: <WEBHOOK_SECRET>"   (la clave va en un encabezado: en la dirección quedaba en los registros)

import { GIST } from "./gist.js";
import { vivo, nba } from "./vivo.js"; // remates en vivo para la app
import { alLlegar, releer, reenviado, FUT, temaDe, PEDIDO, fechaDe, dia } from "./futuro.js"; // tickets a futuro → hoy, en el grupo de Jhoan
export { Turnos } from "./turnos.js"; // reparto de jugadas por turnos (/jugada)

const REPO = "28jhoanleon/ludoprops-robot";
const fila = (env, b) => env.TURNOS.get(env.TURNOS.idFromName("fila")).fetch("https://fila/", { method: "POST", body: JSON.stringify(b) }).then(r => r.json());

const AYUDA = `<b>Campeo de cuotas</b> (remates en bet365)\n\n`
  + `/campear <i>Equipo Equipo</i> o <i>link de Betano</i>\n   Confirmo el partido y aviso acá cuando abran los mercados. Si todavía no está publicado, lo espero.\n`
  + `/estadisticas <i>Jugador</i>  Tarjeta con sus últimos partidos; con los botones cambiás de mercado y de línea.\n`
  + `   También: mandá la foto de un ticket con /estadisticas en el texto (o respondé a la foto con /estadisticas) y te paso una tarjeta por cada pata.\n`
  + `/campeos  Lista lo que estoy campeando.\n/parar  Corta uno: respondé a su aviso con /parar, o tocá su botón en /campeos (también <code>/parar 2</code> o <code>/parar chelsea</code>).\n\n`
  + `/estadisticas lo puede usar cualquiera; el campeo, solo los administradores.`;

/* ---------- Quién puede usarlo y cuánto ----------
   Solo gente del grupo. Cada lectura de foto le cuesta plata a la clave de Claude, así que tiene tope por persona y para todos, por día. */
const TOPES = { foto: [15, 120], stats: [80, 1500], futuro: [80, 80], futuroPriv: [200, 200] }; // [por persona, entre todos]
const MIEMBRO = new Map(); // id → { ok, t }: para no preguntarle a Telegram en cada mensaje
async function esDelGrupo(env, id) {
  const v = MIEMBRO.get(id); if (v && Date.now() - v.t < 10 * 60e3) return v.ok;
  const r = await tg(env, "getChatMember", { chat_id: env.TG_CHAT, user_id: id }), x = r.ok && r.result, ok = !!x && (["creator", "administrator", "member"].includes(x.status) || (x.status === "restricted" && !!x.is_member));
  if (MIEMBRO.size > 500) MIEMBRO.clear(); if (r.ok) MIEMBRO.set(id, { ok, t: Date.now() }); return ok; // si Telegram no contesta: no
}
// La cuenta la lleva el Durable Object (uno solo para todo el mundo). Si no contesta, no se gasta: mejor un "probá en un rato" que quedar sin tope
const cupo = (env, id, k) => env.TURNOS ? fila(env, { t: "cupo", u: id, k, max: TOPES[k] }).catch(() => ({ ok: 0, por: "falla" })) : Promise.resolve({ ok: 0, por: "falla" });
const SIN_CUPO = { yo: "Llegaste al máximo de hoy para esto. Mañana se renueva.", todos: "El grupo llegó al máximo de hoy para esto. Mañana se renueva.", falla: "No pude revisar el cupo, probá en un rato." };
const iguales = (a, b) => { a = String(a || ""); b = String(b || ""); if (!b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
/* Vigía desde afuera de GitHub: si "Robot avisos y en vivo" (el que revisa a los demás) no arranca hace rato, lo arranco. No escribe nada en Telegram */
export async function vigilarTick(env, ahora = Date.now()) {
  const r = await gh(env, "actions/workflows/tick.yml/runs?branch=main&per_page=3"), u = (r.workflow_runs || [])[0], min = u ? (ahora - Date.parse(u.created_at)) / 60e3 : 1e4;
  if (min <= 25) return { min, arrancado: 0 };
  await gh(env, "actions/workflows/tick.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) }); console.log(`tick: ${Math.round(min)} min sin arrancar → arrancado`); return { min, arrancado: 1 };
}

const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(vigilarTick(env).catch(e => console.log("vigía:", e.message))); if (env.TURNOS) ctx.waitUntil(releer(env, dFut(env)).then(() => fila(env, { t: "futMover" })).catch(e => console.log("futuro:", e.message))); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url), clave = iguales(req.headers.get("X-Clave"), env.WEBHOOK_SECRET);

    if (url.pathname === "/nba") return nba(req, env, iguales);
    if (url.pathname === "/vivo") return vivo(req, env, iguales);
    // Configurar el webhook de Telegram (se abre una sola vez desde el navegador)
    if (url.pathname === "/setup") {
      if (!clave) return new Response("Clave incorrecta", { status: 403 });
      const faltan = ["TG_TOKEN", "TG_CHAT", "GH_TOKEN"].filter(k => !env[k]);
      if (faltan.length) return new Response("Faltan secretos: " + faltan.join(", "), { status: 500 });
      const r = await tg(env, "setWebhook", { url: url.origin + "/tg", secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
      await tg(env, "setMyCommands", { commands: [
        { command: "estadisticas", description: "Tarjeta de un jugador: /estadisticas Manzambi" },
        { command: "campear", description: "Avisar cuando abran remates: /campear Roma Frosinone" },
        { command: "campeos", description: "Qué partidos estoy campeando" },
        { command: "parar", description: "Cortar un campeo (respondé a su aviso o tocá el botón)" },
        { command: "ayuda", description: "Cómo usar el bot" }] });
      const yo = await tg(env, "getMe");
      const g = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows`, { headers: ghH(env) });
      return new Response(
        (r.ok ? "✅ Webhook listo" : "❌ Telegram: " + r.description) + "\n"
        + (yo.ok ? "✅ Bot: @" + yo.result.username : "❌ Token de Telegram inválido") + "\n"
        + (g.ok ? "✅ GitHub: acceso a Actions" : "❌ GitHub: el GH_TOKEN no tiene acceso (" + g.status + ")") + "\n",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }

    // Chequeos para el workflow que publica el bot. Con clave: sin ella cualquiera podía gastar pedidos sin límite
    if ((url.pathname === "/s" || url.pathname === "/lp") && !clave) return new Response("no", { status: 403 });
    if (url.pathname === "/fut") { // estado de futuro → hoy; con una imagen en el cuerpo, prueba la lectura de la fecha
      if (!clave) return new Response("no", { status: 403 }); const hoy = dia(Date.now());
      const r = req.method === "POST" ? await preguntar(env, await req.arrayBuffer(), PEDIDO(hoy)) : await fila(env, { t: "futEstado" });
      return Response.json(req.method === "POST" ? { lei: r, fecha: await fechaDe(r, hoy, buscarPartido) } : r); }
    if (url.pathname === "/s") { let out = ""; const m = { chat: { id: 0 }, message_id: 0 }; await statsJugador({ ...env, PRUEBA: 1 }, m, url.searchParams.get("q") || "", t => { out = t }); return new Response(out.replace(/<[^>]+>/g, ""), { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    if (url.pathname === "/lp") {
      const f = url.searchParams.get("f");
      if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) { const d = await fetch(LP + "dia?fecha=" + f, { headers: LPH }).then(r => r.ok ? r.json() : null).catch(() => null);
        return new Response(!d ? "sin datos" : (d.ligas || []).flatMap(l => (l.partidos || []).map(p => `${p.local && p.local.nombre} vs ${p.visita && p.visita.nombre} (${l.nombre || ""})`)).join("\n") || "0 partidos", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
      const b = await buscarPartido("zzzz yyyy"); return new Response(b.error === "sin-datos" ? "❌ LudoProps no responde desde Cloudflare" : "✅ LudoProps responde", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    if (url.pathname !== "/tg" || req.method !== "POST") return new Response("Campers Props funcionando.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (!iguales(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), env.WEBHOOK_SECRET)) return new Response("no", { status: 403 });

    const u = await req.json().catch(() => null);
    if (env.TURNOS && u && u.callback_query && /^J\|/.test(u.callback_query.data || "")) { ctx.waitUntil(fila(env, { t: "cb", q: u.callback_query }).catch(e => console.log("fila:", e.message))); return new Response("ok"); }
    if (u && u.callback_query) { try { await boton(env, u.callback_query); } catch (e) { console.log("boton:", e.message); } return new Response("ok"); }
    const m = u && u.message;
    if (env.TURNOS && m && temaDe(m)) { ctx.waitUntil(alLlegar(env, m, dFut(env)).catch(e => console.log("futuro:", e.message))); return new Response("ok"); }
    // Por privado, solo la gente del grupo (antes, cualquiera que encontrara el bot podía usar la clave de Claude)
    if (m && m.chat.type === "private" && !(m.from && await esDelGrupo(env, m.from.id))) { if (/^\//.test(m.text || "") || m.photo) await tg(env, "sendMessage", { chat_id: m.chat.id, text: "Este bot es solo para la gente del grupo." }); return new Response("ok"); }
    // Reenviado por privado por un administrador del grupo de Jhoan: es un ticket de "futuro" de los que ya estaban
    if (env.TURNOS && m && reenviado(m) && await esAdmin(env, FUT.chat, m.from)) { const d = dFut(env); ctx.waitUntil(alLlegar(env, m, { ...d, marca: e => d.marcaEn(m.chat.id, m.message_id, e) }).catch(e => console.log("futuro:", e.message))); return new Response("ok"); }
    const CMD_EST = /^\/(estadisticas|estadísticas|stats|est)(@\w+)?\b/i;
    if (m && (String(m.chat.id) === String(env.TG_CHAT) || m.chat.type === "private")) {
      const conFoto = m.photo && CMD_EST.test(m.caption || "") ? m : null;
      const aFoto = !conFoto && m.text && CMD_EST.test(m.text) && !m.text.replace(CMD_EST, "").trim() && m.reply_to_message && m.reply_to_message.photo ? m.reply_to_message : null;
      const fm = conFoto || aFoto;
      if (fm) { const ps = fm.photo.slice().sort((a, b) => b.width - a.width), foto = ps.find(f => Math.max(f.width, f.height) <= 1300) || ps[ps.length - 1]; /* tamaño medio: alcanza para leer y es más liviano */ ctx.waitUntil((async () => { const c = await cupo(env, (m.from || {}).id, "foto"); return c.ok ? statsTicket(env, m, foto) : tg(env, "sendMessage", { chat_id: m.chat.id, text: SIN_CUPO[c.por] || SIN_CUPO.falla, reply_to_message_id: m.message_id }); })().catch(e => console.log("ticket:", e.message))); return new Response("ok"); }
    }
    if (env.TURNOS && m && m.from && m.chat.type === "private") {
      const link = /^\/start j_(\w+)$/.exec(m.text || "");
      const b = link ? { t: "anotar", u: m.from, id: link[1] } : /^\/jugada\b/i.test(m.text || "") ? { t: "empezar", u: m.from } : !(m.text || "").startsWith("/") ? { t: "msg", m: { from: m.from, message_id: m.message_id } } : null;
      if (b) { ctx.waitUntil((async () => {
        if (b.t === "empezar" && !(await esAdmin(env, env.TG_CHAT, m.from))) return tg(env, "sendMessage", { chat_id: m.chat.id, text: "Las jugadas las cargan los administradores del grupo." });
        await fila(env, b); })().catch(e => console.log("fila:", e.message))); return new Response("ok"); }
    }
    if (m && m.text && m.text.startsWith("/")) { try { await comando(env, m); } catch (e) { console.log("Error:", e.message); } }
    return new Response("ok"); // siempre 200, para que Telegram no reintente
  }
};

const tg = async (env, metodo, body) => (await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })).json();
const dFut = env => ({ fila, leer: leerFoto, buscar: buscarPartido, cupo, marcaEn: (chat_id, message_id, emoji) => tg(env, "setMessageReaction", { chat_id, message_id, reaction: [{ type: "emoji", emoji }] }) });
const ghH = env => ({ Authorization: "Bearer " + env.GH_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "campers-props", "Content-Type": "application/json" });
const gh = async (env, ruta, op = {}) => { const r = await fetch(`https://api.github.com/repos/${REPO}/${ruta}`, { ...op, headers: ghH(env) }); if (!r.ok && r.status !== 204) throw new Error("GitHub " + r.status); return r.status === 204 || r.status === 202 ? {} : r.json(); };

async function esAdmin(env, chat, user) {
  const extra = (env.TG_USUARIOS || "").split(",").map(s => s.trim().replace(/^@/, "").toLowerCase()).filter(Boolean);
  if (user.username && extra.includes(user.username.toLowerCase())) return true;
  const a = await tg(env, "getChatAdministrators", { chat_id: chat });
  return !!(a.ok && a.result.some(x => x.user.id === user.id));
}

async function activos(env) {
  const L = [];
  for (const st of ["in_progress", "queued", "requested", "waiting", "pending"]) { const r = await gh(env, `actions/workflows/futbol-campeo.yml/runs?status=${st}&per_page=50`); L.push(...(r.workflow_runs || [])); }
  return [...new Map(L.map(r => [r.id, r])).values()].sort((a, b) => a.id - b.id);
}
// Busca el partido en LudoProps (hoy y los próximos 10 días) con las palabras que escribieron
const LP = "https://ludoprops.com/futbol/api/";
const LPH = { Accept: "application/json", "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", Referer: "https://ludoprops.com/futbol/" };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const GENERICAS = /^(eredivisie|premier|league|liga|serie|bundesliga|ligue|copa|club|real|united|city|sporting|athletic|atletico|deportivo|vs|contra)$/;
const pega = (w, n) => norm(n).split(" ").some(v => v === w || (w.length >= 5 && v.length >= 5 && (v.startsWith(w) || w.startsWith(v))));
// Partidos de mujeres: el grupo no los campea (aunque los nombren igual que los de hombres)
const FEM = /\b(w|women|woman|womens|femenino|femenina|feminino|feminina|femmes|feminine|frauen|ladies|wsl|nwsl|liga f|fem)\b/;
// Cuántas palabras de lo que escribieron coinciden con los dos equipos (incluye "united", "city", etc. para desempatar)
const puntos = (texto, a, b) => norm(texto).split(" ").filter(w => w.length >= 3 && !/^(vs|contra|cup|copa|masculino|fa)$/.test(w)).filter(w => pega(w, a) || pega(w, b) || norm(a + " " + b).split(" ").includes(w)).length;
// El calendario de los próximos 31 días, guardado 10 minutos: varias búsquedas seguidas lo piden una sola vez
let AGENDA = null;
function agenda() {
  if (AGENDA && Date.now() - AGENDA.t < 6e5) return AGENDA.p;
  const dias = [...Array(31)].map((_, d) => new Date(Date.now() - 3 * 3600e3 + d * 864e5).toISOString().slice(0, 10));
  const p = Promise.all(dias.map(f => fetch(LP + "dia?fecha=" + f, { headers: LPH }).then(r => r.ok ? r.json() : null).catch(() => null)));
  AGENDA = { t: Date.now(), p }; p.then(r => { if (r.some(x => !x)) AGENDA = null; }, () => { AGENDA = null; }); return p; // si faltó algún día, la próxima lo pide de nuevo
}
async function buscarPartido(texto) {
  const tok = norm(texto).split(" ").filter(w => w.length >= 4 && !GENERICAS.test(w));
  if (tok.length < 2) return { error: "pocas" };
  const res = await agenda();
  if (res.every(x => !x)) return { error: "sin-datos" };
  const hall = [];
  for (const dia of res) for (const l of (dia && dia.ligas) || []) for (const p of l.partidos || []) {
    const a = p.local && p.local.nombre, b = p.visita && p.visita.nombre; if (!a || !b) continue;
    if (FEM.test(norm(a + " " + b + " " + (l.nombre || "")))) continue; // femenino: nunca
    const A = tok.filter(w => pega(w, a)), B = tok.filter(w => pega(w, b));
    if (A.length && B.length && A.some(w => !B.includes(w) || A.length > 1)) hall.push({ mid: String(p.id), txt: `${a} vs ${b}`, hora: p.fecha, liga: l.nombre || "", pt: puntos(texto, a, b) });
  }
  // Primero el que más coincide con lo que escribieron (Manchester United gana a Manchester City); después juveniles y
  // reservas solo si los pidieron (U21, Sub-19, II…); y por último el más cercano
  const JUV = /\b(u ?\d{2}|sub ?\d{2}|ii|b|reserves?|youth|juvenil)\b/;
  const pidioJuv = JUV.test(norm(texto));
  const pena = x => (!pidioJuv && JUV.test(norm(x.txt))) ? 1 : 0;
  hall.sort((x, y) => y.pt - x.pt || pena(x) - pena(y) || Date.parse(x.hora) - Date.parse(y.hora));
  return { lista: hall };
}
// Odds-API.io (bet365): para partidos que LudoProps no tiene (Argentina, Brasil y más)
async function buscarOA(env, texto) {
  if (!env.ODDSAPI_KEY) return null;
  const tok = norm(texto).split(" ").filter(w => w.length >= 4 && !GENERICAS.test(w)); if (tok.length < 2) return null;
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  const L = await fetch(`https://api.odds-api.io/v3/events?apiKey=${env.ODDSAPI_KEY}&sport=football&bookmaker=Bet365&status=pending&to=${iso(Date.now() + 30 * 864e5)}&limit=5000`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!Array.isArray(L)) return null;
  const JUV = /\b(u ?\d{2}|women|woman|femenino|reserves?|youth|ii)\b/, pidioJuv = JUV.test(norm(texto));
  const hall = L.filter(e => !FEM.test(norm(e.home + " " + e.away + " " + ((e.league && e.league.name) || "")))).filter(e => { const A = tok.filter(w => pega(w, e.home)), B = tok.filter(w => pega(w, e.away)); return A.length && B.length && A.some(w => !B.includes(w) || A.length > 1); })
    .map(e => ({ mid: "oa" + e.id, txt: `${e.home} vs ${e.away}`, hora: e.date, liga: (e.league && e.league.name) || "", pt: puntos(texto, e.home, e.away) }))
    .sort((x, y) => y.pt - x.pt || ((!pidioJuv && JUV.test(norm(x.txt + " " + x.liga))) - (!pidioJuv && JUV.test(norm(y.txt + " " + y.liga)))) || Date.parse(x.hora) - Date.parse(y.hora));
  return hall;
}
const cuando = iso => new Date(Date.parse(iso) - 3 * 3600e3).toLocaleString("es-AR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
// ===== /stats: historial de un jugador (lo junta el robot de la app en el gist) =====
const gistJ = f => fetch(GIST + f + "?t=" + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null);
const parteJug = pid => "0123456789abcdef"[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
const dec = str => str ? Array.from(str, c => c === "." ? null : parseInt(c, 36)) : [];
const decMin = str => { const o = []; for (let i = 0; i + 1 < (str || "").length; i += 2) { const t = str.slice(i, i + 2); o.push(t === ".." ? null : parseInt(t, 36)); } return o; };
const MERCADO = { remates: "Remates", al_arco: "Remates al arco", atajadas: "Atajadas", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas", tarjetas: "Tarjetas" };
const POS = { POR: "arquero", DEF: "defensor", MED: "mediocampista", DEL: "delantero" };
function leerPedido(arg) {
  let t = " " + norm(arg) + " ", s = null, L = null;
  const pal = [[/ (al arco|arco|a puerta|puerta|sot) /, "al_arco"], [/ (atajadas?|saves?) /, "atajadas"], [/ (faltas recibidas|recibidas) /, "recibidas"], [/ (faltas|faltas cometidas) /, "faltas"], [/ (barridas|entradas|tackles?) /, "entradas"], [/ (remates|tiros|shots?) /, "remates"]];
  for (const [re, k] of pal) if (re.test(t)) { s = k; t = t.replace(re, " "); break; }
  const m = String(arg).match(/(\d+(?:[.,]5)?)\s*\+?/g);
  if (m) { const x = m[m.length - 1].trim(); const v = parseFloat(x.replace(",", ".")); if (!isNaN(v) && v < 15) { L = /\.|,/.test(x) ? v : (/\+/.test(x) ? v - 0.5 : v - 0.5); t = t.replace(/ \d+( \d)? /g, " "); } }
  return { q: t.replace(/\s+/g, " ").trim(), s, L };
}
async function buscarJugador(q) {
  const idx = await gistJ("jug-idx.json"); if (!idx) return { error: 1 };
  const w = q.split(" ").filter(x => x.length >= 2); if (!w.length) return { lista: [] };
  const hall = [];
  for (const [pid, v] of Object.entries(idx)) {
    const nom = norm(v[0]), eq = norm(v[1]), toks = (nom + " " + eq).split(" ");
    if (!w.every(x => toks.some(t => t === x || (x.length >= 3 && t.startsWith(x))))) continue;
    const nt = nom.split(" "), exacto = nom === q ? 3 : (w.length === 1 && nt[nt.length - 1] === w[0]) ? 2.5 : w.every(x => nt.includes(x)) ? 2 : 1; // un solo nombre: primero el que lo tiene de apellido
    hall.push({ pid, n: v[0], eq: v[1], pos: v[2], ts: v[4] || 0, exacto });
  }
  hall.sort((a, b) => b.exacto - a.exacto || b.ts - a.ts);
  if (hall.length) return { lista: hall };
  // Nada exacto: parecidos (alguna palabra igual o con una letra de diferencia), para sugerir
  const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  const largas = w.filter(x => x.length >= 4), sug = [];
  for (const [pid, v] of Object.entries(idx)) {
    const toks = norm(v[0]).split(" "); let pts = 0;
    for (const x of largas) if (toks.some(t => t === x)) pts += 2; else if (toks.some(t => t.length >= 5 && lev1(t, x))) pts += 1;
    if (pts) sug.push({ pid, n: v[0], eq: v[1], ts: v[4] || 0, pts });
  }
  sug.sort((a, b) => b.pts - a.pts || b.ts - a.ts);
  return { lista: [], sugerencias: sug.slice(0, 6) };
}
const TARJETA = "https://campers-tarjeta.28jhoanleon.workers.dev/t.png";
const LINEAS = { remates: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5], al_arco: [0.5, 1.5, 2.5], atajadas: [1.5, 2.5, 3.5, 4.5, 5.5], recibidas: [0.5, 1.5, 2.5, 3.5], faltas: [0.5, 1.5, 2.5], entradas: [0.5, 1.5, 2.5, 3.5] };
const BOTON = { remates: "Remates", al_arco: "Al arco", atajadas: "Atajadas", recibidas: "F. recibidas", faltas: "F. cometidas", entradas: "Barridas" };
const DISENO = "9";
async function fotoTG(env, metodo, campos, url, campo = "foto") {
  const img = await fetch(url).then(r => r.ok && /image/.test(r.headers.get("content-type") || "") ? r.arrayBuffer() : null).catch(() => null);
  if (!img) return { ok: false, description: "no se pudo dibujar la tarjeta" };
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  fd.append(campo, new Blob([img], { type: "image/png" }), "tarjeta.png");
  const r = await (await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${metodo}`, { method: "POST", body: fd })).json();
  if (!r.ok) console.log(metodo, r.description);
  return r;
} // subirlo cuando cambia el dibujo de la tarjeta, así Telegram no muestra la vieja guardada
const urlTarjeta = (pid, s, L, t = "1") => `${TARJETA}?pid=${pid}&s=${s}&L=${L}&t=${t}&d=${DISENO}&v=${Math.floor(Date.now() / 36e5)}`;
// Partidos que cuentan (del más nuevo al más viejo): por defecto solo los que arrancó de titular, como StatsHub.
// Si fue titular en menos de 5, muestro todos (si no, quedan 2 o 3 partidos de hace un año).
function partidos(x, s, t = "1") {
  const serie = dec(x.s[s]), mins = decMin(x.min), ti = Array.from(x.ti || "", c => c === "." ? null : c === "1");
  const todos = serie.map((v, i) => ({ v, min: mins[i], tit: ti[i] })).filter(g => g.v != null), tits = todos.filter(g => g.tit === true);
  const pocos = tits.length < 5, modo = t === "0" || pocos ? "todos" : "tit";
  return { g: modo === "tit" ? tits : todos, modo, pocos };
}
const notaModo = P => P.modo === "tit" ? " · de titular" : P.pocos ? " · todos (casi nunca fue titular)" : " · todos los partidos";
function teclado(pid, s, L, disp, lin, P) {
  const t = P && P.modo === "todos" ? "0" : "1";
  const lins = lin || LINEAS[s] || [], i = lins.indexOf(L), filas = [];
  const linea = [];
  if (i > 0) linea.push({ text: `◀ ${lins[i - 1] + 0.5}+`, callback_data: `e|${pid}|${s}|${lins[i - 1]}|${t}` });
  linea.push({ text: `Línea ${L + 0.5}+`, callback_data: "nada" });
  if (i >= 0 && i < lins.length - 1) linea.push({ text: `${lins[i + 1] + 0.5}+ ▶`, callback_data: `e|${pid}|${s}|${lins[i + 1]}|${t}` });
  filas.push(linea);
  const merc = disp.filter(k => k !== s).map(k => ({ text: BOTON[k], callback_data: `e|${pid}|${k}|x|${t}` }));
  for (let j = 0; j < merc.length; j += 3) filas.push(merc.slice(j, j + 3));
  if (P && !P.pocos) filas.push([P.modo === "tit" ? { text: "👥 Ver todos los partidos", callback_data: `e|${pid}|${s}|${L}|0` } : { text: "🟢 Solo de titular", callback_data: `e|${pid}|${s}|${L}|1` }]);
  return { inline_keyboard: filas };
}
// Botones de la tarjeta: cambia la imagen en el mismo mensaje
const cortoP = t => String(t).replace(/\b(FC|AFC|CF|SC|AC|SV|VfB|TSG|1\.|Calcio|Club|de Fútbol)\b\.?/g, "").replace(/\s+/g, " ").replace(/ vs /, " – ").trim();
const botonesParar = L => ({ inline_keyboard: L.slice(0, 12).map((r, i) => [{ text: `⏹️ ${i + 1}. ${cortoP(nombreRun(r).replace(/^⏳ | \(buscándolo\)$/g, ""))}`.slice(0, 60), callback_data: "p|" + r.id }]) });
async function boton(env, q) {
  const [tipo, pid, s, Lx, tx] = String(q.data || "").split("|");
  if (tipo === "p") { // cortar un campeo desde el botón (solo admins)
    if (!(await esAdmin(env, env.TG_CHAT, q.from))) return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: "Solo los administradores pueden cortar campeos", show_alert: true });
    const L = await activos(env), r = L.find(x => String(x.id) === pid);
    if (!r) return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: "Ese campeo ya no está andando" });
    await gh(env, `actions/runs/${r.id}/cancel`, { method: "POST" });
    const quedan = L.filter(x => x.id !== r.id);
    await tg(env, "editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: quedan.length ? botonesParar(quedan) : { inline_keyboard: [] } });
    await tg(env, "sendMessage", { chat_id: q.message.chat.id, text: `⏹️ Corté el campeo de <b>${h(nombreRun(r))}</b>${q.from.first_name ? " (lo pidió " + h(q.from.first_name) + ")" : ""}.`, parse_mode: "HTML", ...(q.message.message_thread_id ? { message_thread_id: q.message.message_thread_id } : {}) });
    return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: "Cortado" });
  }
  if (tipo !== "e") return tg(env, "answerCallbackQuery", { callback_query_id: q.id });
  const parte = await gistJ(`jug-${parteJug(pid)}.json`), x = parte && parte[pid];
  if (!x || !x.s || !x.s[s]) return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: "No tengo esos datos" });
  const P = partidos(x, s, tx || "1"), ult = P.g.slice(0, 10).map(g => g.v), lin = LINEAS[s] || [0.5, 1.5, 2.5];
  const pctL = l => ult.filter(v => v > l).length / (ult.length || 1);
  let L = parseFloat(Lx); if (isNaN(L)) L = [...lin].reverse().find(l => pctL(l) >= 0.5) ?? lin[0];
  const disp = disponibles(x);
  const corto = `<b>${h(x.n)}</b> · ${MERCADO[s]} · ${L + 0.5}+: ${ult.filter(v => v > L).length}/${ult.length} (${Math.round(pctL(L) * 100)}%)${notaModo(P)}`;
  const r = await tg(env, "editMessageMedia", { chat_id: q.message.chat.id, message_id: q.message.message_id, media: { type: "photo", media: urlTarjeta(pid, s, L, P.modo === "todos" ? "0" : "1"), caption: corto, parse_mode: "HTML" }, reply_markup: teclado(pid, s, L, disp, lin, P) });
  return tg(env, "answerCallbackQuery", { callback_query_id: q.id, text: r.ok ? "" : "No pude cambiarla, probá de nuevo" });
}
const disponibles = x => ["remates", "al_arco", "atajadas", "recibidas", "faltas", "entradas"].filter(k => x.s[k] && dec(x.s[k]).some(v => v != null) && (k !== "atajadas" || x.pos === "POR") && (x.pos !== "POR" || k === "atajadas"));
async function enviarTarjeta(env, m, pid, x, s, L, quien, extra) {
  const P = partidos(x, s), ult = P.g.slice(0, 10).map(g => g.v), ok = ult.filter(v => v > L).length;
  const corto = `<b>${h(x.n)}</b> · ${MERCADO[s]} · ${L + 0.5}+: ${ok}/${ult.length} (${ult.length ? Math.round(ok / ult.length * 100) : 0}%)${notaModo(P)}` + (extra || "") + (quien ? `\n<i>Pedido por ${h(quien)}</i>` : "");
  return tg(env, "sendPhoto", { chat_id: m.chat.id, photo: urlTarjeta(pid, s, L, P.modo === "todos" ? "0" : "1"), caption: corto, parse_mode: "HTML", reply_markup: teclado(pid, s, L, disponibles(x), LINEAS[s], P), ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });
}

// ===== Ticket en foto + /estadisticas: Claude lee las patas y mando una tarjeta por cada una =====
const b64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const MERC_TICKET = { remates: "remates", "remates al arco": "al_arco", al_arco: "al_arco", atajadas: "atajadas", "faltas recibidas": "recibidas", recibidas: "recibidas", "faltas cometidas": "faltas", faltas: "faltas", barridas: "entradas", entradas: "entradas" };
// Baja una foto de Telegram y se la muestra a Claude con un pedido que se contesta en JSON
async function leerFoto(env, fileId, prompt) {
  const f = await tg(env, "getFile", { file_id: fileId }); if (!f.ok) return { error: "no pude bajar la foto" };
  const img = await fetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${f.result.file_path}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  return img ? preguntar(env, img, prompt) : { error: "no pude bajar la foto" };
}
async function preguntar(env, img, prompt) {
  if (!env.ANTHROPIC_API_KEY) return { error: "sin clave" };
  const c = new Uint8Array(img.slice(0, 12)), tipo = c[0] === 0x89 ? "image/png" : c[0] === 0x52 ? "image/webp" : "image/jpeg";
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 1200, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: tipo, data: b64(img) } }, { type: "text", text: prompt }] }] }) });
  const j = await r.json().catch(() => null); if (!r.ok || !j) return { error: "no pude leer" + (j && j.error ? ` (${j.error.message})` : "") };
  try { return JSON.parse((j.content || []).map(c => c.text || "").join("").match(/\{[\s\S]*\}/)[0]); } catch { return { error: "no entendí" }; }
}
async function leerTicket(env, fileId) {
  const f = await tg(env, "getFile", { file_id: fileId }); if (!f.ok) return { error: "no pude bajar la foto" };
  const img = await fetch(`https://api.telegram.org/file/bot${env.TG_TOKEN}/${f.result.file_path}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  if (!img) return { error: "no pude bajar la foto" };
  const prompt = `Es la captura de un ticket de apuestas de fútbol (bet365, Betano u otra casa). Devolvé SOLO un JSON, sin texto extra:
{"patas":[{"jugador":"nombre como figura","equipos":["local","visitante"],"mercado":"remates|remates al arco|atajadas|faltas recibidas|faltas cometidas|barridas|otro","minimo":N}]}
- "minimo" es la cantidad que tiene que alcanzar: "Más de 5.5" = 6, "3+" = 3, "Más de 0.5" = 1.
- "Atajadas alternativas", "Atajadas de arquero" = atajadas. "Remates totales", "Tiros" = remates. "Remates a puerta", "Tiros al arco" = remates al arco.
- Una entrada por jugador y mercado (en un "Crear apuesta" hay varias patas en el mismo partido). Si algo no es de jugador (resultado, goles del equipo), mercado "otro".`;
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: 1500, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64(img) } }, { type: "text", text: prompt }] }] }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) return { error: "no pude leer el ticket" + (j && j.error ? ` (${j.error.message})` : "") };
  const t = (j.content || []).map(c => c.text || "").join(""), m = t.match(/\{[\s\S]*\}/);
  try { return JSON.parse(m[0]); } catch { return { error: "no entendí el ticket" }; }
}
async function statsTicket(env, m, foto) {
  const aviso = await tg(env, "sendMessage", { chat_id: m.chat.id, text: "🔎 Leyendo el ticket…", ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });
  const fin = async txt => { if (aviso.ok) { if (txt) await tg(env, "editMessageText", { chat_id: m.chat.id, message_id: aviso.result.message_id, text: txt, parse_mode: "HTML" }); else await tg(env, "deleteMessage", { chat_id: m.chat.id, message_id: aviso.result.message_id }); } };
  if (!env.ANTHROPIC_API_KEY) return fin("Para leer tickets me falta la clave de Claude.");
  const T = await leerTicket(env, foto.file_id);
  if (T.error) return fin("❌ " + h(T.error) + ". Probá de nuevo o pedilo a mano: <code>/estadisticas Jugador</code>");
  const patas = (T.patas || []).slice(0, 8), quien = m.from ? (m.from.first_name || m.from.username || "") : "", faltan = [];
  let enviadas = 0;
  for (const p of patas) {
    const s = MERC_TICKET[String(p.mercado || "").toLowerCase()];
    if (!s) { faltan.push(`${h(p.jugador || "?")} (${h(p.mercado || "mercado")}: no lo sigo)`); continue; }
    const b = await buscarJugador(norm(p.jugador));
    // Si hay varios con ese nombre, el que juega en uno de los equipos del partido
    const eqs = (p.equipos || []).map(norm).filter(Boolean);
    const enPartido = b.lista && b.lista.filter(c => eqs.some(e => { const ce = norm(c.eq); return ce && (ce.includes(e) || e.includes(ce) || ce.split(" ").some(w => w.length > 3 && e.split(" ").includes(w))); }));
    const J = (enPartido && enPartido[0]) || (b.lista && b.lista.length === 1 ? b.lista[0] : null) || (b.lista && b.lista[0] && b.lista[0].exacto >= 2 ? b.lista[0] : null);
    if (!J) { faltan.push(`${h(p.jugador || "?")} (no lo encuentro)`); continue; }
    const parte = await gistJ(`jug-${parteJug(J.pid)}.json`), x = parte && parte[J.pid];
    if (!x || !x.s || !x.s[s]) { faltan.push(`${h(J.n)} (sin datos de ${MERCADO[s].toLowerCase()})`); continue; }
    const lin = LINEAS[s] || [0.5, 1.5, 2.5], min = parseInt(p.minimo, 10), L = isNaN(min) ? lin[0] : min - 0.5;
    const r = await enviarTarjeta(env, m, J.pid, x, s, L, quien, `\n🎟️ Del ticket: ${min}+ ${MERCADO[s].toLowerCase()}`);
    if (r.ok) enviadas++; else faltan.push(`${h(J.n)} (${h(r.description || "error")})`);
  }
  if (!patas.length) return fin("❓ No encontré patas de jugadores en esa foto.");
  return fin(faltan.length ? `${enviadas ? `✅ ${enviadas} tarjeta${enviadas > 1 ? "s" : ""}.` : ""} No pude con: ${faltan.join(", ")}` : null);
}
async function statsJugador(env, m, arg, responder) {
  const P = leerPedido(arg);
  if (!P.q) return responder("Decime el jugador: <code>/estadisticas Nicolas Jackson</code>\nTambién podés pedir línea o mercado: <code>/estadisticas Jackson 4+</code>, <code>/estadisticas Jackson arco</code>");
  const b = await buscarJugador(P.q);
  if (b.error) return responder("No pude leer el historial ahora, probá en un rato.");
  if (!b.lista.length && b.sugerencias && b.sugerencias.length) return responder(`❓ No encuentro a <b>${h(P.q)}</b>. ¿Será alguno de estos?\n` + b.sugerencias.map(x => `• <code>/estadisticas ${h(x.n)}</code> (${h(x.eq)})`).join("\n"));
  if (!b.lista.length) return responder(`❓ No encuentro a <b>${h(P.q)}</b>. Solo tengo jugadores de las ligas que sigue la app; probá con el apellido como figura en bet365: <code>/estadisticas Manzambi</code>`);
  const top = (P.q.split(" ").length > 1 && b.lista[0].exacto === 3) ? b.lista.filter(x => x.exacto === 3) : b.lista.filter(x => x.exacto >= Math.min(2, b.lista[0].exacto)); // nombre exacto gana; si no, muestro todos los que lo tienen como nombre o apellido
  if (top.length > 1 && !top.every(x => x.n === top[0].n && x.eq === top[0].eq)) return responder("¿Cuál de estos?\n" + top.slice(0, 8).map(x => `• <code>/estadisticas ${h(x.n)}${top.filter(y => y.n === x.n).length > 1 ? " " + h(x.eq) : ""}</code> (${h(x.eq)})`).join("\n") + (top.length > 8 ? `\n…y ${top.length - 8} más: sumale el equipo, por ejemplo <code>/estadisticas ${h(P.q)} Real Madrid</code>` : ""));
  const J = top[0], parte = await gistJ(`jug-${parteJug(J.pid)}.json`), x = parte && parte[J.pid];
  if (!x || !x.s) return responder(`No tengo partidos de <b>${h(J.n)}</b> todavía.`);
  const s = P.s || (x.pos === "POR" ? "atajadas" : "remates");
  const serie = dec(x.s[s]); if (!serie.filter(v => v != null).length) return responder(`No tengo datos de ${MERCADO[s].toLowerCase()} de <b>${h(J.n)}</b>.`);
  const jug = partidos(x, s).g; // del más nuevo al más viejo; por defecto solo de titular
  const ult = jug.slice(0, 10), prom = a => a.length ? (a.reduce((t, g) => t + g.v, 0) / a.length) : 0;
  const LIN = LINEAS[s] || [0.5, 1.5, 2.5];
  const tasa = (a, L) => `${a.filter(g => g.v > L).length}/${a.length}`;
  const pct = (a, L) => a.length ? Math.round(a.filter(g => g.v > L).length / a.length * 100) : 0;
  // Línea del gráfico: la que pidieron, o la más alta que salió en al menos la mitad de los últimos 10
  const L = P.L != null ? P.L : ([...LIN].reverse().find(l => pct(ult, l) >= 50) ?? LIN[0]);
  const filas = [...new Set([...LIN, L])].sort((a, b) => a - b).filter(l => l <= L + 2 && l >= L - 1).map(l => `${l === L ? "<b>" : ""}${l + 0.5}+ ${MERCADO[s].toLowerCase()}: ${tasa(ult, l)} (${pct(ult, l)}%) · últ. 5 ${tasa(jug.slice(0, 5), l)} ${jug.length > 10 ? `· últ. ${Math.min(20, jug.length)} ${tasa(jug.slice(0, 20), l)}` : ""}${l === L ? "</b>" : ""}`);
  const minProm = ult.filter(g => g.min != null), suplente = ult.filter(g => g.tit === false).length;
  const prox = x.prox && x.prox.hora && Date.parse(x.prox.hora) > Date.now() - 3 * 3600e3 ? `\n📅 Próximo: vs ${h(x.prox.riv || "?")} · ${h(cuando(x.prox.hora))}` : "";
  const cap = `<b>${h(J.n)}</b> · ${h(x.eq || J.eq)}${POS[x.pos] ? " · " + POS[x.pos] : ""}\n`
    + `${MERCADO[s]}, últimos ${ult.length} (del más reciente): <b>${ult.map(g => g.v).join(" · ")}</b>\n`
    + `Promedio ${prom(ult).toFixed(1)}${minProm.length ? ` · ${Math.round(minProm.reduce((t, g) => t + g.min, 0) / minProm.length)}' por partido` : ""}${suplente ? ` · ${suplente} de suplente` : ""}\n\n`
    + filas.join("\n") + prox;
  // Tarjeta (imagen) + botones para cambiar de mercado y de línea
  if (env.PRUEBA) return responder(cap);
  const quien = m.from ? (m.from.first_name || m.from.username || "") : "";
  const r = await enviarTarjeta(env, m, J.pid, x, s, L, quien);
  // Sin responder al comando: lo borro después de mandar la tarjeta (el bot necesita permiso de "Eliminar mensajes")
  if (r.ok) await tg(env, "deleteMessage", { chat_id: m.chat.id, message_id: m.message_id });
  else return responder("No pude armar la tarjeta ahora (" + h(r.description || "error") + "). Probá de nuevo en un minuto.");
}
const nombreRun = r => { const t = String(r.display_title || r.name || ""); return (/^Campeo 0 · /.test(t) ? "⏳ " : "") + (t.replace(/^Campeo \d+ · /, "") || "partido") + (/^Campeo 0 · /.test(t) ? " (buscándolo)" : ""); };

async function comando(env, m) {
  const [cmd0, ...resto] = m.text.trim().split(/\s+/);
  const [cmd, para] = cmd0.toLowerCase().split("@");
  if (!["/campear", "/esperar", "/campeos", "/parar", "/stats", "/estadisticas", "/estadísticas", "/est", "/ayuda", "/start", "/help"].includes(cmd)) return;
  if (para) { const yo = await tg(env, "getMe"); if (yo.ok && para !== yo.result.username.toLowerCase()) return; } // era para otro bot
  if (String(m.chat.id) !== String(env.TG_CHAT) && m.chat.type !== "private") return; // solo en tu grupo (o por privado)
  const arg = resto.join(" ").trim();
  const responder = text => tg(env, "sendMessage", { chat_id: m.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });

  if (["/ayuda", "/start", "/help"].includes(cmd)) return responder(AYUDA);
  if (["/stats", "/estadisticas", "/estadísticas", "/est"].includes(cmd)) { const c = await cupo(env, (m.from || {}).id, "stats"); if (!c.ok) return responder(SIN_CUPO[c.por] || SIN_CUPO.falla); try { return await statsJugador(env, m, arg, responder); } catch (e) { console.log("stats:", e.message); return responder("No pude armar las estadísticas, probá de nuevo."); } } // para todos
  if (!(await esAdmin(env, env.TG_CHAT, m.from))) return responder("Solo los administradores del grupo pueden darme órdenes.");

  try {
    if (cmd === "/campear" || cmd === "/esperar") {
      if (!arg) return responder("Pasame el partido: <code>/campear Feyenoord Twente</code> o el link de Betano.");
      const link = (arg.match(/https:\/\/\S+/) || [])[0] || "";
      const esBetano = /^https:\/\/(www\.)?betano\.bet\.ar\/.*cuotas-de-partido\//.test(link);
      if (link && !esBetano) return responder("Con links solo puedo usar los de un partido de Betano (los que dicen <i>cuotas-de-partido</i>). Si no, escribí los equipos: <code>/campear Feyenoord Twente</code>");
      const textoLink = esBetano ? decodeURIComponent(link.replace(/^.*cuotas-de-partido\//, "").replace(/\/\d+\/?.*$/, "")).replace(/-/g, " ") : arg;
      const lanzar = inputs => gh(env, "actions/workflows/futbol-campeo.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main", inputs: { hora: "", link: "", ronda: "0", ...inputs } }) });
      const esperar = () => lanzar({ mid: "0", txt: textoLink, link: esBetano ? link : arg.replace(/\s+(vs?\.?|contra|-|–)\s+/gi, " ") });
      if (cmd === "/esperar") { if ((await activos(env)).length >= 12) return responder("Ya hay 12 campeos andando, que es el máximo. Cortá alguno con /campeos y /parar."); await esperar(); return responder(`⏳ Espero a que aparezca <b>${h(textoLink)}</b> (lo busco cada hora durante una semana) y después campeo sus mercados.\nSi estaba mal escrito, cortalo con /campeos y /parar.`); }
      const act = await activos(env);
      if (act.length >= 12) return responder(`Ya hay ${act.length} campeos andando, que es el máximo para no trabar el robot de la app. Cortá alguno con /campeos y /parar.`);
      const b = await buscarPartido(textoLink);
      if (b.error === "pocas") return responder("Necesito una palabra de cada equipo, de 4 letras o más. Ejemplo: <code>/campear Eindhoven Ajax</code>");
      if (b.error === "sin-datos") { await esperar(); return responder(`🔔 Campeo <b>${h(textoLink)}</b>.\n(No pude confirmar el partido ahora; si está mal escrito, cortalo con /parar.)`); }
      if (!b.lista.length) { const oa = await buscarOA(env, textoLink); if (oa && oa.length) b.lista = oa; }
      if (!b.lista.length) { await esperar(); return responder(`⏳ Todavía no encuentro <b>${h(textoLink)}</b> en los próximos 30 días.\nLo sigo buscando cada hora durante una semana y, cuando aparezca, lo campeo y aviso acá.\nSi lo escribiste mal, cortalo con /campeos y /parar.`); }
      const p = b.lista[0], otros = b.lista.slice(1, 4);
      await lanzar({ mid: p.mid, txt: p.txt, hora: p.hora, link: esBetano ? link : "" });
      return responder(`🔔 Campeo <b>${h(p.txt)}</b>\n📅 ${h(cuando(p.hora))}${p.liga ? " · " + h(p.liga) : ""}\nAviso acá cuando bet365 abra remates.`
        + (otros.length ? `\n\nOjo, también encontré: ${otros.map(o => `${h(o.txt)} (${h(cuando(o.hora))})`).join(", ")}. Si era otro, /parar y escribilo más específico.` : ""));
    }
    if (cmd === "/campeos") {
      const L = await activos(env);
      if (!L.length) return responder("No estoy campeando nada ahora.");
      // Estado de cada uno: lo guarda el robot del campeo en el gist (qué vio de cada casa y cuándo)
      const hace = ts => { const m = Math.round((Date.now() - ts) / 60e3); return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`; };
      // Una línea por partido: nombre corto, cuándo juegan y qué mercados abrió bet365
      const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
      const fecha = iso => { const d = new Date(Date.parse(iso) - 3 * 3600e3); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
      const filas = await Promise.all(L.map(async (r, i) => {
        const mid = (String(r.display_title || "").match(/^Campeo (\S+) · /) || [])[1];
        const st = mid && mid !== "0" ? await fetch(GIST + `campeo-${mid.replace(/[^\w]/g, "")}.json?t=${Date.now()}`).then(x => x.ok ? x.json() : null).catch(() => null) : null;
        const nom = h(cortoP(nombreRun(r).replace(/^⏳ | \(buscándolo\)$/g, "")));
        if (!st || !st.casas) return `${i + 1}. ${mid === "0" ? "🔎" : "⏳"} <b>${nom}</b> · <i>${mid === "0" ? "buscándolo" : "arrancando"}</i>`;
        const b3 = st.casas.b365 || {}, abrio = (b3.m || {}).remates >= 3;
        const viejo = st.ts && Date.now() - st.ts > 40 * 60e3 ? " ⚠️" : ""; // hace rato que no revisa
        return `${i + 1}. <b>${nom}</b> · ${st.hora ? fecha(st.hora) : ""}\n      ${abrio ? "✅ bet365 ya abrió remates" : "⏳ bet365 todavía no abrió"}${viejo}`;
      }));
      const abiertos = filas.filter(f => /✅/.test(f)).length;
      return tg(env, "sendMessage", { chat_id: m.chat.id, text: `<b>Campeando ${L.length}</b>${abiertos ? ` · ${abiertos} ya abrieron` : ""}\n\n` + filas.join("\n") + "\n\n<i>Aviso acá apenas abra. Para cortar uno, tocá su botón.</i>", parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}), reply_markup: botonesParar(L) });
    }
    if (cmd === "/parar") {
      const L = await activos(env); if (!L.length) return responder("No estoy campeando nada ahora.");
      // Cuál cortar: respondiendo al aviso del campeo, por número de /campeos, por nombre ("/parar chelsea") o, si hay uno solo, ese
      const resp = m.reply_to_message && (m.reply_to_message.text || m.reply_to_message.caption) || "";
      let elegidos = [];
      const n = parseInt(arg, 10);
      if (n && L[n - 1] && /^\d+$/.test(arg)) elegidos = [L[n - 1]];
      else if (arg) elegidos = L.filter(r => norm(arg).split(" ").filter(w => w.length >= 4).some(w => pega(w, nombreRun(r))));
      else if (resp) { const t = (resp.match(/Campeo (.+?)\n/) || resp.match(/campeo de (.+?)\./) || [])[1]; if (t) elegidos = L.filter(r => norm(nombreRun(r)).includes(norm(t)) || norm(t).includes(norm(nombreRun(r).replace(/^⏳ | \(buscándolo\)$/g, "")))); }
      else if (L.length === 1) elegidos = L;
      if (elegidos.length !== 1) return tg(env, "sendMessage", { chat_id: m.chat.id, text: elegidos.length > 1 ? "Hay varios con ese nombre, tocá el que querés cortar:" : "¿Cuál corto? Tocalo:", reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}), reply_markup: botonesParar(elegidos.length > 1 ? elegidos : L) });
      await gh(env, `actions/runs/${elegidos[0].id}/cancel`, { method: "POST" });
      return responder(`⏹️ Corté el campeo de <b>${h(nombreRun(elegidos[0]))}</b>.`);
    }
  } catch (e) { console.log("Error:", e.message); return responder("No pude hacerlo, probá de nuevo en un rato."); }
}
