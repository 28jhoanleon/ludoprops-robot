// Apuestas a futuro → apuestas de hoy, en el grupo de Jhoan (31/12). Cuando alguien sube un ticket al tema "futuro", el bot lee en la
// foto qué día se juega y lo anota. Desde las 8 de la mañana de ese día lo reenvía al tema "hoy" (se sigue viendo quién lo subió).
//  · Con partidos de varios días, pasa el día del primero.  · Si no puede leer la fecha no lo toca y avisa por privado al dueño del grupo.
//  · Los que ya estaban en "futuro" antes de esto no los puede ver: un bot solo recibe lo que llega desde que está andando.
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

// Del lado del worker: lee la foto y le pasa la fecha a la fila (que es la que guarda y mueve)
export async function alLlegar(env, m, { fila, leer, buscar, cupo }) {
  const t = temaDe(m), f = foto(m); if (!t || !f) return;
  if (t === "hoy") return fila(env, { t: "futHoy", h: huella(m) });
  const ts = m.date * 1000, base = { id: m.message_id, ts, h: huella(m), g: m.media_group_id || null };
  await fila(env, { t: "futNuevo", x: base }); // primero queda anotado: si la lectura falla, igual sé que existe
  const c = await cupo(env, "todos", "futuro"); if (!c.ok) return fila(env, { t: "futNuevo", x: { ...base, no: "tope" } });
  const T = await leer(env, f.file_id, PEDIDO(dia(ts))); let fecha = elegirFecha(T, dia(ts));
  // Sin fecha a la vista (bet365 plegado): la busco por los equipos
  if (!fecha && T && T.partidos) { const L = []; for (const p of T.partidos.slice(0, 1)) if ((p.equipos || []).length === 2) { const b = await buscar(p.equipos.join(" ")).catch(() => ({})), x = (b.lista || [])[0]; if (x && x.hora) L.push({ fecha: dia(Date.parse(x.hora)) }); } if (T.partidos.length === 1) fecha = elegirFecha({ partidos: L }, dia(ts)); }
  const nada = T && !T.error && !(T.partidos || []).length; // un meme o una charla: no es un ticket
  return fila(env, { t: "futNuevo", x: { ...base, fecha, no: fecha ? null : nada ? "nada" : T && T.error ? "error" : "fecha" } });
}

// Del lado de la fila (Durable Object): "f:<mensaje>" = un ticket de futuro; "fh:<huella>" = foto que ya está en hoy
export const futNuevo = async (s, x) => { const k = "f:" + x.id, v = (await s.get(k)) || {}; if (v.paso) return; await s.put(k, { ...v, ...x }); };
export const futHoy = async (s, h) => { if (h) await s.put("fh:" + h, Date.now()); };
export async function futMover(s, tg) {
  const ya = Date.now(), hoy = dia(ya); if (horaAr(ya) < FUT.desde) return { n: 0 };
  const L = [...(await s.list({ prefix: "f:" })).values()].sort((a, b) => a.id - b.id), R = (await s.get("futDia")) || {}, D = R.dia === hoy ? R : { dia: hoy, pasados: 0 };
  // Dos capturas del mismo ticket en un álbum: la que no muestra fecha usa la de su compañera
  for (const x of L) if (!x.fecha && x.g && !x.paso) { const c = L.filter(y => y.g === x.g && y.fecha).map(y => y.fecha).sort()[0]; if (c) { x.fecha = c; x.no = null; await s.put("f:" + x.id, x); } }
  let n = 0;
  for (const x of L) {
    if (x.fecha !== hoy || x.paso || n >= 12) continue; // de a 12 por vuelta: Telegram frena si van muchos juntos, y a los 10 minutos sigue
    if (x.h && await s.get("fh:" + x.h)) { x.paso = "ya"; await s.put("f:" + x.id, x); continue; } // alguien ya lo pasó a mano
    x.paso = "si"; await s.put("f:" + x.id, x); // lo marco antes: si se corta a la mitad, no sale dos veces
    const r = await tg("forwardMessage", { chat_id: FUT.chat, from_chat_id: FUT.chat, message_thread_id: FUT.hoy, message_id: x.id, disable_notification: true });
    if (r.ok) { n++; D.pasados++; if (x.h) await futHoy(s, x.h); if (BORRAR) await tg("deleteMessage", { chat_id: FUT.chat, message_id: x.id }); continue; }
    if (/not found|MESSAGE_ID_INVALID/i.test(r.description || "")) x.paso = "borrado"; // lo sacaron de futuro
    else { x.paso = null; x.int = (x.int || 0) + 1; if (x.int >= 5) x.paso = "error"; D.error = r.description || "error"; console.log("futuro:", r.description); await s.put("f:" + x.id, x); break; }
    await s.put("f:" + x.id, x);
  }
  await s.put("futDia", D);
  // Un resumen por día, por privado y solo al dueño del grupo: lo que no pude leer
  const dudas = L.filter(x => !x.paso && !x.fecha && x.no !== "nada" && !x.dicho && ya - x.ts > 10 * 60e3);
  if (!D.resumen && (D.pasados || dudas.length) && !L.some(x => x.fecha === hoy && !x.paso)) {
    const a = await tg("getChatAdministrators", { chat_id: FUT.chat }), yo = a.ok && a.result.find(y => y.status === "creator");
    if (yo) { const r = await tg("sendMessage", { chat_id: yo.user.id, parse_mode: "HTML", disable_web_page_preview: true, text: `📅 <b>Apuestas de futuro</b>\n${D.pasados ? `Pasé ${D.pasados} a hoy.` : "Hoy no había ninguna para pasar."}${dudas.length ? `\n\nNo pude leer la fecha de ${dudas.length === 1 ? "esta" : "estas"}, ${dudas.length === 1 ? "pasala" : "pasalas"} vos:\n${dudas.slice(0, 15).map(x => "• " + link(x.id)).join("\n")}` : ""}` });
      D.resumen = r.ok ? 1 : "no"; await s.put("futDia", D); if (r.ok) for (const x of dudas) { x.dicho = 1; await s.put("f:" + x.id, x); } }
  }
  // Limpieza de lo anotado (no del grupo): lo que pasó hace más de una semana, y lo que nunca se pudo leer hace un mes
  for (const x of L) if (x.fecha ? Date.parse(x.fecha) < ya - 8 * DIA : x.ts < ya - 30 * DIA) await s.delete("f:" + x.id);
  for (const [k, t] of await s.list({ prefix: "fh:" })) if (t < ya - 30 * DIA) await s.delete(k);
  return { n };
}
export async function futEstado(s, tg) {
  const L = [...(await s.list({ prefix: "f:" })).values()], yo = await tg("getMe", {}), m = yo.ok ? await tg("getChatMember", { chat_id: FUT.chat, user_id: yo.result.id }) : yo, x = m.ok ? m.result : {};
  const tema = async id => { const r = await tg("sendChatAction", { chat_id: FUT.chat, message_thread_id: id, action: "typing" }); return r.ok ? "bien" : r.description; };
  return { admin: x.status || m.description, borra: !!x.can_delete_messages, hoy: await tema(FUT.hoy), futuro: await tema(FUT.futuro), anotados: L.length, conFecha: L.filter(y => y.fecha).length, sinFecha: L.filter(y => !y.fecha && y.no && y.no !== "nada").length, pasados: L.filter(y => y.paso === "si").length, porque: [...new Set(L.map(y => y.no).filter(Boolean))], dia: await s.get("futDia") || null };
}
