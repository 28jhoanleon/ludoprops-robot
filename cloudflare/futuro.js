// Apuestas a futuro → apuestas de hoy, en el grupo de Jhoan (31/12). Cuando alguien sube un ticket al tema "futuro", el bot lee en la
// foto qué día se juega y lo anota. Desde las 8 de la mañana de ese día lo reenvía al tema "hoy" (se sigue viendo quién lo subió).
//  · Con partidos de varios días, pasa el día del primero.  · Si no puede leer la fecha no lo toca y avisa por privado al dueño del grupo.
//  · Los que ya estaban en "futuro" antes de esto no los puede ver (un bot solo recibe lo que llega desde que está andando): se los
//    reenvían por privado al bot, él les pone 👍 si leyó la fecha o 🤔 si no, y los pasa a "hoy" cuando toca.
//  · El link que mandan aparte de la foto viaja con ella: el que responde a la foto, o el de la misma persona a menos de 5 minutos.
export const FUT = { chat: "-1005786105234", hoy: 2, futuro: 445, desde: 8 };
const BORRAR = false; // primero dos días sin borrar nada de "futuro"; si acierta con las fechas, pasa a true
export const dia = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10), horaAr = ms => new Date(ms - 3 * 3600e3).getUTCHours();
const DIA = 864e5, link = id => `https://t.me/c/${FUT.chat.slice(4)}/${FUT.futuro}/${id}`;
const foto = m => m.photo ? m.photo.slice().sort((a, b) => b.width - a.width).find((f, i, l) => Math.max(f.width, f.height) <= 1300 || i === l.length - 1) : m.document && /^image\/(jpeg|png|webp)$/.test(m.document.mime_type || "") && m.document.file_size < 5e6 ? m.document : null;
const huella = m => m.photo ? m.photo.reduce((a, b) => b.width > a.width ? b : a).file_unique_id : m.document ? m.document.file_unique_id : null;
export const temaDe = m => String(m.chat.id) !== FUT.chat || !m.is_topic_message ? null : m.message_thread_id === FUT.futuro ? "futuro" : m.message_thread_id === FUT.hoy ? "hoy" : null;

export const PEDIDO = hoy => `Es la captura de un ticket de apuestas (bet365, Betano u otra casa), en español de Argentina. La subieron a un grupo el ${hoy}. Necesito saber qué día se juega cada partido. Devolvé SOLO un JSON, sin texto extra:
{"captura":"AAAA-MM-DD o null","partidos":[{"equipos":["local","visitante"],"fecha":"AAAA-MM-DD o null"}]}
- "captura": la fecha y hora que figuran arriba de todo, sueltas, al lado del logo (por ejemplo "jue 31 dic 17:31"). Es cuándo sacaron la captura: NO es la fecha de un partido.
- "fecha": la que figura junto a cada partido ("Dom 3 ene 11:00", "02/01/2027, 16:45": primero el día y después el mes). Si dice "Hoy" o "Mañana", contá desde la fecha de captura y, si no hay, desde el ${hoy}. Si no dice el año, es la próxima vez que cae ese día. Si el partido está en juego (se ve el minuto), es la fecha de captura.
- Si un partido no muestra fecha, poné null. No la inventes ni la deduzcas.
- Una entrada por partido, no por jugador. Si no es un ticket de apuestas, devolvé {"captura":null,"partidos":[]}.`;
// El primer partido que todavía no pasó cuando lo subieron. Una fecha imposible (vieja o a más de 5 meses) no vale
export function elegirFecha(T, subido) {
  const F = ((T && T.partidos) || []).map(p => p && p.fecha).filter(f => /^\d{4}-\d\d-\d\d$/.test(f || "") && !isNaN(Date.parse(f)) && f >= subido && Date.parse(f) - Date.parse(subido) < 150 * DIA).sort();
  return F[0] || null;
}

const LINK = /https?:\/\//i, texto = m => m.text || "";
const conLink = m => !foto(m) && (LINK.test(texto(m)) || (m.entities || []).some(e => e.type === "text_link"));
// Quién y cuándo lo mandó de verdad: si es un reenvío por privado, lo dice el original
const origen = m => { const o = m.forward_origin; return !o ? { u: String((m.from || {}).id || ""), ts: m.date * 1000 } : { u: String((o.sender_user && o.sender_user.id) || o.sender_user_name || (o.sender_chat && o.sender_chat.id) || (o.chat && o.chat.id) || ""), ts: o.date * 1000 } };
export const reenviado = m => m.chat.type === "private" && !!m.forward_origin && (!!foto(m) || conLink(m));

// Del lado del worker: lee la foto y le pasa la fecha a la fila (que es la que guarda y mueve)
export async function alLlegar(env, m, { fila, leer, buscar, cupo, marca = async () => {} }) {
  const priv = m.chat.type === "private", t = priv ? "futuro" : temaDe(m), f = foto(m); if (!t || (!f && !conLink(m))) return;
  if (t === "hoy") return f && fila(env, { t: "futHoy", h: huella(m) });
  const base = { id: m.message_id, ...origen(m), ...(priv ? { c: m.chat.id } : {}) };
  if (!f) { await fila(env, { t: "futNuevo", x: { ...base, l: 1, re: (m.reply_to_message || {}).message_id || null } }); return priv && marca("👍"); }
  Object.assign(base, { h: huella(m), g: m.media_group_id || null, fi: f.file_id });
  await fila(env, { t: "futNuevo", x: base }); // primero queda anotado: si la lectura falla, igual sé que existe
  const c = await cupo(env, "todos", priv ? "futuroPriv" : "futuro"); if (!c.ok) { await fila(env, { t: "futNuevo", x: { ...base, no: "tope" } }); return priv && marca("🤔"); }
  const x = await leerUno(env, base, { fila, leer, buscar }); if (priv) await marca(x.fecha ? "👍" : "🤔");
}
// Los partidos sin fecha a la vista (recién hecha en bet365, o plegado) se buscan por los equipos en el calendario de los próximos 30 días
const pal = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4), junta = (a, b) => pal(a).filter(w => pal(b).includes(w)).length;
export async function fechaDe(T, min, buscar) {
  const P = [];
  for (const p of ((T && T.partidos) || []).slice(0, 8)) {
    const [a, b] = p.equipos || []; if (p.fecha || !a || !b) { P.push(p); continue; }
    const r = await buscar(a + " " + b).catch(() => ({}));
    // mismo local y mismo visitante: la vuelta entre los mismos equipos es otro partido
    const x = (r.lista || []).find(x => { const [l, v] = String(x.txt || "").split(" vs "); return x.hora && dia(Date.parse(x.hora)) >= min && junta(a, l) + junta(b, v) > junta(a, v) + junta(b, l); });
    P.push({ ...p, fecha: x ? dia(Date.parse(x.hora)) : null });
  }
  return elegirFecha({ partidos: P }, min);
}
async function leerUno(env, base, { fila, leer, buscar }) {
  const sub = dia(base.ts), min = [sub, dia(Date.now())].sort()[1], T = await leer(env, base.fi, PEDIDO(sub)), P = (T && T.partidos) || [], fecha = await fechaDe(T, min, buscar);
  const no = fecha ? null : !T || T.error ? "error" : !P.length ? "nada" : P.some(q => q.fecha) ? "paso" : "fecha"; // nada: un meme, no es un ticket · paso: ya se jugó
  const x = { ...base, fecha, no, lec: (base.lec || 0) + 1 }; await fila(env, { t: "futNuevo", x }); return x;
}
// Las que fallaron al leer (Claude ocupado, foto que no bajó) se prueban de nuevo, de a pocas
export async function releer(env, d) { const L = await d.fila(env, { t: "futFallas" }); for (const x of L.l || []) { const y = await leerUno(env, x, d); if (y.fecha && y.c && d.marcaEn) await d.marcaEn(y.c, y.id, "👍"); } }

// Del lado de la fila (Durable Object): "f:<mensaje>" = un ticket de futuro; "fh:<huella>" = foto que ya está en hoy
const clave = x => "f:" + (x.c ? "p" : "") + x.id;
export const futFallas = async s => ({ l: [...(await s.list({ prefix: "f:" })).values()].filter(x => x.no === "error" && !x.paso && (x.lec || 0) < 4).slice(0, 4) });
export const futNuevo = async (s, x) => { const k = clave(x), v = (await s.get(k)) || {}; if (v.paso) return; await s.put(k, { ...v, ...x }); };
export const futHoy = async (s, h) => { if (h) await s.put("fh:" + h, Date.now()); };
export async function futMover(s, tg) {
  const ya = Date.now(), hoy = dia(ya); if (horaAr(ya) < FUT.desde) return { n: 0 };
  const X = [...(await s.list({ prefix: "f:" })).values()].sort((a, b) => a.id - b.id), L = X.filter(x => !x.l), R = (await s.get("futDia")) || {}, D = R.dia === hoy ? R : { dia: hoy, pasados: 0 };
  // Dos capturas del mismo ticket en un álbum: la que no muestra fecha usa la de su compañera
  for (const x of L) if (!x.fecha && x.g && !x.paso) { const c = L.filter(y => y.g === x.g && y.fecha).map(y => y.fecha).sort()[0]; if (c) { x.fecha = c; x.no = null; await s.put(clave(x), x); } }
  // Cada link va con su foto: la que responde o, si no, la más cercana de la misma persona
  const de = new Map(); for (const l of X) if (l.l && !l.paso) { const cerca = L.filter(x => (x.c || 0) === (l.c || 0) && (l.re ? x.id === l.re : x.u === l.u && Math.abs(x.ts - l.ts) <= 5 * 60e3)).sort((a, b) => Math.abs(a.id - l.id) - Math.abs(b.id - l.id))[0]; if (cerca) de.set(clave(cerca), [...(de.get(clave(cerca)) || []), l]); else l.solo = 1; }
  let n = 0;
  for (const x of L) {
    if (x.fecha !== hoy || x.paso || n >= 12) continue; // de a 12 por vuelta: Telegram frena si van muchos juntos, y a los 10 minutos sigue
    if (x.h && await s.get("fh:" + x.h)) { x.paso = "ya"; await s.put(clave(x), x); continue; } // alguien ya lo pasó a mano
    x.paso = "si"; await s.put(clave(x), x); // lo marco antes: si se corta a la mitad, no sale dos veces
    const pasar = y => tg("forwardMessage", { chat_id: FUT.chat, from_chat_id: y.c || FUT.chat, message_thread_id: FUT.hoy, message_id: y.id, disable_notification: true });
    const r = await pasar(x);
    if (r.ok) { n++; D.pasados++; if (x.h) await futHoy(s, x.h); const Y = [x];
      for (const l of de.get(clave(x)) || []) { const q = await pasar(l); l.paso = q.ok ? "si" : "error"; await s.put(clave(l), l); if (q.ok) Y.push(l); }
      if (BORRAR) for (const y of Y) if (!y.c) await tg("deleteMessage", { chat_id: FUT.chat, message_id: y.id }); continue; }
    if (/not found|MESSAGE_ID_INVALID/i.test(r.description || "")) x.paso = "borrado"; // lo sacaron de futuro
    else { x.paso = null; x.int = (x.int || 0) + 1; if (x.int >= 5) x.paso = "error"; D.error = r.description || "error"; console.log("futuro:", r.description); await s.put(clave(x), x); break; }
    await s.put(clave(x), x);
  }
  await s.put("futDia", D);
  // Un resumen por día, por privado y solo al dueño del grupo: lo que no pude leer
  const dudas = X.filter(x => !x.c && !x.paso && !x.dicho && ya - x.ts > 10 * 60e3 && (x.l ? x.solo : !x.fecha && !["nada", "paso"].includes(x.no))); // links sin foto y fotos sin fecha; a los que vinieron por privado ya les puso 🤔
  if (!D.resumen && (D.pasados || dudas.length) && !L.some(x => x.fecha === hoy && !x.paso)) {
    const a = await tg("getChatAdministrators", { chat_id: FUT.chat }), yo = a.ok && a.result.find(y => y.status === "creator");
    if (yo) { const r = await tg("sendMessage", { chat_id: yo.user.id, parse_mode: "HTML", disable_web_page_preview: true, text: `📅 <b>Apuestas de futuro</b>\n${D.pasados ? `Pasé ${D.pasados} a hoy.` : "Hoy no había ninguna para pasar."}${dudas.length ? `\n\nNo pude leer la fecha de ${dudas.length === 1 ? "esta" : "estas"}, ${dudas.length === 1 ? "pasala" : "pasalas"} vos:\n${dudas.slice(0, 15).map(x => "• " + link(x.id)).join("\n")}` : ""}` });
      D.resumen = r.ok ? 1 : "no"; await s.put("futDia", D); if (r.ok) for (const x of dudas) { x.dicho = 1; await s.put(clave(x), x); } }
  }
  // Limpieza de lo anotado (no del grupo): lo que pasó hace más de una semana, y lo que nunca se pudo leer hace un mes
  for (const x of X) if (x.fecha ? Date.parse(x.fecha) < ya - 8 * DIA : x.ts < ya - 30 * DIA) await s.delete(clave(x));
  for (const [k, t] of await s.list({ prefix: "fh:" })) if (t < ya - 30 * DIA) await s.delete(k);
  return { n };
}
export async function futEstado(s, tg) {
  const X = [...(await s.list({ prefix: "f:" })).values()], L = X.filter(x => !x.l), yo = await tg("getMe", {}), m = yo.ok ? await tg("getChatMember", { chat_id: FUT.chat, user_id: yo.result.id }) : yo, x = m.ok ? m.result : {};
  const tema = async id => { const r = await tg("sendChatAction", { chat_id: FUT.chat, message_thread_id: id, action: "typing" }); return r.ok ? "bien" : r.description; };
  return { admin: x.status || m.description, borra: !!x.can_delete_messages, hoy: await tema(FUT.hoy), futuro: await tema(FUT.futuro), anotados: L.length, links: X.length - L.length, conFecha: L.filter(y => y.fecha).length, sinFecha: L.filter(y => !y.fecha && y.no && y.no !== "nada").length, pasados: L.filter(y => y.paso === "si").length, porque: [...new Set(L.map(y => y.no).filter(Boolean))], porDia: L.filter(y => !y.paso).reduce((a, y) => { const k = y.fecha || "sin"; a[k] = (a[k] || 0) + 1; return a; }, {}),
    ult: L.sort((a, b) => b.ts - a.ts).slice(0, 8).map(y => ({ id: y.id, hora: new Date(y.ts - 3 * 3600e3).toISOString().slice(5, 16), fecha: y.fecha || null, ...(y.no ? { no: y.no } : {}), ...(y.c ? { priv: 1 } : {}), ...(y.paso ? { paso: y.paso } : {}) })), // los últimos subidos: solo número, hora y día (nada del ticket)
    dia: await s.get("futDia") || null };
}
