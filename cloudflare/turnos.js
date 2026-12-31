// Reparto de una jugada por turnos: el admin la carga por privado (/jugada), la gente se anota con un botón
// y el bot la va pasando por privado de a pocos, para que no entren todos juntos y se muera la cuota.
// Es un Durable Object: una sola instancia atiende todos los toques de a uno y tiene su propio reloj (alarm).
// La jugada no se guarda acá: solo el número del mensaje del admin, que se copia a cada uno en su turno.

import { futFallas, futNuevo, futHoy, futMover, futEstado } from "./futuro.js"; // los tickets de "futuro" también se guardan en esta fila
const GRUPO_LISTO = false; // false = solo pruebas en privado; no puede publicar nada en el grupo

const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const OPC = { n: [1, 2, 3, 4, 5, 8], cada: [1, 2, 3, 5, 10], insc: [1, 3, 5, 10, 15] };
const hhmm = ms => { const d = new Date(ms - 3 * 3600e3); return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
const MIN = 60e3, FIN = ["fin", "cortada"];
const nom = f => [f.first_name, f.last_name].filter(Boolean).join(" ").slice(0, 40) || f.username || "Alguien";
const mezclar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pers = n => n === 1 ? "1 persona" : n + " personas", mins = n => n === 1 ? "1 minuto" : n + " minutos";

export class Turnos {
  constructor(state, env) { this.s = state.storage; this.env = env; this.cola = Promise.resolve(); }
  // Todo pasa de a uno, también el reloj: dos toques a la vez nunca pisan la fila
  turno(f) { const p = this.cola.then(f); this.cola = p.catch(() => {}); return p; }
  async fetch(req) {
    const b = await req.json();
    try { const r = await this.turno(() => this[{ empezar: "empezar", msg: "mensaje", cb: "boton", anotar: "porLink", cupo: "cupo", futNuevo: "fNuevo", futHoy: "fHoy", futMover: "fMover", futEstado: "fEstado", futFallas: "fFallas" }[b.t]](b)); return Response.json(r || {}); }
    catch (e) { console.log("turnos:", e.message); return Response.json({ error: 1 }); }
  }
  alarm() { return this.turno(() => this.reloj()); }

  async tg(metodo, body) {
    for (let i = 0; ; i++) {
      const r = await fetch(`https://api.telegram.org/bot${this.env.TG_TOKEN}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json()).catch(e => ({ ok: false, error_code: 0, description: e.message }));
      const espera = r.parameters && r.parameters.retry_after;
      if (r.ok || i || !(espera <= 10)) return r;
      await new Promise(ok => setTimeout(ok, espera * 1000 + 200)); // Telegram pidió aflojar
    }
  }
  decir(chat, text, extra = {}) { return this.tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra }); }
  async link(id) { let u = await this.s.get("bot"); if (!u) { const r = await this.tg("getMe", {}); u = r.ok ? r.result.username : ""; if (u) await this.s.put("bot", u); } return `https://t.me/${u}?start=j_${id}`; }
  fNuevo({ x }) { return futNuevo(this.s, x); }
  fHoy({ h }) { return futHoy(this.s, h); }
  fMover() { return futMover(this.s, (m, b) => this.tg(m, b)); }
  fFallas() { return futFallas(this.s); }
  fEstado() { return futEstado(this.s, (m, b) => this.tg(m, b)); }
  // Tope de usos por día (hora argentina), por persona y entre todos: { ok: 1 } o { ok: 0, por: "yo" | "todos" }
  async cupo({ u, k, max: [yo, todos] }) {
    const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), v = await this.s.get("cupo:" + k), C = v && v.dia === dia ? v : { dia, n: 0, u: {} };
    if (C.n >= todos) return { ok: 0, por: "todos" }; if ((C.u[u] || 0) >= yo) return { ok: 0, por: "yo" };
    C.n++; C.u[u] = (C.u[u] || 0) + 1; await this.s.put("cupo:" + k, C); return { ok: 1 };
  }
  leer(id) { return this.s.get("j:" + id); }
  async guardar(j) { await this.s.put("j:" + j.id, j); await this.despertar(); }
  async todos() { return [...(await this.s.list({ prefix: "j:" })).values()]; }
  // El reloj suena para lo que venga primero entre todas las jugadas
  async despertar() {
    const t = (await this.todos()).flatMap(j => [j.prox, j.sucia, j.cola && j.cola.length ? Date.now() : null, FIN.includes(j.fase) || j.fase === "borrador" ? j.ts + 48 * 60 * MIN : null]).filter(Boolean);
    if (t.length) await this.s.setAlarm(Math.max(Date.now() + 50, Math.min(...t))); else await this.s.deleteAlarm();
  }

  // ---------- El admin carga la jugada ----------
  async empezar({ u }) {
    await this.s.put("esp:" + u.id, Date.now());
    await this.decir(u.id, "🎟️ Mandame la jugada en <b>un solo mensaje</b>: texto, link o foto.\nLa van a recibir tal cual la mandes.");
  }
  async mensaje({ m }) {
    const k = "esp:" + m.from.id, t = await this.s.get(k); if (!t) return;
    await this.s.delete(k); if (Date.now() - t > 30 * MIN) return;
    const j = { id: Array.from(crypto.getRandomValues(new Uint8Array(6)), x => (x % 36).toString(36)).join(""), ts: Date.now(), admin: m.from.id, src: m.message_id, n: 3, cada: 3, insc: 5, fase: "borrador", anot: [], idx: 0, desde: 0 };
    const r = await this.decir(j.admin, this.txtAdmin(j), { reply_markup: this.botAdmin(j) }); if (r.ok) j.panel = r.result.message_id;
    await this.guardar(j); return { ok: 1 };
  }
  txtAdmin(j) {
    const N = j.anot.length, R = j.anot.filter(a => a.r === "entre").length, B = j.anot.filter(a => a.r === "bajo"), P = j.prueba ? "🧪 <b>Prueba</b> · " : "";
    const est = `Ya la tienen <b>${j.anot.filter(a => a.ok).length} de ${N}</b> · entraron ${R}${B.length ? `\n📉 Dicen que bajó: ${B.map(a => h(a.n)).join(", ")}` : ""}`;
    if (j.fase === "borrador") return `¿Cómo la reparto?\n\n👥 De a <b>${pers(j.n)}</b>\n⏱ Cada <b>${mins(j.cada)}</b>\n📝 <b>${mins(j.insc)}</b> para anotarse\n\n<i>Tocá los botones para cambiarlo.</i>`;
    if (j.fase === "anota") return `${P}📝 <b>Anotándose</b> hasta las ${hhmm(j.prox)}\nVan <b>${N}</b>`;
    if (j.fase === "reparte") return `${P}▶️ <b>Repartiendo</b>, de a ${j.n} cada ${j.cada} min\n${est}\nPróximos a las ${hhmm(j.prox)}`;
    if (j.fase === "pausa") return `${P}⏸ <b>En pausa</b>${j.motivo ? "\n" + j.motivo : ""}\n${est}`;
    return `${P}${j.fase === "cortada" ? "⏹️ <b>Cortada</b>" : "🏁 <b>Terminó</b>"}\n${N ? est : "No se anotó nadie."}`;
  }
  botAdmin(j) {
    const b = (text, a) => ({ text, callback_data: `J|${j.id}|${a}` });
    const K = { borrador: [[b(`👥 De a ${j.n}`, "n"), b(`⏱ Cada ${j.cada} min`, "cada")], [b(`📝 ${j.insc} min para anotarse`, "insc")], [b("🧪 Probar acá (no va al grupo)", "prueba")], ...(GRUPO_LISTO ? [[b("✅ Mandar al grupo", "grupo")]] : []), [b("❌ Cancelar", "cancelar")]],
      anota: [[b("▶️ Empezar ya", "ya"), b("⏹ Cortar", "cortar")]], reparte: [[b("⏸ Pausar", "pausar"), b("⏹ Cortar", "cortar")]], pausa: [[b("▶️ Seguir", "seguir"), b("⏹ Cortar", "cortar")]] };
    return { inline_keyboard: K[j.fase] || [] };
  }
  txtGrupo(j) {
    const P = j.prueba ? "🧪 <i>Prueba: así se vería en el grupo</i>\n\n" : "", N = j.anot.length, T = j.anot.filter(a => a.ok).length, R = j.anot.filter(a => a.r === "entre").length;
    if (j.fase === "anota") return `${P}🎟️ <b>Hay jugada nueva</b>\nAnotate y te llega por privado cuando sea tu turno. El orden se sortea.\n\n${N} ${N === 1 ? "anotado" : "anotados"} · arranca a las ${hhmm(j.prox)}`;
    if (j.fase === "reparte") return `${P}▶️ <b>Repartiendo la jugada</b>\nYa la tienen ${T} de ${N} · entraron ${R}\nPróximos a las ${hhmm(j.prox)}\n\n<i>Si te anotás ahora, vas al final de la fila.</i>`;
    if (j.fase === "pausa") return `${P}⏸ <b>Fila en pausa</b>\nYa la tienen ${T} de ${N} · entraron ${R}`;
    return `${P}${j.fase === "cortada" ? "⏹️ <b>Se cortó el reparto</b>" : "🏁 <b>Jugada repartida</b>"}\n${N ? `La recibieron ${T} de ${N} · entraron ${R}` : "No se anotó nadie."}`;
  }
  botGrupo(j) { return { inline_keyboard: ["anota", "reparte"].includes(j.fase) ? [[{ text: "Anotarme", callback_data: `J|${j.id}|anotar` }]] : [] }; }
  // Actualiza las dos tarjetas. Si hay muchos toques seguidos espera 3 segundos, para no pasarse del límite de Telegram
  async pintar(j, ya) {
    if (!ya && Date.now() - (j.pintado || 0) < 3000) { j.sucia = (j.pintado || 0) + 3000; return; }
    j.pintado = Date.now(); j.sucia = null;
    if (j.panel) await this.tg("editMessageText", { chat_id: j.admin, message_id: j.panel, text: this.txtAdmin(j), parse_mode: "HTML", reply_markup: this.botAdmin(j) });
    if (j.tarj) await this.tg("editMessageText", { ...j.tarj, text: this.txtGrupo(j), parse_mode: "HTML", reply_markup: this.botGrupo(j) });
  }

  // ---------- Botones ----------
  async boton({ q }) {
    const [, id, a] = q.data.split("|"), j = await this.leer(id), u = q.from;
    const resp = (text, extra = {}) => this.tg("answerCallbackQuery", { callback_query_id: q.id, ...(text ? { text } : {}), ...extra });
    if (!j) return resp("Esa jugada ya terminó.");
    if (a === "anotar") return this.anotar(j, u, resp);
    if (a === "entre" || a === "bajo") return this.respuesta(j, u, a, q, resp);
    if (u.id !== j.admin) return resp("Solo la maneja quien la cargó.");
    if (OPC[a] && j.fase === "borrador") { const L = OPC[a]; j[a] = L[(L.indexOf(j[a]) + 1) % L.length]; await resp(); await this.pintar(j, 1); return this.guardar(j); }
    if ((a === "prueba" || (a === "grupo" && GRUPO_LISTO)) && j.fase === "borrador") return this.publicar(j, a === "prueba", resp);
    if (a === "cancelar" && j.fase === "borrador") { await resp("Cancelada"); await this.tg("editMessageText", { chat_id: j.admin, message_id: j.panel, text: "❌ Cancelada. No salió nada." }); await this.s.delete("j:" + id); return this.despertar(); }
    if (a === "ya" && j.fase === "anota") { await resp("Arranco"); j.prox = Date.now(); return this.guardar(j); }
    if (a === "pausar" && j.fase === "reparte") { await resp("En pausa"); j.fase = "pausa"; j.motivo = ""; j.resta = Math.max(0, j.prox - Date.now()); j.prox = null; await this.pintar(j, 1); return this.guardar(j); }
    if (a === "seguir" && j.fase === "pausa") { await resp("Sigo"); j.fase = "reparte"; j.motivo = ""; j.desde = j.idx; j.prox = Date.now() + Math.min(j.resta || 0, j.cada * MIN); await this.pintar(j, 1); return this.guardar(j); }
    if (a === "cortar" && ["anota", "reparte", "pausa"].includes(j.fase)) { await resp("Cortada"); return this.cerrar(j, "cortada"); }
    return resp();
  }
  async publicar(j, prueba, resp) {
    j.prueba = prueba; j.fase = "anota"; j.prox = Date.now() + j.insc * MIN;
    if (prueba) j.anot = ["Juan", "Pedro", "Lucas", "Nico", "Fede"].map((n, i) => ({ u: -1 - i, n: n + " (inventado)" })); // para ver andar la fila aunque pruebe uno solo
    const chat = prueba ? j.admin : this.env.TG_CHAT;
    const r = await this.decir(chat, this.txtGrupo(j), { reply_markup: this.botGrupo(j) });
    if (!r.ok) { j.fase = "borrador"; j.prox = null; j.anot = []; await resp("No pude publicarla: " + (r.description || "error"), { show_alert: true }); return this.guardar(j); }
    j.tarj = { chat_id: chat, message_id: r.result.message_id }; await resp(prueba ? "Prueba en marcha" : "Publicada");
    if (prueba) await this.decir(j.admin, `Sumé 5 personas inventadas para que veas andar la fila. Tocá <b>Anotarme</b> para entrar vos.\n\nSi querés que otro del grupo pruebe con vos, pasale este link:\n${await this.link(j.id)}`);
    await this.pintar(j, 1); return this.guardar(j);
  }

  // ---------- Anotarse ----------
  // Si nunca habló con el bot, Telegram no deja escribirle: el botón le abre el chat y queda anotado al tocar Iniciar
  async anotar(j, u, resp) {
    if (!["anota", "reparte"].includes(j.fase)) return resp(j.fase === "pausa" ? "La fila está en pausa." : "Esa jugada ya terminó.", { show_alert: true });
    const ya = j.anot.find(a => a.u === u.id); if (ya) return resp(ya.ok ? "Ya la recibiste, mirá el chat con el bot." : "Ya estás anotado ✅ Te llega por privado.");
    const tarde = j.fase === "reparte", k = j.anot.length;
    const r = await this.decir(u.id, tarde ? `✅ <b>Estás anotado</b>, al final de la fila.\nTe toca más o menos a las <b>${hhmm(this.hora(j, k))}</b>. Te la mando por acá.` : `✅ <b>Estás anotado</b>\nA las ${hhmm(j.prox)} sorteo el orden y te digo cuándo te toca. Te la mando por acá.`);
    if (!r.ok) return r.error_code === 403 || r.error_code === 400 ? resp("", { url: await this.link(j.id) }) : resp("No pude anotarte, probá de nuevo.", { show_alert: true });
    j.anot.push({ u: u.id, n: nom(u) }); await resp("Anotado ✅ Te llega por privado."); await this.pintar(j); return this.guardar(j);
  }
  async porLink({ u, id }) {
    const j = await this.leer(id), resp = (t, x = {}) => t && !/^Anotado/.test(t) ? this.decir(u.id, t) : null;
    if (!j) return resp("Esa jugada ya terminó.");
    if (u.id !== j.admin) { const r = await this.tg("getChatMember", { chat_id: this.env.TG_CHAT, user_id: u.id }), x = r.ok && r.result; // el link solo les sirve a los del grupo
      if (!x || !(["creator", "administrator", "member"].includes(x.status) || (x.status === "restricted" && x.is_member))) return this.decir(u.id, "Esto es solo para los del grupo."); }
    return this.anotar(j, u, resp);
  }
  // Hora aproximada del que está en el lugar k de la fila
  hora(j, k) { return j.prox + Math.floor((k - j.idx) / j.n) * j.cada * MIN; }

  // Avisos que no apuran: salen de a 25 por vuelta del reloj (Cloudflare gratis deja hacer 50 pedidos por vuelta)
  avisar(j, u, t) { (j.cola = j.cola || []).push([u, t]); }

  // ---------- La fila ----------
  async arrancar(j) {
    if (!j.anot.length) return this.cerrar(j, "fin", 1);
    // Sorteo; los que la última vez quedaron en la segunda mitad (o se quedaron afuera) van primero
    const pr = j.prueba ? {} : (await this.s.get("prio")) || {};
    j.anot = [...mezclar(j.anot.filter(a => pr[a.u])), ...mezclar(j.anot.filter(a => !pr[a.u]))];
    j.fase = "reparte"; j.prox = Date.now();
    for (let k = j.n; k < j.anot.length; k++) { const a = j.anot[k]; if (a.u > 0) this.avisar(j, a.u, `🎲 Te tocó el <b>turno ${Math.floor(k / j.n) + 1}</b>, más o menos a las <b>${hhmm(this.hora(j, k))}</b>.`); }
    await this.tanda(j);
  }
  async tanda(j) {
    let n = 0;
    while (n < j.n && j.idx < j.anot.length) {
      const a = j.anot[j.idx++]; await this.s.put("j:" + j.id, j); // guardo antes de mandar: si se corta a la mitad, nadie la recibe dos veces
      if (a.u < 0) { a.ok = 1; a.r = "entre"; n++; continue; }
      const r = await this.decir(a.u, "🔔 <b>¡Te toca!</b> Entrá ahora y contame con el botón.");
      if (!r.ok) { a.fallo = 1; continue; } // bloqueó al bot: le toca al siguiente
      const c = await this.tg("copyMessage", { chat_id: a.u, from_chat_id: j.admin, message_id: j.src, protect_content: true, disable_notification: true, reply_markup: { inline_keyboard: [[{ text: "✅ Entré", callback_data: `J|${j.id}|entre` }, { text: "📉 Bajó la cuota", callback_data: `J|${j.id}|bajo` }]] } });
      if (!c.ok) { j.idx--; j.fase = "pausa"; j.prox = null; j.resta = 0; j.motivo = "⚠️ No pude copiar la jugada. ¿Borraste el mensaje? Si lo borraste, cortá y cargala de nuevo."; await this.pintar(j, 1); return; }
      a.ok = 1; n++;
    }
    if (j.idx >= j.anot.length) return this.cerrar(j, "fin", 1);
    j.prox = Date.now() + j.cada * MIN; await this.pintar(j, 1);
  }
  async respuesta(j, u, a, q, resp) {
    const k = j.anot.findIndex(x => x.u === u.id && x.ok), x = j.anot[k]; if (!x) return resp("No te tocó todavía.");
    x.r = a; await resp(a === "entre" ? "¡Buenísimo! ✅" : "Gracias, aviso ya mismo.");
    await this.tg("editMessageReplyMarkup", { chat_id: u.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: a === "entre" ? [[{ text: "✅ Entraste", callback_data: "J|" + j.id + "|nada" }]] : [[{ text: "📉 Avisaste que bajó", callback_data: "J|" + j.id + "|nada" }], [{ text: "✅ Entré igual", callback_data: `J|${j.id}|entre` }]] } });
    // Frena la fila, salvo que sea alguien de una tanda anterior a que el admin ya haya dicho "seguir"
    if (a === "bajo" && j.fase === "reparte" && k >= j.desde) {
      j.fase = "pausa"; j.resta = Math.max(0, j.prox - Date.now()); j.prox = null; j.motivo = `📉 <b>${h(x.n)}</b> dice que bajó la cuota.`;
      const r = await this.decir(j.admin, this.txtAdmin(j), { reply_markup: this.botAdmin(j) }); // mensaje nuevo, para que le suene
      if (r.ok) { if (j.panel) await this.tg("editMessageReplyMarkup", { chat_id: j.admin, message_id: j.panel, reply_markup: { inline_keyboard: [] } }); j.panel = r.result.message_id; }
      await this.pintar(j, 1);
    } else await this.pintar(j, FIN.includes(j.fase));
    return this.guardar(j);
  }
  async cerrar(j, fase, sinGuardar) {
    const faltan = j.anot.slice(j.idx); j.fase = fase; j.prox = null; j.ts = Date.now();
    if (fase === "cortada") for (const a of faltan) if (a.u > 0) this.avisar(j, a.u, "⏹️ Se cortó el reparto y no llegó tu turno. En la próxima vas primero.");
    if (!j.prueba && j.anot.length) { const pr = (await this.s.get("prio")) || {}; j.anot.forEach((a, k) => { if (k >= j.anot.length / 2 || k >= j.idx) pr[a.u] = 1; else delete pr[a.u]; }); await this.s.put("prio", pr); }
    await this.pintar(j, 1); if (!sinGuardar) return this.guardar(j);
  }
  async reloj() {
    for (const j of await this.todos()) {
      const ya = Date.now();
      if (j.cola && j.cola.length && !(j.prox && j.prox <= ya + 200)) { const L = j.cola.splice(0, 25); await this.s.put("j:" + j.id, j); for (const [u, t] of L) await this.decir(u, t); }
      if ((FIN.includes(j.fase) || j.fase === "borrador") && ya - j.ts > 48 * 60 * MIN) { await this.s.delete("j:" + j.id); continue; }
      if (j.prox && j.prox <= ya + 200) { if (j.fase === "anota") await this.arrancar(j); else if (j.fase === "reparte") await this.tanda(j); await this.s.put("j:" + j.id, j); }
      else if (j.sucia && j.sucia <= ya + 200) { await this.pintar(j, 1); await this.s.put("j:" + j.id, j); }
    }
    await this.despertar();
  }
}
