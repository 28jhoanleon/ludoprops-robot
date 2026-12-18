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
  + `/campear <i>Equipo vs Equipo</i> o <i>link de Betano</i>\n   Aviso acá cuando abran los mercados.\n`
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
const nombreRun = r => String(r.display_title || r.name || "").replace(/^Campeo \d+ · /, "") || "partido";

async function comando(env, m) {
  const [cmd0, ...resto] = m.text.trim().split(/\s+/);
  const [cmd, para] = cmd0.toLowerCase().split("@");
  if (!["/campear", "/campeos", "/parar", "/ayuda", "/start", "/help"].includes(cmd)) return;
  if (para) { const yo = await tg(env, "getMe"); if (yo.ok && para !== yo.result.username.toLowerCase()) return; } // era para otro bot
  if (String(m.chat.id) !== String(env.TG_CHAT) && m.chat.type !== "private") return; // solo en tu grupo (o por privado)
  const arg = resto.join(" ").trim();
  const responder = text => tg(env, "sendMessage", { chat_id: m.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });

  if (["/ayuda", "/start", "/help"].includes(cmd)) return responder(AYUDA);
  if (!(await esAdmin(env, env.TG_CHAT, m.from))) return responder("Solo los administradores del grupo pueden darme órdenes.");

  try {
    if (cmd === "/campear") {
      if (!arg) return responder("Pasame el partido: <code>/campear Feyenoord vs Twente</code> o el link de Betano.");
      const link = (arg.match(/https:\/\/\S+/) || [])[0] || "";
      const esBetano = /^https:\/\/(www\.)?betano\.bet\.ar\/.*cuotas-de-partido\//.test(link);
      if (link && !esBetano) return responder("Con links solo puedo usar los de un partido de Betano (los que dicen <i>cuotas-de-partido</i>). Si no, escribí los equipos: <code>/campear Feyenoord vs Twente</code>");
      const texto = esBetano ? link : arg.replace(/\s+(vs?\.?|contra|-|–)\s+/gi, " ");
      const txt = esBetano ? decodeURIComponent(link.replace(/^.*cuotas-de-partido\//, "").replace(/\/\d+\/?.*$/, "")).replace(/-/g, " ") : arg;
      await gh(env, "actions/workflows/futbol-campeo.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main", inputs: { mid: "0", txt, hora: "", link: texto, ronda: "0" } }) });
      return responder(`🔔 Listo, campeo <b>${h(txt)}</b>.\nBusco el partido y aviso acá cuando Betano o bet365 abran remates o remates al arco.`);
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
