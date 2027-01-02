// El aviso del cambio en el entretiempo (robot/entretiempo.mjs)
import test from "node:test"; import assert from "node:assert/strict";
import { ritmo, leerPartido, candidatos, texto, despues, cuotasVivo, lineaAlta } from "../robot/entretiempo.mjs";
const j = (id, tit, pos, x = {}) => ({ athlete: { id, displayName: "J" + id }, starter: tit, position: { abbreviation: pos }, stats: [{ name: "totalShots", value: x.rem || 0 }], ...x });
const armar = (ga, gb, x = {}) => ({ header: { competitions: [{ status: { type: { name: x.st || "STATUS_HALFTIME", state: "in" } }, competitors: [{ team: { id: 1, displayName: "Uno" }, score: String(ga) }, { team: { id: 2, displayName: "Dos" }, score: String(gb) }] }] },
  rosters: [{ team: { id: 1 }, roster: [j(10, true, "CD-L"), j(11, true, "CM", x.j11), j(12, true, "F"), j(13, false, "SUB", { rem: 3, ...x.j13 }), j(14, false, "SUB")] }, { team: { id: 2 }, roster: [j(20, true, "CM"), j(21, false, "SUB")] }], keyEvents: x.ev || [] });
const R = { 10: .2, 11: .6, 12: 2.5, 13: 2.8, 14: .5, 20: .5, 21: 3 }, f = p => R[p.id] ?? null;
test("avisa solo si pierde por 2 o más y solo en el entretiempo", () => {
  const c = candidatos(leerPartido(armar(0, 2)), f); assert.equal(c.length, 1); assert.deepEqual([c[0].eq ?? "Uno", c[0].sal.map(p => p.n), c[0].ent.map(p => p.n)], ["Uno", ["J11"], ["J13"]]);
  assert.match(texto(c[0])[1], /J11 0,6[\s\S]*J13 2,8/); assert.equal(candidatos(leerPartido(armar(0, 1)), f).length, 0); assert.equal(candidatos(leerPartido(armar(0, 2, { st: "STATUS_FIRST_HALF" })), f).length, 0);
});
test("no nombra al que ya salió ni al que ya entró, ni a quien no conoce", () => {
  assert.equal(candidatos(leerPartido(armar(0, 2, { j11: { subbedOut: true } })), f).length, 0); assert.equal(candidatos(leerPartido(armar(0, 2, { j13: { subbedIn: true } })), f).length, 0);
  assert.equal(candidatos(leerPartido(armar(0, 2)), () => null).length, 0);
});
test("remates por partido: los propios y con poca historia no opina", () => {
  assert.equal(ritmo({ s: { remates: "33." }, min: "2i2i.." }), null); const m = "2i".repeat(9); assert.equal(ritmo({ s: { remates: "333333333" }, v: { remates: "111111111" }, min: m }), 1);
});
test("después anota quién entró por el nombrado y cuánto remató", () => {
  const x = leerPartido(armar(0, 2, { ev: [{ type: { type: "substitution" }, clock: { displayValue: "46'" }, participants: [{ athlete: { id: 13 } }, { athlete: { id: 11 } }] }] })), c = candidatos(x, f)[0];
  assert.deepEqual(despues(c, x), [{ min: 46, sale: "J11", entra: "J13", rem: 3, nom: 1 }]);
});
test("la cuota en vivo de los nombrados: la línea más baja que paga 5 o más", async () => {
  const pide = async () => Response.json([{ id: 1, home: "Uno", away: "Dos", stats: { players: [{ name: "J11" }] }, quotes: [{ group_id: "50555", side: "J11", handicap: 1.5, odds_dec: 3 }, { group_id: "50555", side: "J11", handicap: 2.5, odds_dec: 9 }, { group_id: "50554", side: "J11", handicap: 0.5, odds_dec: 7 }] }]);
  const Q = await cuotasVivo("k", null, "Uno", "Dos", (a, b) => a === b ? 3 : 0, pide); assert.deepEqual(Q.q, { J11: { 2: 3, 3: 9 } }); assert.deepEqual(lineaAlta(Q.q.J11), [3, 9]); assert.equal(await cuotasVivo("", null, "Uno", "Dos", () => 1, pide), null);
  const c = candidatos(leerPartido(armar(0, 2)), f)[0]; c.li = [{ n: "J11", N: 3, o: 9 }]; assert.match(texto(c)[1], /En bet365 ahora: J11 3\+ a 9/);
});
