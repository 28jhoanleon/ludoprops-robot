// Bot de Telegram "Campers Props" en Cloudflare Workers: contesta al instante (Telegram le avisa por webhook).
// Comandos (solo administradores del grupo o usuarios de TG_USUARIOS):
//   /campear <link de Betano o "Equipo vs Equipo">   /campeos   /parar <número>   /ayuda
// Secretos que hay que cargar en Cloudflare (Settings → Variables and Secrets):
//   TG_TOKEN        token del bot (@BotFather)
//   TG_CHAT         id del grupo, por ejemplo -1005883278473
//   GH_TOKEN        token de GitHub con permiso "Actions: Read and write" sobre ludoprops-robot
//   WEBHOOK_SECRET  una clave inventada (letras y números), para que solo Telegram pueda hablarle al bot
//   TG_USUARIOS     (opcional) usuarios de Telegram sin @, separados por coma, que pueden dar órdenes aunque no sean admins
// Una vez cargados, abrir en el navegador:  https://<tu-worker>.workers.dev/setup?key=<WEBHOOK_SECRET>

const REPO = "28jhoanleon/ludoprops-robot";

const AYUDA = `<b>Campeo de cuotas</b> (remates y remates al arco, Betano y bet365)\n\n`
  + `/campear <i>Equipo Equipo</i> o <i>link de Betano</i>\n   Confirmo el partido y aviso acá cuando abran los mercados. Si todavía no está publicado, lo espero.\n`
  + `/stats <i>Jugador</i>  Últimos partidos y aciertos (también <i>4+</i>, <i>arco</i>, <i>atajadas</i>).\n`
  + `/campeos  Lista lo que estoy campeando.\n/parar <i>número</i>  Corta uno de la lista.\n\n`
  + `/stats lo puede usar cualquiera; el campeo, solo los administradores.`;

const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    // Configurar el webhook de Telegram (se abre una sola vez desde el navegador)
    if (url.pathname === "/setup") {
      if (!env.WEBHOOK_SECRET || url.searchParams.get("key") !== env.WEBHOOK_SECRET) return new Response("Clave incorrecta", { status: 403 });
      const faltan = ["TG_TOKEN", "TG_CHAT", "GH_TOKEN"].filter(k => !env[k]);
      if (faltan.length) return new Response("Faltan secretos: " + faltan.join(", "), { status: 500 });
      const r = await tg(env, "setWebhook", { url: url.origin + "/tg", secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: false });
      const yo = await tg(env, "getMe");
      const g = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows`, { headers: ghH(env) });
      return new Response(
        (r.ok ? "✅ Webhook listo" : "❌ Telegram: " + r.description) + "\n"
        + (yo.ok ? "✅ Bot: @" + yo.result.username : "❌ Token de Telegram inválido") + "\n"
        + (g.ok ? "✅ GitHub: acceso a Actions" : "❌ GitHub: el GH_TOKEN no tiene acceso (" + g.status + ")") + "\n",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }

    // Chequeo público: ¿el bot llega a LudoProps? (solo dice cuántos partidos ve, nada privado)
    if (url.pathname === "/s") { let out = ""; const m = { chat: { id: 0 }, message_id: 0 }; await statsJugador({ ...env, PRUEBA: 1 }, m, url.searchParams.get("q") || "", t => { out = t }); return new Response(out.replace(/<[^>]+>/g, ""), { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    if (url.pathname === "/lp") {
      const f = url.searchParams.get("f");
      if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) { const d = await fetch(LP + "dia?fecha=" + f, { headers: LPH }).then(r => r.ok ? r.json() : null).catch(() => null);
        return new Response(!d ? "sin datos" : (d.ligas || []).flatMap(l => (l.partidos || []).map(p => `${p.local && p.local.nombre} vs ${p.visita && p.visita.nombre} (${l.nombre || ""})`)).join("\n") || "0 partidos", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
      const b = await buscarPartido("zzzz yyyy"); return new Response(b.error === "sin-datos" ? "❌ LudoProps no responde desde Cloudflare" : "✅ LudoProps responde", { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    if (url.pathname !== "/tg" || req.method !== "POST") return new Response("Campers Props funcionando.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) return new Response("no", { status: 403 });

    const u = await req.json().catch(() => null);
    const m = u && u.message;
    if (m && m.text && m.text.startsWith("/")) { try { await comando(env, m); } catch (e) { console.log("Error:", e.message); } }
    return new Response("ok"); // siempre 200, para que Telegram no reintente
  }
};

const tg = async (env, metodo, body) => (await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })).json();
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
  for (const st of ["in_progress", "queued"]) { const r = await gh(env, `actions/workflows/futbol-campeo.yml/runs?status=${st}&per_page=50`); L.push(...(r.workflow_runs || [])); }
  return L.sort((a, b) => a.id - b.id);
}
// Busca el partido en LudoProps (hoy y los próximos 10 días) con las palabras que escribieron
const LP = "https://ludoprops.com/futbol/api/";
const LPH = { Accept: "application/json", "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", Referer: "https://ludoprops.com/futbol/" };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const GENERICAS = /^(eredivisie|premier|league|liga|serie|bundesliga|ligue|copa|club|real|united|city|sporting|athletic|atletico|deportivo|vs|contra)$/;
const pega = (w, n) => norm(n).split(" ").some(v => v === w || (w.length >= 5 && v.length >= 5 && (v.startsWith(w) || w.startsWith(v))));
async function buscarPartido(texto) {
  const tok = norm(texto).split(" ").filter(w => w.length >= 4 && !GENERICAS.test(w));
  if (tok.length < 2) return { error: "pocas" };
  const dias = [...Array(31)].map((_, d) => new Date(Date.now() - 3 * 3600e3 + d * 864e5).toISOString().slice(0, 10));
  const res = await Promise.all(dias.map(f => fetch(LP + "dia?fecha=" + f, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", Referer: "https://ludoprops.com/futbol/" } }).then(r => r.ok ? r.json() : null).catch(() => null)));
  if (res.every(x => !x)) return { error: "sin-datos" };
  const hall = [];
  for (const dia of res) for (const l of (dia && dia.ligas) || []) for (const p of l.partidos || []) {
    const a = p.local && p.local.nombre, b = p.visita && p.visita.nombre; if (!a || !b) continue;
    const A = tok.filter(w => pega(w, a)), B = tok.filter(w => pega(w, b));
    if (A.length && B.length && A.some(w => !B.includes(w) || A.length > 1)) hall.push({ mid: String(p.id), txt: `${a} vs ${b}`, hora: p.fecha, liga: l.nombre || "" });
  }
  // Primero los de primera: juveniles, femeninos y reservas solo si los pidieron (U21, Sub-19, Women, II…)
  const JUV = /\b(u ?\d{2}|sub ?\d{2}|women|woman|femenino|feminino|femmes|frauen|ladies|ii|b|reserves?|youth|juvenil)\b/;
  const pidioJuv = JUV.test(norm(texto));
  const pena = x => (!pidioJuv && JUV.test(norm(x.txt))) ? 1 : 0;
  hall.sort((x, y) => pena(x) - pena(y) || Date.parse(x.hora) - Date.parse(y.hora));
  return { lista: hall };
}
const cuando = iso => new Date(Date.parse(iso) - 3 * 3600e3).toLocaleString("es-AR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
// ===== /stats: historial de un jugador (lo junta el robot de la app en el gist) =====
const GIST = "https://gist.githubusercontent.com/28jhoanleon/6fec33d0d75a97cfdf4649cd2ea7a11c/raw/";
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
  return { lista: hall };
}
async function statsJugador(env, m, arg, responder) {
  const P = leerPedido(arg);
  if (!P.q) return responder("Decime el jugador: <code>/stats Nicolas Jackson</code>\nTambién podés pedir línea o mercado: <code>/stats Jackson 4+</code>, <code>/stats Jackson arco</code>, <code>/stats Courtois atajadas</code>");
  const b = await buscarJugador(P.q);
  if (b.error) return responder("No pude leer el historial ahora, probá en un rato.");
  if (!b.lista.length) return responder(`❓ No encuentro a <b>${h(P.q)}</b>. Probá con el apellido, o apellido y equipo: <code>/stats Jackson Bayern</code>`);
  const top = b.lista.filter(x => x.exacto === b.lista[0].exacto);
  if (top.length > 1 && top.length <= 6 && !top.every(x => x.n === top[0].n && x.eq === top[0].eq)) return responder("¿Cuál de estos?\n" + top.map(x => `• <code>/stats ${h(x.n)}${top.filter(y => y.n === x.n).length > 1 ? " " + h(x.eq) : ""}</code> (${h(x.eq)})`).join("\n"));
  if (top.length > 6) return responder(`Hay ${top.length} jugadores con ese nombre. Sumale el equipo: <code>/stats ${h(P.q)} Equipo</code>`);
  const J = top[0], parte = await gistJ(`jug-${parteJug(J.pid)}.json`), x = parte && parte[J.pid];
  if (!x || !x.s) return responder(`No tengo partidos de <b>${h(J.n)}</b> todavía.`);
  const s = P.s || (x.pos === "POR" ? "atajadas" : "remates");
  const serie = dec(x.s[s]); if (!serie.filter(v => v != null).length) return responder(`No tengo datos de ${MERCADO[s].toLowerCase()} de <b>${h(J.n)}</b>.`);
  const mins = decMin(x.min), ti = Array.from(x.ti || "", c => c === "." ? null : c === "1");
  const jug = serie.map((v, i) => ({ v, min: mins[i], tit: ti[i] })).filter(g => g.v != null); // del más nuevo al más viejo
  const ult = jug.slice(0, 10), prom = a => a.length ? (a.reduce((t, g) => t + g.v, 0) / a.length) : 0;
  const LIN = { remates: [0.5, 1.5, 2.5, 3.5, 4.5], al_arco: [0.5, 1.5, 2.5], atajadas: [1.5, 2.5, 3.5, 4.5], recibidas: [0.5, 1.5, 2.5], faltas: [0.5, 1.5, 2.5], entradas: [0.5, 1.5, 2.5, 3.5], tarjetas: [0.5] }[s] || [0.5, 1.5, 2.5];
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
  // Gráfico estilo StatsHub: barra verde si pasó la línea, roja si no (QuickChart lo dibuja; Telegram baja la imagen)
  const datos = ult.slice().reverse();
  const chart = { type: "bar", data: { labels: datos.map((g, i) => (i === datos.length - 1 ? "últ." : "") + (g.min != null ? ` ${g.min}'` : "")), datasets: [
    { type: "line", label: `${L + 0.5}+`, data: datos.map(() => L), borderColor: "#f5c542", borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false },
    { label: MERCADO[s], data: datos.map(g => g.v), backgroundColor: datos.map(g => g.v > L ? "#3fb950" : "#e5534b") }] },
    options: { legend: { display: false }, title: { display: true, text: `${J.n} · ${MERCADO[s]} (línea ${L + 0.5}+)`, fontColor: "#fff", fontSize: 16 },
      scales: { yAxes: [{ ticks: { beginAtZero: true, stepSize: 1, fontColor: "#ccc" }, gridLines: { color: "#333" } }], xAxes: [{ ticks: { fontColor: "#ccc" }, gridLines: { display: false } }] },
      plugins: { datalabels: { anchor: "end", align: "start", color: "#fff", font: { weight: "bold", size: 14 }, display: ctx => ctx.datasetIndex === 1 } } } };
  if (env.PRUEBA) return responder(cap + "\n[gráfico: " + datos.map(g => g.v).join(",") + " línea " + (L + 0.5) + "+]");
  const qc = await fetch("https://quickchart.io/chart/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chart, width: 700, height: 380, backgroundColor: "#16181d", format: "png" }) }).then(r => r.json()).catch(() => null);
  if (!qc || !qc.url) return responder(cap);
  const img = qc.url;
  const r = await tg(env, "sendPhoto", { chat_id: m.chat.id, photo: img, caption: cap.slice(0, 1024), parse_mode: "HTML", reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });
  if (!r.ok) return responder(cap);
}
const nombreRun = r => { const t = String(r.display_title || r.name || ""); return (/^Campeo 0 · /.test(t) ? "⏳ " : "") + (t.replace(/^Campeo \d+ · /, "") || "partido") + (/^Campeo 0 · /.test(t) ? " (buscándolo)" : ""); };

async function comando(env, m) {
  const [cmd0, ...resto] = m.text.trim().split(/\s+/);
  const [cmd, para] = cmd0.toLowerCase().split("@");
  if (!["/campear", "/esperar", "/campeos", "/parar", "/stats", "/ayuda", "/start", "/help"].includes(cmd)) return;
  if (para) { const yo = await tg(env, "getMe"); if (yo.ok && para !== yo.result.username.toLowerCase()) return; } // era para otro bot
  if (String(m.chat.id) !== String(env.TG_CHAT) && m.chat.type !== "private") return; // solo en tu grupo (o por privado)
  const arg = resto.join(" ").trim();
  const responder = text => tg(env, "sendMessage", { chat_id: m.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });

  if (["/ayuda", "/start", "/help"].includes(cmd)) return responder(AYUDA);
  if (cmd === "/stats") { try { return await statsJugador(env, m, arg, responder); } catch (e) { console.log("stats:", e.message); return responder("No pude armar las estadísticas, probá de nuevo."); } } // para todos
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
      if (!b.lista.length) { await esperar(); return responder(`⏳ Todavía no encuentro <b>${h(textoLink)}</b> en los próximos 30 días.\nLo sigo buscando cada hora durante una semana y, cuando aparezca, lo campeo y aviso acá.\nSi lo escribiste mal, cortalo con /campeos y /parar.`); }
      const p = b.lista[0], otros = b.lista.slice(1, 4);
      await lanzar({ mid: p.mid, txt: p.txt, hora: p.hora, link: esBetano ? link : "" });
      return responder(`🔔 Campeo <b>${h(p.txt)}</b>\n📅 ${h(cuando(p.hora))}${p.liga ? " · " + h(p.liga) : ""}\nAviso acá cuando Betano o bet365 abran remates o remates al arco.`
        + (otros.length ? `\n\nOjo, también encontré: ${otros.map(o => `${h(o.txt)} (${h(cuando(o.hora))})`).join(", ")}. Si era otro, /parar y escribilo más específico.` : ""));
    }
    if (cmd === "/campeos") {
      const L = await activos(env);
      return responder(L.length ? "<b>Campeando ahora:</b>\n" + L.map((r, i) => `${i + 1}. ${h(nombreRun(r))}`).join("\n") + "\n\nPara cortar uno: <code>/parar número</code>" : "No estoy campeando nada ahora.");
    }
    if (cmd === "/parar") {
      const L = await activos(env), n = parseInt(arg, 10);
      if (!n || !L[n - 1]) return responder(L.length ? "Decime cuál con el número de /campeos, por ejemplo <code>/parar 1</code>." : "No estoy campeando nada ahora.");
      await gh(env, `actions/runs/${L[n - 1].id}/cancel`, { method: "POST" });
      return responder(`⏹️ Corté el campeo de <b>${h(nombreRun(L[n - 1]))}</b>.`);
    }
  } catch (e) { console.log("Error:", e.message); return responder("No pude hacerlo, probá de nuevo en un rato."); }
}
