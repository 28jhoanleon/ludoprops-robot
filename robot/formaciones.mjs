// Formaciones desde el Instagram oficial de cada club (API oficial de Meta, business_discovery).
// Partidos: los de tus tickets pendientes. Cerca del inicio mira las últimas publicaciones de los dos clubes
// y Claude decide cuál imagen es la formación titular.
// PRUEBA=1: no manda nada a Telegram; imprime la lista y las imágenes encontradas (en base64) para revisarlas.
import { gistId, leer, escribir } from "./lib.mjs";
import { pideXI, validarXI } from "./formaciones-xi.mjs";
const G = "https://graph.facebook.com/v21.0";
const TOK = (process.env.META_TOKEN || "").trim(), AK = (process.env.ANTHROPIC_API_KEY || "").trim();
const PRUEBA = process.env.PRUEBA === "1";
const ANTES = +(process.env.ANTES || 100) * 60e3, DESPUES = +(process.env.DESPUES || 0) * 60e3; // solo antes del inicio: la formación sale ~1 h antes (desde 1 h 40 min antes hasta que arranca)
const dormir = ms => new Promise(r => setTimeout(r, ms));
const hhmm = ms => new Date(ms - 3 * 3600e3).toISOString().slice(5, 16).replace("T", " ");

let USO = 0; // % del cupo por hora de Meta que llevamos usado
async function graph(path) {
  const r = await fetch(`${G}/${path}${path.includes("?") ? "&" : "?"}access_token=${TOK}`);
  try { const u = JSON.parse(r.headers.get("x-app-usage") || "{}"); USO = Math.max(u.call_count || 0, u.total_time || 0, u.total_cputime || 0); } catch (e) { console.log("graph:", e && e.message) }
  const j = await r.json().catch(() => ({}));
  if (j.error) throw new Error(`${j.error.code}: ${j.error.message}`);
  return j;
}
async function claude(content, max = 400, modelos = ["claude-haiku-5-5", "claude-sonnet-5-5"]) {
  for (const model of modelos) {
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST",
      headers: { "x-api-key": AK, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: max + 1500, messages: [{ role: "user", content }] }) });
    const j = await r.json().catch(() => ({}));
    const txt = (j.content || []).map(c => c.text || "").join("").trim();
    if (txt) return txt;
    console.log("Claude", model, r.status, "vacío:", JSON.stringify(j.error || { stop: j.stop_reason, tipos: (j.content || []).map(c => c.type) }).slice(0, 200));
    console.log("Claude", model, r.status, JSON.stringify(j.error || j).slice(0, 200));
  }
  return "";
}
const jsonDe = t => { try { return JSON.parse((t.match(/[\[{][\s\S]*[\]}]/) || ["null"])[0]); } catch { const x = /"xi"\s*:\s*(true|false)/.exec(t), nn = /"nombres"\s*:\s*(\d+)/.exec(t); return x ? { xi: x[1] === "true", nombres: nn ? +nn[1] : 0, por: t.replace(/[{}"]/g, "").slice(0, 80) } : null; } };

const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();
const RUIDO = new Set(["fc", "cf", "sc", "afc", "club", "de", "ac", "as", "sv", "fk", "cd", "ud", "rc", "ca", "the", "calcio", "united", "city", "den"]);
const tk = t => norm(t).split(/\s+/).filter(w => w.length > 2 && !RUIDO.has(w));
const parecido = (a, b) => { const A = tk(a), B = tk(b); return A.length && B.length && A.some(x => B.some(y => x === y || x.startsWith(y) || y.startsWith(x))); };

// 1) Partidos de tickets pendientes
const id = await gistId();
const [R, CAL, IGC, EST0] = await Promise.all([leer(id, "reg.json"), leer(id, "calendario.json"), leer(id, "ig-clubes.json"), leer(id, "formaciones-estado.json")]);
// Estado: formaciones ya enviadas, imágenes ya revisadas (para no pagar a Claude dos veces) y clubes sin IG (reintento cada 6 h)
const EST = EST0 || {}; EST.env = EST.env || {}; EST.visto = EST.visto || {}; EST.sinIG = EST.sinIG || {}; EST.falta = EST.falta || {}; // falta: { "partido|club": { a: [grupos a los que no llegó], n: intentos } }
for (const k of Object.keys(EST.falta)) if (!EST.env[k]) delete EST.falta[k];
for (const k of ["env", "visto", "sinIG"]) for (const [a, t] of Object.entries(EST[k])) if (Date.now() - t > 4 * 864e5) delete EST[k][a];
const clubes = IGC || {}; // nombre de equipo → usuario de IG (o null si no tiene)
for (const [n, u] of Object.entries({ Torino: "torinofc1906" })) if (!clubes[n]) clubes[n] = u; // los que Claude no adivina
const porId = Object.fromEntries(((CAL && CAL.p) || []).map(p => [String(p.id), p]));
const P = {};
for (const t of Object.values((R && R.r) || {})) {
  if (R.del?.[t.id] || (process.env.TODOS !== "1" && !["pendiente", "cashout"].includes(t.estado))) continue;
  for (const p of t.patas || []) {
    if (process.env.TODOS !== "1" && (p.res != null || p.nulo)) continue;
    // Patas atadas al calendario (cal) o a un partido de LudoProps (mid): en ese caso busco el partido en el calendario por hora y equipos
    let c = p.cal ? porId[String(p.cal)] : null;
    if (!c && p.mid && p.hora) {
      const h = Date.parse(p.hora), nombres = [p.eq, ...(p.eqn || [])].filter(Boolean);
      c = ((CAL && CAL.p) || []).find(e => Math.abs(Date.parse(e.h) - h) < 3 * 3600e3 && e.e.some(q => nombres.some(n => parecido(n, q[1]) || parecido(n, q[2]))));
    }
    // Patas cargadas a mano que todavía no se ataron a nada (la app las ata recién cuando la abrís): busco por equipo y fecha
    if (!c && p.eq && (p.fj || p.hora)) {
      const dia = p.fj || new Date(Date.parse(p.hora) - 3 * 3600e3).toISOString().slice(0, 10);
      const cand = ((CAL && CAL.p) || []).filter(e => new Date(Date.parse(e.h) - 3 * 3600e3).toISOString().slice(0, 10) === dia && e.e.some(q => parecido(p.eq, q[1]) || parecido(p.eq, q[2])));
      if (cand.length === 1) c = cand[0];
    }
    if (!c) continue;
    const x = P[c.id] = P[c.id] || { id: c.id, h: Date.parse(c.h), eq: c.e.map(e => e[1]), liga: c.l, s: c.s, jug: new Set() };
    x.jug.add(p.eq ? `${p.jug} (${p.eq})` : p.jug);
  }
}
const ahora = Date.now();
const lista = Object.values(P).filter(x => x.h > ahora - DESPUES).sort((a, b) => a.h - b.h);
console.log(`\n=== Partidos con tickets pendientes (${lista.length}) ===`);
for (const x of lista) console.log(`${hhmm(x.h)}  ${x.eq.join(" vs ")}  [${x.liga}]`);

// 2) Los que están cerca del inicio o en juego
const cerca = lista.filter(x => x.h - ahora < ANTES && ahora - x.h < DESPUES);
console.log(`\n=== Ahora (de ${ANTES / 60e3} min antes a ${DESPUES / 60e3} min después del inicio): ${cerca.length} ===`);
if (!cerca.length || !TOK) process.exit(0);

// 3) Usuarios de Instagram de los clubes que faltan: Claude los propone y Meta confirma que existan
let me;
try { me = await graph("me/accounts?fields=instagram_business_account"); }
catch (e) { // Meta cortó el acceso de la app (no es un error nuestro): lo dejo anotado y no tiro abajo el tick
  console.log("META NO RESPONDE:", e.message, "→ revisar la app en developers.facebook.com");
  process.exit(0);
}
const IG = me.data.find(p => p.instagram_business_account)?.instagram_business_account.id;
const faltan = [...new Set(cerca.flatMap(x => x.eq))].filter(n => !clubes[n] && !(Date.now() - (EST.sinIG[n] || 0) < 6 * 3600e3));
if (faltan.length && AK) {
  const t = await claude([{ type: "text", text: `Dame el usuario oficial de Instagram (la cuenta principal del primer equipo masculino) de cada club. Respondé solo JSON {"Nombre": "usuario"} sin @. Para cada club poné una lista con el más probable primero y 2 alternativas: {"Nombre": ["usuario1","usuario2","usuario3"]}.\n${faltan.join("\n")}` }], 600, ["claude-sonnet-5-5", "claude-opus-5-5"]);
  const prop = jsonDe(t) || {};
  if (!Object.keys(prop).length) console.log("Respuesta de Claude:", t.slice(0, 300));
  for (const n of faltan) {
    const cands = [].concat(prop[n] || []).filter(Boolean);
    clubes[n] = null;
    const encontrados = [];
    for (const u of cands) {
      try { const b = await graph(`${IG}?fields=${encodeURIComponent(`business_discovery.username(${u}){username,followers_count}`)}`);
        encontrados.push(`${u}:${b.business_discovery?.followers_count}`);
        if ((b.business_discovery?.followers_count || 0) > 20000) { clubes[n] = b.business_discovery.username; break; } } catch (e) { encontrados.push(`${u}:${e.message.slice(0, 40)}`); }
    }
    console.log(`IG de ${n}: ${clubes[n] ? "@" + clubes[n] : "no encontrado"} (probados: ${encontrados.join(", ")})`);
    if (!clubes[n]) { delete clubes[n]; EST.sinIG[n] = Date.now(); }
  }
  try { await escribir(id, { "ig-clubes.json": clubes }); } catch (e) { console.log("no guardé ig-clubes:", e.message); }
}

// 4) Publicaciones de cada club cerca del partido → Claude mira si es la formación
const tipo = b => b[0] === 0x89 ? "image/png" : b.slice(8, 12).toString() === "WEBP" ? "image/webp" : b[0] === 0x47 ? "image/gif" : "image/jpeg";
async function esFormacion(url, caption) {
  const r = await fetch(url); if (!r.ok) { console.log("  no bajó la imagen:", r.status); return null; }
  const b = Buffer.from(await r.arrayBuffer());
  const t = await claude([{ type: "image", source: { type: "base64", media_type: tipo(b), data: b.toString("base64") } },
    { type: "text", text: `Texto de la publicación: "${(caption || "").slice(0, 300)}"\n¿Esta imagen es el anuncio oficial de la formación titular de un partido de fútbol (el once inicial, ej. "Starting XI", "Startelf", "Formación", "Once inicial")? Contá cuántos nombres de jugadores distintos se leen escritos en la imagen (no cuentes el título ni el club). Una foto de un solo jugador con el título "XI" NO es la formación. Respondé SOLO este JSON en una línea, con el motivo en menos de 10 palabras: {"xi": true, "nombres": 11, "por": "..."}` }], 300);
  const j = jsonDe(t) || {};
  // Tiene que ser la lista: al menos 9 nombres legibles (evita la foto de un jugador con el título "XI")
  const n = +j.nombres || 0;
  return { xi: !!j.xi && n >= 9, por: `${j.por || t.slice(0, 60)} (${n} nombres)`, b };
}
const TG = (process.env.TG_TOKEN || "").trim(), CHAT = process.env.TG_CHAT, TEMA = process.env.TG_TEMA_FORM;
// Van a los dos grupos (29/12): el nuevo y el tema FORMACIONES de siempre
const DESTINOS = [[process.env.FORM_CHAT, process.env.FORM_TEMA], [CHAT, TEMA]].filter(d => d[0]);
if (TG && process.env.FORM_CHAT) { const q = async (m, b) => (await fetch(`https://api.telegram.org/bot${TG}/${m}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json().catch(() => ({}));
  try { const y = await q("getMe", {}), g = await q("getChat", { chat_id: process.env.FORM_CHAT });
    console.log(`Grupo nuevo: bot @${(y.result || {}).username} · ${g.ok ? "adentro" + (g.result.is_forum ? ", con temas" : ", sin temas") : g.description}`); } catch (e) { console.log("Grupo nuevo:", e.message); } }
// Manda a los grupos pedidos y devuelve a cuáles no llegó, para reintentar solo esos en la próxima vuelta
async function mandar(b, texto, a = DESTINOS) {
  const no = []; for (const d of a) if (!(await mandarA(d, b, texto))) no.push(String(d[0]));
  console.log(`  llegó a ${a.length - no.length} de ${a.length} grupos`); return no;
}
// Ligas que no van a ningún grupo: la foto igual se lee para la app
const SIN_GRUPO = new Set(["por.1", "por.2", "por.taca.portugal", "eng.2", "eng.3", "eng.4", "sco.1", "esp.2", "ita.2", "ger.2", "ger.3", "fra.2", "ned.2", "aut.1", "den.1", "sui.1", "gre.1", "pol.1", "cze.1", "ksa.1", "ind.1", "jpn.1"]); // pedido de Jhoan, 30/12
async function mandarA(d, b, texto) {
  for (let k = 0; k < 3; k++) { try { return await mandar1(d, b, texto); } catch (e) { console.log("Telegram no responde:", e.message); await dormir(5000); } }
  return false;
}
async function mandar1([chat, tema], b, texto) {
  const f = new FormData();
  f.append("chat_id", chat); if (tema) f.append("message_thread_id", tema);
  f.append("caption", texto.slice(0, 1024)); f.append("photo", new Blob([b], { type: "image/jpeg" }), "formacion.jpg");
  const r = await fetch(`https://api.telegram.org/bot${TG}/sendPhoto`, { method: "POST", body: f });
  const j = await r.json().catch(() => ({})); if (!j.ok) console.log("Telegram:", JSON.stringify(j).slice(0, 200));
  return !!j.ok;
}
const LIGAS = { "uefa.champions": "Champions League", "uefa.europa": "Europa League", "uefa.europa.conf": "Conference League", "eng.1": "Premier League", "eng.2": "Championship", "eng.3": "League One", "eng.4": "League Two", "eng.fa": "FA Cup", "eng.league_cup": "Copa de la Liga inglesa",
  "esp.1": "LaLiga", "esp.2": "LaLiga 2", "esp.copa_del_rey": "Copa del Rey", "ita.1": "Serie A", "ita.2": "Serie B", "ita.coppa_italia": "Copa Italia", "ger.1": "Bundesliga", "ger.2": "2. Bundesliga", "ger.3": "3. Liga", "ger.dfb_pokal": "Copa de Alemania",
  "fra.1": "Ligue 1", "fra.2": "Ligue 2", "fra.coupe_de_france": "Copa de Francia", "ned.1": "Eredivisie", "ned.2": "Eerste Divisie", "ned.cup": "Copa de Países Bajos", "por.1": "Liga de Portugal", "por.taca.portugal": "Copa de Portugal", "bel.1": "Liga de Bélgica", "tur.1": "Superliga de Turquía",
  "sco.1": "Premiership escocesa", "aut.1": "Bundesliga austríaca", "den.1": "Superliga danesa", "sui.1": "Superliga suiza", "gre.1": "Superliga griega", "ksa.1": "Liga saudí", "usa.1": "MLS", "mex.1": "Liga MX", "arg.1": "Liga Profesional", "bra.1": "Brasileirão",
  "conmebol.libertadores": "Copa Libertadores", "conmebol.sudamericana": "Copa Sudamericana", "afc.champions": "Champions de Asia", "ind.1": "Superliga india", "jpn.1": "J1 League", "pol.1": "Ekstraklasa", "cze.1": "Liga checa" };
// Texto que suele acompañar la formación: si aparece, reviso todas las fotos del carrusel
const PISTA = /\bXI\b|start|elf\b|formazione|formaci[oó]n|alineaci|onze|basis|line.?up|titular|\bll\b/i;
const hora = ms => new Date(ms - 3 * 3600e3).toISOString().slice(11, 16);
// Los titulares de la foto pasan a la app (xi-ig.json). Nunca frena ni tira abajo el envío al grupo.
const DIAS = {};
async function titularesALaApp(x, n, b) {
  try {
    const dia = new Date(x.h - 3 * 3600e3).toISOString().slice(0, 10);
    if (!DIAS[dia]) { const F = await leer(id, "futbol.json"); DIAS[dia] = [F, F && F.fecha === dia ? null : await leer(id, `futuro-${dia}.json`)].flatMap(d => (d && d.partidos) || []); }
    const p = DIAS[dia].find(p => Math.abs(Date.parse(p.hora) - x.h) < 3 * 3600e3 && x.eq.every(q => p.eq.some(e => parecido(q, e.n)))); if (!p) return console.log("  app: no tengo ese partido");
    const cand = [0, 1].filter(k => parecido(n, p.eq[k].n)); if (cand.length !== 1) return console.log("  app: no sé qué equipo es");
    const ie = cand[0], pl = p.j.filter(j => j.eq === ie);
    const v = validarXI(jsonDe(await claude([{ type: "image", source: { type: "base64", media_type: tipo(b), data: b.toString("base64") } }, { type: "text", text: pideXI(pl) }], 1200, ["claude-sonnet-5-5", "claude-opus-5-5"])), pl);
    if (v.mal) return console.log("  app: no la uso (" + v.mal + ")");
    const T = (await leer(id, "xi-ig.json")) || {}; for (const [k, g] of Object.entries(T)) if (Date.now() - (g.h || 0) > 2 * 864e5) delete T[k];
    const g = T[p.id] = T[p.id] || { h: x.h, l: {} }; g.l[ie] = { ts: Date.now(), tit: v.tit, fuera: v.fuera, nom: Object.fromEntries(pl.filter(j => v.tit.includes(j.id)).map(j => [j.id, [j.n, j.pos, ie]])) };
    await escribir(id, { "xi-ig.json": T }); console.log(`  app: ${v.tit.length} titulares de ${n}${v.fuera.length ? " (fuera del plantel: " + v.fuera.join(", ") + ")" : ""}`);
  } catch (e) { console.log("  app:", e.message); }
}
let cambios = false, vuelta = 0;
// La formación suele salir entre 80 y 45 min antes: en ese rato sigo mirando sin parar hasta que la corrida siguiente toma la posta.
// Entre vuelta y vuelta espero lo justo para no pasar el cupo de Meta (200 consultas por hora).
const FIN = Date.now() + (PRUEBA ? 0 : +(process.env.SEGUIR || 9) * 60e3);
// 29/12 a las 16:00 el tema del grupo nuevo estaba mal: esas van de nuevo, solo ahí
if (process.env.FORM_CHAT) for (const [c, t] of Object.entries(EST.env)) if (t > Date.parse("2026-12-29T18:55:00Z") && t < Date.parse("2026-12-29T19:06:00Z") && !EST.falta[c]) EST.falta[c] = { a: [process.env.FORM_CHAT], n: 0 };
const aMedias = c => { const f = EST.falta[c]; return !!f && f.n < 4; };
const faltaClub = x => x.eq.filter(n => clubes[n] && (!EST.env[`${x.id}|${clubes[n]}`] || aMedias(`${x.id}|${clubes[n]}`)));
while (true) {
const turno = vuelta === 0 ? cerca : cerca.filter(x => x.h > Date.now() && x.h - Date.now() < 85 * 60e3 && faltaClub(x).length);
for (const x of turno) {
  console.log(`\n--- ${x.eq.join(" vs ")} · inicio ${hhmm(x.h)} ---`);
  for (const n of x.eq) {
    const u = clubes[n]; if (!u) { console.log(`${n}: sin Instagram conocido`); continue; }
    const clave = `${x.id}|${u}`;
    const medias = aMedias(clave);
    if (EST.env[clave] && !medias && !PRUEBA) { if (vuelta === 0) console.log(`@${u}: ya enviada`); continue; }
    let media = [];
    try {
      const f = `business_discovery.username(${u}){media.limit(${process.env.LIM || 15}){media_type,timestamp,caption,media_url,permalink,children{media_type,media_url}}}`;
      media = (await graph(`${IG}?fields=${encodeURIComponent(f)}`)).business_discovery.media?.data || [];
    } catch (e) { console.log(`@${u}: ${e.message}`); continue; }
    const vent = media.filter(m => { const t = Date.parse(m.timestamp.replace(/\+0000$/, "Z")); return t > x.h - 3 * 3600e3 && t < x.h + 20 * 60e3 && m.media_type !== "VIDEO"; });
    if (vuelta === 0) console.log(`@${u}: ${media.length} publicaciones, ${vent.length} con imagen entre 3 h antes y 20 min después del inicio`);
    let hallada = null;
    for (const m of vent.reverse()) { // de la más vieja a la más nueva: la formación suele salir ~1 h antes
      if (EST.visto[m.permalink] && !PRUEBA) continue;
      const imgs = m.media_type === "CAROUSEL_ALBUM" ? (m.children?.data || []).filter(c => c.media_type === "IMAGE").slice(0, PISTA.test(m.caption || "") ? 10 : 3).map(c => c.media_url) : [m.media_url];
      let ok = true;
      for (const url of imgs.filter(Boolean)) {
        const v = await esFormacion(url, m.caption);
        if (!v) ok = false;
        console.log(`  ${hhmm(Date.parse(m.timestamp.replace(/\+0000$/, "Z")))} ${m.media_type} ${v ? (v.xi ? "✅ FORMACIÓN" : "—") : "?"} ${v?.por || ""} · ${(m.caption || "").replace(/\s+/g, " ").slice(0, 70)}`);
        if (v?.xi) { hallada = { m, v }; break; }
      }
      if (ok && !hallada) { EST.visto[m.permalink] = Date.now(); cambios = true; } // la formación se marca recién cuando se manda
      if (hallada) break;
    }
    if (!hallada) { if (vuelta === 0) console.log(`  ${n}: todavía no hay formación`); continue; }
    if (PRUEBA) { console.log(`IMG|${u}|${hallada.m.permalink}|${hallada.v.b.toString("base64")}`); continue; }
    const texto = `📋 Formación de ${n}\n⚽ ${x.eq.join(" vs ")} · ${hora(x.h)}${LIGAS[x.s] ? ` · ${LIGAS[x.s]}` : ""}`;
    // Justo antes de mandar, vuelvo a leer el estado por si otra corrida ya la mandó
    const ya = ((await leer(id, "formaciones-estado.json")) || {}).env || {};
    if (ya[clave] && !medias) { EST.env[clave] = ya[clave]; console.log("  ya la mandó otra corrida"); continue; }
    const callada = SIN_GRUPO.has(x.s);
    const a = medias ? DESTINOS.filter(d => EST.falta[clave].a.includes(String(d[0]))) : DESTINOS, no = callada ? [] : await mandar(hallada.v.b, texto, a);
    if (medias || no.length < a.length) {
      if (no.length) EST.falta[clave] = { a: no, n: ((EST.falta[clave] || {}).n || 0) + 1 }; else if (medias) EST.falta[clave] = { a: [], n: 9 }; // completa: no se repite
      EST.env[clave] = EST.env[clave] || Date.now(); cambios = true; console.log(callada ? "  solo para la app (esta liga no va a los grupos)" : "  enviada a FORMACIONES");
      for (let k = 0; k < 4; k++) { try { await escribir(id, { "formaciones-estado.json": EST }); break; } catch (e) { console.log("estado:", e.message.slice(0, 60)); await dormir(2500); } }
      if (!medias) await titularesALaApp(x, n, hallada.v.b);
    }
  }
}
vuelta++;
const n = cerca.filter(x => x.h > Date.now() && x.h - Date.now() < 85 * 60e3).reduce((a, x) => a + faltaClub(x).length, 0), espera = Math.max(40, n * 24) * 1000;
if (!n || USO > 75 || Date.now() + espera > FIN) { console.log(`\nFin: ${vuelta} vueltas · faltan ${n} clubes · cupo de Meta usado ${USO}%`); break; }
await dormir(espera);
}
if (!PRUEBA && (cambios || Object.keys(EST.sinIG).length)) {
  for (let k = 0; k < 3; k++) { try { await escribir(id, { "formaciones-estado.json": EST }); break; } catch (e) { console.log("estado:", e.message); await dormir(3000); } }
}
