// Bot de Telegram: lee los comandos del grupo (cada ~5 minutos, lo corre GitHub Actions) y maneja el campeo de cuotas.
// Solo obedece a los administradores del grupo (y a los usuarios de TG_USUARIOS, separados por coma).
//   /campear <link de Betano o "Equipo vs Equipo">  → empieza a campear remates y remates al arco
//   /campeos                                         → lista los campeos activos
//   /parar <número>                                  → corta un campeo de la lista
//   /ayuda                                           → esta ayuda
const T = (process.env.TG_TOKEN || "").trim(), CHAT = (process.env.TG_CHAT || "").trim();
const EXTRA = (process.env.TG_USUARIOS || "").split(",").map(s => s.trim().replace(/^@/, "").toLowerCase()).filter(Boolean);
const GH = process.env.GITHUB_TOKEN, REPO = process.env.GITHUB_REPOSITORY;
if (!T || !CHAT) { console.log("Faltan TG_TOKEN o TG_CHAT"); process.exit(0); }
const tg = async (m, body) => { const r = await fetch(`https://api.telegram.org/bot${T}/${m}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }); return r.json(); };
const gh = async (ruta, op = {}) => { const r = await fetch(`https://api.github.com/repos/${REPO}/${ruta}`, { ...op, headers: { Authorization: "Bearer " + GH, Accept: "application/vnd.github+json", "Content-Type": "application/json" } }); return r.status === 204 || r.status === 202 ? {} : r.json().catch(() => ({})); };
const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const up = await tg("getUpdates", { timeout: 0, allowed_updates: ["message"] });
if (!up.ok) { console.log("getUpdates:", up.description); process.exit(0); }
const msgs = up.result.filter(u => u.message && u.message.text && u.message.text.startsWith("/"));
console.log(`${up.result.length} novedades, ${msgs.length} comandos`);
if (!up.result.length) process.exit(0);

const yo = (await tg("getMe")).result || {};
let admins = null;
const esAdmin = async u => {
  if (u.username && EXTRA.includes(u.username.toLowerCase())) return true;
  if (!admins) { const a = await tg("getChatAdministrators", { chat_id: CHAT }); admins = new Set(((a.ok && a.result) || []).map(x => x.user.id)); }
  return admins.has(u.id);
};
const activos = async () => {
  const L = [];
  for (const st of ["in_progress", "queued"]) { const r = await gh(`actions/workflows/futbol-campeo.yml/runs?status=${st}&per_page=50`); L.push(...(r.workflow_runs || [])); }
  return L.sort((a, b) => a.id - b.id);
};
const nombreRun = r => String(r.display_title || r.name || "").replace(/^Campeo \d+ · /, "") || "partido";
const AYUDA = `<b>Campeo de cuotas</b> (remates y remates al arco, Betano y bet365)\n\n`
  + `/campear <i>link de Betano</i> o <i>Equipo vs Equipo</i>\n   Aviso acá cuando abran los mercados.\n`
  + `/campeos  Lista lo que estoy campeando.\n/parar <i>número</i>  Corta uno de la lista.\n\n`
  + `Leo los comandos cada ~5 minutos. Solo obedezco a los administradores del grupo.`;

for (const u of msgs) {
  const m = u.message, ok = String(m.chat.id) === CHAT || m.chat.type === "private";
  const [cmd0, ...resto] = m.text.trim().split(/\s+/); const [cmd, para] = cmd0.toLowerCase().split("@");
  if (para && yo.username && para !== yo.username.toLowerCase()) continue; // comando para otro bot
  const arg = resto.join(" ").trim();
  const responder = text => tg("sendMessage", { chat_id: m.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}) });
  if (!["/campear", "/campeos", "/parar", "/ayuda", "/start", "/help"].includes(cmd)) continue;
  if (!ok) continue;
  if (["/ayuda", "/start", "/help"].includes(cmd)) { await responder(AYUDA); continue; }
  if (!(await esAdmin(m.from))) { await responder("Solo los administradores del grupo pueden darme órdenes."); continue; }
  try {
    if (cmd === "/campear") {
      if (!arg) { await responder("Pasame el partido: <code>/campear https://www.betano.bet.ar/…</code> o <code>/campear Feyenoord vs Twente</code>"); continue; }
      const link = (arg.match(/https:\/\/\S+/) || [])[0] || "";
      const esBetano = /^https:\/\/(www\.)?betano\.bet\.ar\/.*cuotas-de-partido\//.test(link);
      if (link && !esBetano) { await responder("Con links solo puedo usar los de un partido de Betano (los que dicen <i>cuotas-de-partido</i>). Si no, escribí los equipos: <code>/campear Feyenoord vs Twente</code>"); continue; }
      const texto = esBetano ? link : arg.replace(/\s+(vs?\.?|contra|-|–)\s+/gi, " ");
      const txt = esBetano ? decodeURIComponent(link.replace(/^.*cuotas-de-partido\//, "").replace(/\/\d+\/?.*$/, "")).replace(/-/g, " ") : arg;
      await gh("actions/workflows/futbol-campeo.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main", inputs: { mid: "0", txt, hora: "", link: texto, ronda: "0" } }) });
      await responder(`🔔 Listo, campeo <b>${h(txt)}</b>.\nBusco el partido y aviso acá cuando Betano o bet365 abran remates o remates al arco.`);
    } else if (cmd === "/campeos") {
      const L = await activos();
      await responder(L.length ? "<b>Campeando ahora:</b>\n" + L.map((r, i) => `${i + 1}. ${h(nombreRun(r))}`).join("\n") + "\n\nPara cortar uno: <code>/parar número</code>" : "No estoy campeando nada ahora.");
    } else if (cmd === "/parar") {
      const L = await activos(), n = parseInt(arg, 10);
      if (!n || !L[n - 1]) { await responder(L.length ? "Decime cuál con el número de /campeos, por ejemplo <code>/parar 1</code>." : "No estoy campeando nada ahora."); continue; }
      await gh(`actions/runs/${L[n - 1].id}/cancel`, { method: "POST" });
      await responder(`⏹️ Corté el campeo de <b>${h(nombreRun(L[n - 1]))}</b>.`);
    }
  } catch (e) { console.log("Error:", e.message); await responder("No pude hacerlo, probá de nuevo en un rato."); }
}
// Marco como leídas todas las novedades
await tg("getUpdates", { offset: up.result[up.result.length - 1].update_id + 1, timeout: 0 });
