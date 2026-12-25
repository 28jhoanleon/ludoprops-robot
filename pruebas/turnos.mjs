// Reparto por turnos (cloudflare/turnos.js) con un Telegram de mentira y el reloj adelantado a mano
import test from "node:test"; import assert from "node:assert/strict";
import { Turnos } from "../cloudflare/turnos.js";
const real = Date.now; let T = Date.parse("2026-12-26T15:00:00Z"); Date.now = () => T;
function armar({ sinChat = [], bloquea = [] } = {}) {
  const K = new Map(), M = [], S = { alarma: null, async get(k) { return structuredClone(K.get(k)) }, async put(k, v) { K.set(k, structuredClone(v)) }, async delete(k) { K.delete(k) }, async list({ prefix }) { return new Map([...K].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }, async setAlarm(t) { S.alarma = t }, async deleteAlarm() { S.alarma = null } };
  let id = 100; const chats = new Set(sinChat), bl = new Set(bloquea); let vuelta = 0, max = 0;
  globalThis.fetch = async (u, o) => { const m = String(u).split("/").pop(), b = JSON.parse(o.body); vuelta++; max = Math.max(max, vuelta); await null; const dar = r => ({ json: async () => r });
    if (m === "getMe") return dar({ ok: true, result: { username: "bot" } }); if (m === "getChatMember") return dar({ ok: true, result: { status: b.user_id > 9000 ? "left" : "member" } });
    if (/^(send|copy)Message$/.test(m) && (chats.has(b.chat_id) || (bl.has(b.chat_id) && m === "sendMessage" && /toca!/.test(b.text)))) return dar({ ok: false, error_code: 403, description: "Forbidden" });
    M.push({ m, t: T, ...b }); return dar({ ok: true, result: { message_id: ++id } }) };
  const D = new Turnos({ storage: S }, { TG_TOKEN: "x", TG_CHAT: "-100" }), pedir = b => { vuelta = 0; return D.fetch({ json: async () => b }) };
  const avanzar = async ms => { const fin = T + ms; while (S.alarma && S.alarma <= fin) { T = Math.max(T, S.alarma); S.alarma = null; vuelta = 0; await D.alarm(); } T = fin };
  const toque = (u, a) => pedir({ t: "cb", q: { id: "q", data: `J|${J().id}|${a}`, from: { id: u, first_name: "P" + u }, message: { message_id: 1 } } }), J = () => [...K].find(([k]) => k.startsWith("j:"))?.[1];
  const nueva = async () => { await pedir({ t: "empezar", u: { id: 1 } }); await pedir({ t: "msg", m: { from: { id: 1 }, message_id: 55 } }) };
  // publica "en el grupo" sin tocar GRUPO_LISTO: uso la prueba y saco a los inventados
  const abrir = async () => { await nueva(); await toque(1, "prueba"); const j = J(); j.anot = []; j.prueba = false; K.set("j:" + j.id, j) };
  return { K, M, S, D, pedir, avanzar, toque, J, nueva, abrir, chats, copias: () => M.filter(x => x.m === "copyMessage"), max: () => max, cero: () => { max = 0 } };
}
test("prueba con uno solo: 5 inventados, de a 3 cada 3 minutos, la jugada llega una vez y protegida", async () => {
  const E = armar(); await E.nueva(); await E.toque(1, "prueba"); await E.toque(1, "anotar"); assert.equal(E.J().anot.length, 6); assert.equal(E.copias().length, 0);
  await E.avanzar(12 * 60e3); assert.equal(E.J().fase, "fin"); assert.equal(E.copias().length, 1); assert.ok(E.copias()[0].protect_content); assert.equal(E.copias()[0].message_id, 55);
  assert.ok(!E.M.some(x => x.chat_id === "-100"), "nada al grupo"); });
test("el botón del grupo no existe ni funciona mientras esté en prueba", async () => { const E = armar(); await E.nueva(); assert.ok(!JSON.stringify(E.M).includes("|grupo")); await E.toque(1, "grupo"); assert.equal(E.J().fase, "borrador") });
test("40 tocan a la vez y repiten: 40 en la fila, de a 3 cada 3 min, una sola vez cada uno", async () => {
  const E = armar(); await E.abrir(); const us = Array.from({ length: 40 }, (_, i) => 10 + i); await Promise.all([...us, ...us].map(u => E.toque(u, "anotar"))); assert.equal(E.J().anot.length, 40); E.cero();
  await E.avanzar(5 * 60e3 + 1000); assert.equal(E.copias().length, 3); await E.avanzar(3 * 60e3); assert.equal(E.copias().length, 6); await E.avanzar(60 * 60e3);
  assert.equal(E.J().fase, "fin"); assert.deepEqual(E.copias().map(x => x.chat_id).sort((a, b) => a - b), us); assert.ok(E.max() <= 45, "pedidos por vuelta " + E.max());
  const av = E.M.filter(x => /Te tocó el/.test(x.text || "")); assert.equal(av.length, 37); // la hora prometida se cumple
  for (const a of av) { const c = E.copias().find(x => x.chat_id === a.chat_id), h = a.text.match(/a las <b>(\d\d):(\d\d)/), d = new Date(c.t - 3 * 3600e3); assert.ok(Math.abs(d.getUTCHours() * 60 + d.getUTCMinutes() - h[1] * 60 - h[2]) <= 1) } });
test("sin chat abierto: le abre el bot y recién ahí queda anotado", async () => { const E = armar({ sinChat: [20] }); await E.abrir(); await E.toque(20, "anotar"); assert.equal(E.J().anot.length, 0); assert.match(E.M.at(-1).url, /t\.me\/bot\?start=j_/); E.chats.delete(20); await E.pedir({ t: "anotar", u: { id: 20, first_name: "X" }, id: E.J().id }); assert.equal(E.J().anot.length, 1);
  await E.pedir({ t: "anotar", u: { id: 9999, first_name: "Z" }, id: E.J().id }); assert.equal(E.J().anot.length, 1); assert.match(E.M.at(-1).text, /solo para los del grupo/) });
test("bajó la cuota: frena, avisa al admin; seguir retoma y los de antes ya no frenan", async () => {
  const E = armar(); await E.abrir(); for (let u = 10; u < 19; u++) await E.toque(u, "anotar"); await E.avanzar(5 * 60e3 + 500); const [a, b] = E.copias().map(x => x.chat_id);
  const esp = E.J().anot[5].u; await E.toque(esp, "bajo"); assert.equal(E.J().fase, "reparte"); // al que no le tocó no puede frenar
  await E.toque(a, "bajo"); assert.equal(E.J().fase, "pausa"); assert.ok(E.M.some(x => x.m === "sendMessage" && x.chat_id === 1 && /dice que bajó/.test(x.text))); await E.avanzar(30 * 60e3); assert.equal(E.copias().length, 3);
  await E.toque(b, "seguir"); assert.equal(E.J().fase, "pausa"); await E.toque(1, "seguir"); await E.toque(b, "bajo"); assert.equal(E.J().fase, "reparte"); await E.avanzar(3 * 60e3 + 500); assert.ok(E.copias().length >= 6) });
test("cortar: no sale más, avisa a los que faltaban y la próxima van primeros", async () => {
  const E = armar(); await E.abrir(); for (let u = 10; u < 19; u++) await E.toque(u, "anotar"); await E.avanzar(5 * 60e3 + 500); const ya = E.copias().map(x => x.chat_id); await E.toque(1, "cortar"); await E.avanzar(60 * 60e3); assert.equal(E.copias().length, 3); assert.equal(E.M.filter(x => /vas primero/.test(x.text || "")).length, 6);
  E.K.delete("j:" + E.J().id); await E.abrir(); for (let u = 10; u < 19; u++) await E.toque(u, "anotar"); await E.avanzar(5 * 60e3 + 500); assert.ok(E.copias().slice(3).every(x => !ya.includes(x.chat_id))) });
test("uno bloqueó al bot: pasa el siguiente; el que llega tarde va al final; sin anotados termina", async () => {
  const E = armar({ bloquea: [12] }); await E.abrir(); for (let u = 10; u < 16; u++) await E.toque(u, "anotar"); await E.avanzar(5 * 60e3 + 500); assert.equal(E.copias().length, 3); await E.toque(30, "anotar"); assert.equal(E.J().anot.at(-1).u, 30); await E.avanzar(20 * 60e3); assert.equal(E.copias().length, 6); assert.equal(E.copias().at(-1).chat_id, 30);
  const F = armar(); await F.abrir(); await F.avanzar(6 * 60e3); assert.equal(F.J().fase, "fin"); await F.avanzar(49 * 3600e3); assert.equal(F.J(), undefined) });
