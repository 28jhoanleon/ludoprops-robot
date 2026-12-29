// Campeo de cuotas: mira un partido y avisa al celu y al grupo cuando bet365
// abre los mercados de jugadores (remates, al arco, faltas…). Lo pide la web con el botón 🔔 de Partidos.
// GitHub corta un trabajo a las 6 horas: si el partido todavía no empezó, el robot se vuelve a disparar solo.
import { avisar as avisarApp, gistId, escribir, borrar, leer } from "./lib.mjs";
// Cada aviso va a la app (push) y, si están los secretos TG_TOKEN y TG_CHAT, también a un grupo de Telegram
const TG_TOKEN = (process.env.TG_TOKEN || "").trim(), TG_CHAT = (process.env.TG_CHAT || "").trim(), TG_TEMA = (process.env.TG_TEMA || "").trim(); // TG_TEMA: tema del grupo (vacío = General)
async function telegram(titulo, cuerpo, url) {
  if (!TG_TOKEN || !TG_CHAT) return;
  const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = { chat_id: TG_CHAT, parse_mode: "HTML", disable_web_page_preview: true, text: `<b>${h(titulo)}</b>\n${h(cuerpo.replace(/ Tocá para ir al partido\./, ""))}` };
  if (/^\d+$/.test(TG_TEMA) && TG_TEMA !== "1") body.message_thread_id = +TG_TEMA;
  // Un botón por cada casa que aparece en el aviso (si tengo su link); si no, el link que vino
  const bot = [];
  if (typeof LINKS !== "undefined") { const txt = titulo + " " + cuerpo;
    if (/betano/i.test(txt) && /^https:\/\//.test(LINKS.betano || "")) bot.push({ text: "Ir a Betano", url: LINKS.betano });
    if (/bet365/i.test(txt) && /^https:\/\//.test(LINKS.b365 || "")) bot.push({ text: "Ir a bet365", url: LINKS.b365 }); }
  if (!bot.length && /^https:\/\//.test(url || "")) bot.push({ text: /bet365/.test(url) ? "Ir a bet365" : /betano/.test(url) ? "Ir a Betano" : "Abrir", url });
  if (bot.length) body.reply_markup = { inline_keyboard: [bot] };
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (j.ok) return; console.log("Telegram:", j.description); if (r.status < 500 && r.status !== 429) return; } catch (e) { console.log("Telegram:", e.message) }
    await new Promise(r => setTimeout(r, 3000));
  }
}
async function avisar(titulo, cuerpo, tag, url, canal) { await telegram(titulo, cuerpo, url); return avisarApp(titulo, cuerpo, tag, url, canal) }
let { MID, TXT = "el partido", HORA, RONDA = "0", LINK = "", GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
if (!/^\d+$/.test(MID || "")) throw new Error("Partido inválido");
// MID = 0: el partido todavía no está en la app. Lo busco en LudoProps (próximos 30 días) por los equipos del link de Betano;
// si todavía no lo publicaron, reviso cada hora hasta que aparezca. Cada turno dura ~5,6 h y se encadena (hasta 200 turnos ≈ 46 días),
// así se pueden campear partidos de dentro de varias semanas (bet365 abre algunos mercados con mucha anticipación).
const URL_FUTBOL = process.env.LP_FUTBOL_URL || "https://ludoprops.com/futbol/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const get = async ruta => { const r = await fetch(URL_FUTBOL + "api/" + ruta, { headers: { "User-Agent": UA, Accept: "application/json", Referer: URL_FUTBOL } }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
const dormir = ms => new Promise(r => setTimeout(r, ms));
const MERC = [["remates", 1.5, "remates"], ["al_arco", 0.5, "remates al arco"]]; // solo lo que le interesa: remates y al arco
const CASAS = { b365: ["b365", "🟢 bet365"] }; // Betano salió del campeo (25/12, pedido de Jhoan: llegaba tarde o no llegaba, y el campeo quedaba abierto esperándolo). Su link solo sirve para encontrar el partido
const inicio = Date.now(), limite = inicio + 5.6 * 3600e3;
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const tokLink = norm(String(LINK).replace(/^.*cuotas-de-partido\//, "").replace(/\/\d+\/?.*$/, "")).split(" ").filter(w => w.length >= 4 && !/^(eredivisie|premier|league|liga|serie|bundesliga|ligue|copa|club|rotterdam|enschede)$/.test(w));
const pega = (w, n) => norm(n).split(" ").some(v => v === w || (w.length >= 5 && v.length >= 5 && (v.startsWith(w) || w.startsWith(v))));
async function buscar() {
  for (let d = 0; d <= 30; d++) {
    const f = new Date(Date.now() - 3 * 3600e3 + d * 864e5).toISOString().slice(0, 10);
    const dia = await get("dia?fecha=" + f).catch(() => null); await dormir(600);
    for (const l of (dia && dia.ligas) || []) for (const p of l.partidos || []) {
      const a = p.local && p.local.nombre, b = p.visita && p.visita.nombre;
      if (/\b(w|women|woman|womens|femenino|femenina|feminino|femmes|frauen|ladies|wsl|nwsl|liga f|fem)\b/.test(norm(a + " " + b + " " + (l.nombre || "")))) continue; // femenino: nunca
      if (a && b && tokLink.some(w => pega(w, a)) && tokLink.some(w => pega(w, b))) return { mid: String(p.id), txt: `${a} vs ${b}`, hora: p.fecha };
    }
  }
  return null;
}
const url0 = "./futbol/";
if (MID === "0") {
  if (!tokLink.length) throw new Error("Sin link para buscar el partido");
  let m = null, vueltas = 0;
  while (!m && Date.now() < limite - 70 * 60e3) { vueltas++; m = await buscar(); if (!m) { console.log("Todavía no está en LudoProps; reviso en una hora."); await dormir(60 * 60e3); } }
  if (!m) { // sigo buscando en otro turno (hasta ~7 días: 30 turnos); si no aparece, aviso y dejo de buscar
    if (+RONDA >= 30) { await avisar("❓ No apareció " + TXT, "Lo busqué una semana y no está en LudoProps. Revisá cómo está escrito o pedilo de nuevo más cerca del partido.", "campeo-busca", url0, "futbol"); process.exit(0); }
    if (+RONDA < 200 && GITHUB_TOKEN) await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/futbol-campeo.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + GITHUB_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { mid: "0", txt: TXT, hora: "", link: LINK, ronda: String(+RONDA + 1) } }) });
    process.exit(0);
  }
  console.log("Lo encontré:", m.txt, m.hora, m.mid);
  if (+RONDA > 0 || vueltas > 1) { const f = new Date(Date.parse(m.hora) - 3 * 3600e3); await avisar("🔎 Apareció " + m.txt, `Juegan el ${f.getUTCDate()}/${f.getUTCMonth() + 1} a las ${String(f.getUTCHours()).padStart(2, "0")}:${String(f.getUTCMinutes()).padStart(2, "0")}. Ahora campeo sus mercados.`, "campeo-busca", url0, "futbol"); }
  MID = m.mid; TXT = m.txt; HORA = m.hora;
}
const fin = HORA ? Date.parse(HORA) : inicio + 24 * 3600e3;
const url = "./futbol/";
// Link del partido en cada casa (lo da LudoProps; el de Betano también puede venir pegado desde la app): el aviso abre la casa directo
const LINKS = { betano: /^https:\/\/(www\.)?betano\.bet\.ar\//.test(LINK) ? LINK : "", b365: "" };

// bet365 también desde Odds-API.io (lo publica semanas antes que LudoProps). Solo le pido Bet365, la casa elegida en el plan.
const OA_KEY = (process.env.ODDSAPI_KEY || "").trim(), OA = "https://api.odds-api.io/v3";
const OA_MERC = { remates: "Player Shots", al_arco: "Player Shots on Target" };
let oaId = /^oa\d+$/.test(String(MID)) ? String(MID).slice(2) : null; // "oa123": partido que solo está en Odds-API
const SOLO_OA = !!oaId;
const nrm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const GENOA = /^(fc|cf|ac|as|sc|ss|ssc|afc|cd|ud|rc|rcd|club|calcio|de|the|and|07|1)$/;
let ultOA = 0; // última vez que Odds-API respondió (para saber entre qué horas abrió bet365)
async function bet365OA() {
  if (!OA_KEY) return null;
  try {
    if (!oaId) {
      const [a, b] = String(TXT).split(/\s+vs\.?\s+/i).map(x => nrm(x).split(" ").filter(w => w.length > 2 && !GENOA.test(w)));
      if (!a || !b || !a.length || !b.length) return null;
      const t0 = HORA ? Date.parse(HORA) : Date.now(), iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
      const r = await fetch(`${OA}/events?apiKey=${OA_KEY}&sport=football&bookmaker=Bet365&from=${iso(t0 - 18 * 3600e3)}&to=${iso(t0 + 18 * 3600e3)}&limit=2000`);
      const L = await r.json(); const ev = (Array.isArray(L) ? L : []).find(e => { const h = nrm(e.home), w = nrm(e.away); return (a.some(x => h.includes(x)) && b.some(x => w.includes(x))) || (a.some(x => w.includes(x)) && b.some(x => h.includes(x))); });
      if (!ev) { console.log("Odds-API: todavía no tiene el partido"); return null; }
      oaId = ev.id; console.log("Odds-API:", ev.home, "vs", ev.away, ev.id);
    }
    const o = await (await fetch(`${OA}/odds?apiKey=${OA_KEY}&eventId=${oaId}&bookmakers=Bet365`)).json();
    // Link del partido en bet365 (Odds-API lo da en .com; en Argentina es bet365.bet.ar con la misma ruta)
    const u = o.urls && o.urls.Bet365; if (u && /^https:\/\/(www\.)?bet365\./.test(u) && !LINKS.b365) LINKS.b365 = u.replace(/^https:\/\/(www\.)?bet365\.[a-z.]+/, "https://www.bet365.bet.ar");
    const M = (o.bookmakers || {}).Bet365 || [], R = {};
    for (const [s, nom] of Object.entries(OA_MERC)) { const m = M.find(x => x.name === nom); if (m) { R[s] = new Set((m.odds || []).map(x => x.label)).size;
      const u = m.updatedAt || m.updated_at || m.lastUpdate || m.last_update || (m.odds && m.odds[0] && (m.odds[0].updatedAt || m.odds[0].updated_at)); if (u) (R.__u = R.__u || {})[s] = u;
      if (!globalThis.__vistoForma) { globalThis.__vistoForma = 1; console.log("Odds-API forma del mercado:", Object.keys(m).join(","), "| cuota:", Object.keys((m.odds || [])[0] || {}).join(",")); } } }
    return R;
  } catch (e) { console.log("Odds-API:", e.message); return null; }
}

// Qué mercados tiene abiertos cada casa ahora: { betano: {remates: 18, …}, b365: {…} } (jugadores con cuota)
async function estado(soloOA) {
  const E = { betano: {}, b365: {} };
  const oa = await bet365OA();
  if (oa) { for (const [s, n] of Object.entries(oa)) if (s !== "__u") E.b365[s] = Math.max(E.b365[s] || 0, n); if (oa.__u) E.__u = oa.__u; ultOA = Date.now(); }
  if (SOLO_OA || soloOA) return oa ? E : null; // soloOA: vuelta rápida de 1 minuto, LudoProps se mira cada 4 // LudoProps no lo tiene: solo bet365
  for (const [s, L] of MERC) {
    const c = await get(`cuotas?id=${MID}&stat=${s}&linea=${L}`).catch(() => null);
    if (s === "remates" && c && c.soporta === false) return oa || OA_KEY ? E : null; // LudoProps no tiene cuotas para este partido (sigo con bet365 por Odds-API, aunque todavía no lo haya publicado)
    for (const k of Object.keys(CASAS)) { const u = c && c.casas && c.casas[k] && c.casas[k].url; if (u && /^https:\/\//.test(u) && !LINKS[k]) LINKS[k] = u; }
    const cuenta = {}; for (const o of Object.values((c && c.jugadores) || {})) for (const k of Object.keys(CASAS)) if (+o[k] > 1) cuenta[k] = (cuenta[k] || 0) + 1;
    for (const k of Object.keys(cuenta)) E[k][s] = Math.max(E[k][s] || 0, cuenta[k]);
    await dormir(800);
  }
  return E;
}
const faltan = k => MERC.map(([, , n]) => n).filter(n => !(visto[k] && visto[k].has(n))); // si abre uno solo, el campeo sigue por el otro
const abiertos = m => MERC.filter(([s]) => (m[s] || 0) >= 3).map(([s, , n]) => n);

// Estado visible para /campeos en el grupo (un archivo por campeo; se borra al terminar)
let GID = null; try { GID = await gistId(); } catch (e) { console.log("abiertos:", e && e.message) }
async function guardarEstado(E, fin) {
  if (!GID) return;
  const nombre = `campeo-${String(MID).replace(/[^\w]/g, "")}.json`;
  try {
    if (fin) await borrar(GID, [nombre]);
    else await escribir(GID, { [nombre]: { txt: TXT, hora: HORA || null, ts: Date.now(), casas: Object.fromEntries(Object.keys(CASAS).map(k => [k, { ab: visto[k] && visto[k].size ? 1 : 0, m: (E && E[k]) || {} }])) } });
  } catch (e) { console.log("estado:", e.message); }
}
let E0 = await estado();
if (!E0) { if (RONDA === "0") await avisar("🔔 No puedo campear " + TXT, SOLO_OA ? "No encuentro el partido en bet365 (Odds-API)." : "LudoProps no publica cuotas de jugadores para este partido.", "campeo-" + MID, url, "futbol"); process.exit(0); }
// visto[casa]: mercados ya avisados de esa casa. Cada mercado (remates, al arco) se avisa por separado;
// la casa queda "lista" (avisado) recién cuando abrió todos.
const visto = {}, avisado = {};
const marcar = (k, E) => { for (const n of abiertos(E[k] || {})) (visto[k] = visto[k] || new Set()).add(n); if (visto[k] && visto[k].size >= MERC.length) avisado[k] = 1; };
for (const k of Object.keys(CASAS)) marcar(k, E0);
await guardarEstado(E0);
let ultimaEscritura = Date.now(), vuelta = 0;
if (RONDA === "0") {
  const ya = Object.keys(CASAS).filter(k => visto[k]).map(k => `${CASAS[k][1]}: ${abiertos(E0[k]).join(", ")}`);
  console.log("Arranco. Ya abiertos:", ya.join(" · ") || "ninguno");
  if (ya.length) await avisar("🔔 Ya hay mercados en " + TXT, ya.join(" · ") + (faltan("b365").length ? ` · sigo mirando ${faltan("b365").join(" y ")}` : ""), "campeo-" + MID, LINKS[Object.keys(CASAS).find(k => visto[k])] || url, "futbol");
}
while (Object.keys(CASAS).some(k => !avisado[k]) && Date.now() < Math.min(fin, limite)) {
  await dormir(60e3); vuelta++;
  const antesOA = ultOA;
  // bet365 por Odds-API cada 1 minuto; también por LudoProps cada 4
  const rapida = OA_KEY && vuelta % 4 !== 0;
  const E = await estado(rapida).catch(() => null); if (!E) continue;
  const escribir1 = Date.now() - ultimaEscritura > 12 * 60e3; // cada ~12 min alcanza (o enseguida si alguna casa abrió)
  for (const k of Object.keys(CASAS)) {
    const ab = abiertos(E[k]).filter(n => !(visto[k] && visto[k].has(n))); if (avisado[k] || !ab.length) continue;
    marcar(k, E);
    const n = Math.max(...MERC.filter(([, , nm]) => ab.includes(nm)).map(([st]) => E[k][st] || 0));
    console.log(`${CASAS[k][1]} abrió: ${ab.join(", ")}`);
    ultimaEscritura = 0; // que se vea enseguida en /campeos
    // Velocidad (solo para nosotros, no va al grupo): a qué hora lo vi, cuándo había mirado antes sin el mercado y, si Odds-API lo dice, cuándo lo cargó bet365
    const hhmm = ms => new Date(ms - 3 * 3600e3).toISOString().slice(11, 16);
    const st0 = MERC.find(([, , nm]) => ab.includes(nm))[0], upd = E.__u && E.__u[st0] ? Date.parse(E.__u[st0]) : null;
    const vel = k === "b365" && antesOA ? { visto: Date.now(), antes: antesOA, upd: isNaN(upd) ? null : upd } : null;
    if (vel) { console.log(`Velocidad bet365: visto ${hhmm(vel.visto)}, revisión anterior sin mercado ${hhmm(vel.antes)}${vel.upd ? ", Odds-API lo actualizó " + hhmm(vel.upd) : ""}`);
      try { const V = (await leer(GID, "velocidad.json")) || { L: [] }; V.L.push({ mid: MID, txt: TXT, casa: k, merc: st0, ...vel }); V.L = V.L.slice(-300); await escribir(GID, { "velocidad.json": V }); } catch (e) { console.log("velocidad:", e.message); } }
    await avisar(`${CASAS[k][1]} abrió ${ab[0]}`, `${TXT}: ${ab.join(" y ")} (${n} jugadores con cuota).${faltan(k).length ? ` Sigo mirando ${faltan(k).join(" y ")}.` : ""} Tocá para ir al partido.`, "campeo-" + MID + "-" + k + "-" + ab.join("-").replace(/\s+/g, ""), LINKS[k] || url, "futbol");
  }
  if (escribir1 || ultimaEscritura === 0) { await guardarEstado(E); ultimaEscritura = Date.now(); }
}
// Se terminó el turno de 6 horas y el partido todavía no empezó: me vuelvo a disparar
const sigue = Object.keys(CASAS).some(k => !avisado[k]) && Date.now() < fin - 10 * 60e3 && +RONDA < 200 && !!GITHUB_TOKEN;
if (!sigue) await guardarEstado(null, true); // terminó: ya no aparece en /campeos
if (sigue) {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/futbol-campeo.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + GITHUB_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { mid: MID, txt: TXT, hora: HORA || "", link: LINK, ronda: String(+RONDA + 1) } }) });
  console.log("Sigo en otro turno:", r.status);
}
