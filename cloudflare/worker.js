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
  + `/campeos  Lista lo que estoy campeando.\n/parar <i>número</i>  Corta uno de la lista.\n\n`
  + `Solo obedezco a los administradores del grupo.`;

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
const nombreRun = r => { const t = String(r.display_title || r.name || ""); return (/^Campeo 0 · /.test(t) ? "⏳ " : "") + (t.replace(/^Campeo \d+ · /, "") || "partido") + (/^Campeo 0 · /.test(t) ? " (buscándolo)" : ""); };

async function comando(env, m) {
  const [cmd0, ...resto] = m.text.trim().split(/\s+/);
  const [cmd, para] = cmd0.toLowerCase().split("@");
  if (!["/campear", "/esperar", "/campeos", "/parar", "/ayuda", "/start", "/help"].includes(cmd)) return;
  if (para) { const yo = await tg(env, "getMe"); if (yo.ok && para !== yo.result.username.toLowerCase()) return; } // era para otro bot
  if (String(m.chat.id) !== String(env.TG_CHAT) && m.chat.type !== "private") return; // solo en tu grupo (o por privado)
  const arg = resto.join(" ").trim();
  const responder = text => tg(env, "sendMessage", { chat_id: m.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });

  if (["/ayuda", "/start", "/help"].includes(cmd)) return responder(AYUDA);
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
