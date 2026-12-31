// Tickets de "futuro" que pasan a "hoy" (cloudflare/futuro.js), con un Telegram de mentira
import test from "node:test"; import assert from "node:assert/strict";
import { FUT, alLlegar, elegirFecha, futMover, futNuevo, futHoy, temaDe } from "../cloudflare/futuro.js";
const real = Date.now; let T = Date.parse("2027-01-01T20:00:00Z"); Date.now = () => T; const u = t => Date.parse(t);
function armar(resp = {}) {
  const K = new Map(), M = [], s = { async get(k) { return structuredClone(K.get(k)) }, async put(k, v) { K.set(k, structuredClone(v)) }, async delete(k) { K.delete(k) }, async list({ prefix }) { return new Map([...K].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) } };
  const tg = async (m, b) => { M.push({ m, ...b }); return resp[m] ? resp[m](b) : m === "getChatAdministrators" ? { ok: true, result: [{ status: "administrator", user: { id: 5 } }, { status: "creator", user: { id: 77 } }] } : { ok: true, result: {} } };
  return { K, s, tg, M, mover: () => futMover(s, tg), va: () => M.filter(x => x.m === "forwardMessage").map(x => x.message_id) };
}
const msj = (id, tema, x = {}) => ({ message_id: id, date: T / 1000, chat: { id: +FUT.chat }, is_topic_message: true, message_thread_id: tema, photo: [{ width: 90, height: 90, file_id: "c", file_unique_id: "c" + id }, { width: 900, height: 1200, file_id: "g" + id, file_unique_id: "u" + id }], ...x });
const llega = (E, m, T_) => alLlegar({}, m, { fila: (_, b) => b.t === "futHoy" ? futHoy(E.s, b.h) : futNuevo(E.s, b.x), leer: async () => T_, buscar: async () => ({ lista: E.lista || [] }), cupo: async () => ({ ok: E.tope ? 0 : 1 }) });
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
  T = u("2027-01-01T20:00:00Z"); const E = armar(); E.lista = [{ hora: "2027-01-02T14:00:00Z" }]; await llega(E, msj(810, FUT.futuro), { partidos: [{ equipos: ["Torino", "Venezia"], fecha: null }] }); E.lista = [];
  await llega(E, msj(820, FUT.futuro, { media_group_id: "a" }), { partidos: [{ fecha: "2027-01-02" }] }); await llega(E, msj(821, FUT.futuro, { media_group_id: "a" }), { partidos: [{ fecha: null }] }); T = u("2027-01-02T11:04:00Z"); await E.mover(); assert.deepEqual(E.va(), [810, 820, 821]);
});
test("si Telegram falla reintenta; si lo borraron de futuro, listo; muchos juntos van de a 12", async () => {
  T = u("2027-01-02T15:00:00Z"); let mal = 1; const E = armar({ forwardMessage: b => b.message_id === 900 && mal ? (mal = 0, { ok: false, description: "Too Many Requests" }) : b.message_id === 901 ? { ok: false, description: "Bad Request: message to forward not found" } : { ok: true, result: {} } });
  for (let i = 900; i < 920; i++) await llega(E, msj(i, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); await E.mover(); assert.equal(E.va().length, 1); await E.mover(); assert.equal(E.va().length, 1 + 13); await E.mover(); await E.mover(); assert.equal(E.va().filter(x => x === 901).length, 1); assert.equal(new Set(E.va()).size, 20); assert.equal(E.va().length, 21);
});
test("solo mira esos dos temas de ese grupo, y con el tope del día no lee", async () => {
  assert.equal(temaDe(msj(1, 15287)), null); assert.equal(temaDe({ ...msj(1, FUT.futuro), chat: { id: -100123 } }), null); T = u("2027-01-01T20:00:00Z");
  const E = armar(); E.tope = 1; await llega(E, msj(950, FUT.futuro), { partidos: [{ fecha: "2027-01-02" }] }); assert.equal(E.K.get("f:950").fecha, undefined); assert.equal(E.K.get("f:950").no, "tope"); Date.now = real;
});
