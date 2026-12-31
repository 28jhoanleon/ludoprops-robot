// Tickets de "futuro" que pasan a "hoy" (cloudflare/futuro.js), con un Telegram de mentira
import test from "node:test"; import assert from "node:assert/strict";
import { fechaDe, releer, futFallas, reenviado, FUT, alLlegar, elegirFecha, futMover, futNuevo, futHoy, temaDe } from "../cloudflare/futuro.js";
const real = Date.now; let T = Date.parse("2027-01-01T20:00:00Z"); Date.now = () => T; const u = t => Date.parse(t);
function armar(resp = {}) {
  const K = new Map(), M = [], s = { async get(k) { return structuredClone(K.get(k)) }, async put(k, v) { K.set(k, structuredClone(v)) }, async delete(k) { K.delete(k) }, async list({ prefix }) { return new Map([...K].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) } };
  const tg = async (m, b) => { M.push({ m, ...b }); return resp[m] ? resp[m](b) : m === "getChatAdministrators" ? { ok: true, result: [{ status: "administrator", user: { id: 5 } }, { status: "creator", user: { id: 77 } }] } : { ok: true, result: {} } };
  return { K, s, tg, M, mover: () => futMover(s, tg), va: () => M.filter(x => x.m === "forwardMessage").map(x => x.message_id) };
}
const msj = (id, tema, x = {}) => ({ message_id: id, date: T / 1000, from: { id: 9 }, chat: { id: +FUT.chat }, is_topic_message: true, message_thread_id: tema, photo: [{ width: 90, height: 90, file_id: "c", file_unique_id: "c" + id }, { width: 900, height: 1200, file_id: "g" + id, file_unique_id: "u" + id }], ...x });
const llega = (E, m, T_) => alLlegar({}, m, { marca: async e => { (E.marcas = E.marcas || []).push(e) }, fila: async (_, b) => b.t === "futHoy" ? futHoy(E.s, b.h) : b.t === "futFallas" ? futFallas(E.s) : futNuevo(E.s, b.x), leer: async () => T_, buscar: async () => ({ lista: E.lista || [] }), cupo: async () => ({ ok: E.tope ? 0 : 1 }) });
test("la fecha: el primer partido que falta jugar; ni pasadas ni imposibles", () => {
  const f = (...a) => elegirFecha({ partidos: a.map(fecha => ({ fecha })) }, "2027-01-01");
  assert.equal(f("2027-01-05", "2027-01-03"), "2027-01-03"); assert.equal(f("2026-12-30", "2027-01-02"), "2027-01-02"); assert.equal(f("2028-01-03"), null); assert.equal(f(null, "3 ene"), null); assert.equal(elegirFecha({ error: "x" }, "2027-01-01"), null);
});
test("pasa recién ese día desde las 8, una sola vez y sin borrar nada de futuro", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(); await llega(E, msj(500, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }, { fecha: "2027-01-05" }] }); await llega(E, msj(501, FUT.futuro), { partidos: [{ fecha: "2027-01-03" }] });
  await E.mover(); T = u("2027-01-02T10:50:00Z"); await E.mover(); assert.deepEqual(E.va(), []); T = u("2027-01-02T11:04:00Z"); await E.mover(); await E.mover(); assert.deepEqual(E.va(), [500]);
  const v = E.M.find(x => x.m === "forwardMessage"); assert.equal(v.message_thread_id, FUT.hoy); assert.equal(v.chat_id, FUT.chat); assert.ok(!E.M.some(x => x.m === "deleteMessage")); T = u("2027-01-03T11:04:00Z"); await E.mover(); assert.deepEqual(E.va(), [500, 501]);
});
test("subido el mismo día después de las 8: pasa en la vuelta siguiente; si ya lo pasaron a mano, no lo repite", async () => {
  T = u("2027-01-02T15:00:00Z"); const E = armar(); await llega(E, msj(600, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); await llega(E, msj(601, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] });
  await llega(E, msj(700, FUT.hoy, { photo: msj(601, 1).photo })); await E.mover(); assert.deepEqual(E.va(), [600]);
});
test("sin fecha: no lo toca, avisa una vez solo al dueño; un meme no molesta", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(); await llega(E, msj(800, FUT.futuro), { partidos: [{ fecha: null }, { fecha: null }] }); await llega(E, msj(801, FUT.futuro), { partidos: [] }); T = u("2027-01-02T11:04:00Z"); await E.mover(); T += 600e3; await E.mover(); T = u("2027-01-03T11:04:00Z"); await E.mover();
  const a = E.M.filter(x => x.m === "sendMessage"); assert.equal(a.length, 1); assert.equal(a[0].chat_id, 77); assert.match(a[0].text, /\/445\/800/); assert.ok(!/801/.test(a[0].text)); assert.deepEqual(E.va(), []);
});
test("sin fecha a la vista la busca por los equipos; en un álbum usa la de la otra captura", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(); E.lista = [{ txt: "Venezia vs Torino", hora: "2027-01-01T23:00:00Z" }, { txt: "Torino vs Venezia", hora: "2027-01-02T14:00:00Z" }]; await llega(E, msj(810, FUT.futuro), { partidos: [{ equipos: ["Torino", "Venezia"], fecha: null }] }); E.lista = [];
  await llega(E, msj(820, FUT.futuro, { media_group_id: "a" }), { partidos: [{ fecha: "2027-01-02" }] }); await llega(E, msj(821, FUT.futuro, { media_group_id: "a" }), { partidos: [{ fecha: null }] }); T = u("2027-01-02T11:04:00Z"); await E.mover(); assert.deepEqual(E.va(), [810, 820, 821]);
});
test("si Telegram falla reintenta; si lo borraron de futuro, listo; muchos juntos van de a 12", async () => {
  T = u("2027-01-02T15:00:00Z"); let mal = 1; const E = armar({ forwardMessage: b => b.message_id === 900 && mal ? (mal = 0, { ok: false, description: "Too Many Requests" }) : b.message_id === 901 ? { ok: false, description: "Bad Request: message to forward not found" } : { ok: true, result: {} } });
  for (let i = 900; i < 920; i++) await llega(E, msj(i, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); await E.mover(); assert.equal(E.va().length, 1); await E.mover(); assert.equal(E.va().length, 1 + 13); await E.mover(); await E.mover(); assert.equal(E.va().filter(x => x === 901).length, 1); assert.equal(new Set(E.va()).size, 20); assert.equal(E.va().length, 21);
});
const lnk = (id, tema, x = {}) => { const m = msj(id, tema, { text: "Agregar a su boleto: https://www.bet365.bet.ar/s/r/x", ...x }); delete m.photo; return m };
test("el link aparte viaja con su foto; el de otro o suelto no, y se avisa", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(); await llega(E, lnk(299, FUT.futuro)); await llega(E, msj(300, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); await llega(E, msj(301, FUT.futuro), { partidos: [{ fecha: "2027-01-03" }] }); await llega(E, lnk(302, FUT.futuro)); await llega(E, lnk(303, FUT.futuro, { from: { id: 33 } }));
  T += 36e5; await llega(E, lnk(304, FUT.futuro, { reply_to_message: { message_id: 300 } })); T = u("2027-01-02T11:04:00Z"); await E.mover(); await E.mover(); assert.deepEqual(E.va(), [300, 299, 304]); const a = E.M.find(x => x.m === "sendMessage"); assert.match(a.text, /445\/303/); assert.ok(!/445\/302/.test(a.text)); T = u("2027-01-03T11:04:00Z"); await E.mover(); assert.deepEqual(E.va().slice(3), [301, 302]);
});
test("los viejos reenviados por privado: usa la fecha original, contesta con una reacción y pasa desde ese chat", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(), o = { type: "user", sender_user: { id: 44 }, date: u("2026-12-30T20:00:00Z") / 1000 }, pv = (id, x = {}) => ({ ...msj(id, 0), chat: { id: 77, type: "private" }, is_topic_message: undefined, message_thread_id: undefined, forward_origin: o, ...x });
  assert.ok(reenviado(pv(10))); assert.ok(!reenviado(pv(10, { forward_origin: undefined }))); await llega(E, pv(10), { partidos: [{ fecha: "2026-12-31" }, { fecha: "2027-01-02" }] }); const l = pv(11, { text: "https://x.y" }); delete l.photo; await llega(E, l); await llega(E, pv(12), { partidos: [{ fecha: null }] }); await llega(E, pv(13), { partidos: [{ fecha: "2026-12-31" }] });
  assert.deepEqual(E.marcas, ["👍", "👍", "🤔", "🤔"]); T = u("2027-01-02T11:04:00Z"); await E.mover(); assert.deepEqual(E.va(), [10, 11]); assert.ok(E.M.filter(x => x.m === "forwardMessage").every(x => x.from_chat_id === 77 && x.chat_id === FUT.chat && x.message_thread_id === FUT.hoy)); assert.ok(!E.M.some(x => /445\/1[0-3]/.test(x.text || "")));
});
test("si la lectura falla, prueba de nuevo", async () => {
  T = u("2027-01-01T20:00:00Z"); const E = armar(); await llega(E, msj(40, FUT.futuro), { error: "ocupado" }); assert.equal(E.K.get("f:40").no, "error"); await releer({}, { fila: async (_, b) => b.t === "futFallas" ? futFallas(E.s) : futNuevo(E.s, b.x), leer: async () => ({ partidos: [{ fecha: "2027-01-02" }] }), buscar: async () => ({}) }); assert.equal(E.K.get("f:40").fecha, "2027-01-02"); assert.equal(E.K.get("f:40").no, null);
});
test("varios partidos sin fecha: busca todos y manda el primero; si ya se jugó, no inventa", async () => {
  const C = { "Paderborn RB Leipzig": { txt: "SC Paderborn 07 vs RB Leipzig", hora: "2027-01-09T14:30:00Z" }, "TSG Hoffenheim Elversberg": { txt: "TSG Hoffenheim vs SV Elversberg", hora: "2027-01-08T19:30:00Z" } }, b = async q => ({ lista: C[q] ? [C[q]] : [] }), P = [["Paderborn", "RB Leipzig"], ["TSG Hoffenheim", "Elversberg"]].map(equipos => ({ equipos, fecha: null }));
  assert.equal(await fechaDe({ partidos: P }, "2026-12-31", b), "2027-01-08"); assert.equal(await fechaDe({ partidos: [P[0], { equipos: ["X", "Y"], fecha: null }] }, "2026-12-31", b), "2027-01-09"); assert.equal(await fechaDe({ partidos: P }, "2027-01-10", b), null);
});
test("solo mira esos dos temas de ese grupo, y con el tope del día no lee", async () => {
  assert.equal(temaDe(msj(1, 15287)), null); assert.equal(temaDe({ ...msj(1, FUT.futuro), chat: { id: -100123 } }), null); T = u("2027-01-01T20:00:00Z");
  const E = armar(); E.tope = 1; await llega(E, msj(950, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); assert.equal(E.K.get("f:950").fecha, undefined); assert.equal(E.K.get("f:950").no, "tope"); Date.now = real;
});
