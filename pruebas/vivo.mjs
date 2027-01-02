// Remates en vivo de bet365: lo que resume el programa de Cloudflare y cómo lo suma la app
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { webcrypto } from "node:crypto";
import { resumir, vivo } from "../cloudflare/vivo.js"; import "../docs/comun.js";
const F = [{ id: 7, home: "Brighton", away: "Man Utd", league: "England Premier League", kickoff_utc: new Date(Date.now() - 20 * 60e3).toISOString(), score: "1-0", stats: { updated_at: "x", clock: { minute: 20, phase: "first_half" }, players: [{ name: "Diego Gomez", shots: 2, shots_on_target: 1 }, { name: "Pascal Gross", shots: 0, shots_on_target: 0 }], timeline: [{ minute: 2, type: "corner", text: "c" }, { minute: 9, type: "goal", text: "gol" }] },
  quotes: [{ group_id: "50555", side: "Pascal Gross", handicap: "1.5", odds_dec: 2 }, { group_id: "50555", side: "Diego Gomez", handicap: "3.5", odds_dec: 3, suspended: true }] }, { id: 8, home: "A", away: "B", stats: {} }];
test("resume solo los partidos con jugadores, sin cuotas suspendidas", () => { const r = resumir(F); assert.equal(r.length, 1); assert.deepEqual(r[0].j[0], ["Diego Gomez", 2, 1]); assert.deepEqual(r[0].q, { "r|Pascal Gross": { 2: 2 } }); assert.equal(r[0].ev.length, 1); });
test("sin la huella de la app no contesta", async () => { const r = await vivo(new Request("https://x/vivo"), { APP_CLAVE: "k", MOVIODDS_KEY: "m" }, (a, b) => a === b); assert.equal(r.status, 403); });
test("la app suma el mayor, y la cuota en vivo da la chance", async () => {
  globalThis.window = globalThis; globalThis.localStorage = { getItem: () => '"abc"' }; if (!globalThis.crypto) globalThis.crypto = webcrypto; const pedidos = [];
  globalThis.fetch = async (u, o) => { pedidos.push([u, o.headers["X-App"]]); const l = resumir(F); return Response.json({ l: u.includes("f=7") ? l : l.map(({ id, h, a, k }) => ({ id, h, a, k })) }); };
  new Function(fs.readFileSync(new URL("../docs/futbol/vivo.js", import.meta.url), "utf8"))();
  const i = { mid: "m", hora: new Date(Date.now() - 20 * 60e3).toISOString(), eq: ["Brighton & Hove Albion", "Manchester United"] }; assert.deepEqual(await VIVO.rapido([i]), ["m"]); assert.match(pedidos[0][1], /^[0-9a-f]{64}$/); assert.deepEqual(await VIVO.rapido([i]), []);
  const j = (n, sh) => ({ n, eq: "Brighton", t: n.toLowerCase().split(" "), id: n, tit: true, v: { totalShots: sh } }), x = VIVO.unir({ est: "in", reloj: "12'", gl: "0", gv: "0", jug: [j("Diego Gómez", 1), j("Pascal Groß", 1)], cambios: [] }, "m");
  assert.equal(x.jug[0].v.totalShots, 2); assert.equal(x.jug[1].v.totalShots, 1); assert.equal(x.reloj, "20'"); assert.equal(x.gl, "1");
  const pt = { jug: "Pascal Groß", s: "remates", L: 1.5 }, v = VIVO.pata(x, pt), m = VIVO.mercado(x, pt, v); assert.ok(m > .45 && m < .5); assert.equal(VIVO.mercado(x, { jug: "Diego Gómez", s: "remates", L: 3.5 }, { nec: 4 }), null);
});
test("NBA: las líneas del más, la mejor de las dos formas, sin suspendidas ni empezados", async () => {
  const { lineasNba } = await import("../cloudflare/vivo.js"), h = new Date(Date.now() + 36e5).toISOString(), z = (group_id, side, odds_dec, x) => ({ group_id, side, odds_dec, n2: "CLE Cavaliers", line: "James Harden", ...x });
  assert.deepEqual(lineasNba([{ kickoff_utc: h, quotes: [z("181551", "5", 2), z("181477", "Over", 1.9, { handicap: "4.5" }), z("181477", "Under", 1.9, { handicap: "4.5" }), z("181551", "10", 9, { suspended: true })] }, { kickoff_utc: h, in_play: true, quotes: [z("181551", "3", 2)] }], "q1"), [["CLE Cavaliers", "James Harden", "1q_pts", 4.5, 2]]);
});
