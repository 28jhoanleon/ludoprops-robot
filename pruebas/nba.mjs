// Pruebas de la app de NBA: lógica compartida, mezcla de tickets y reglas de Betano
import "../docs/comun.js";
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { execFileSync } from "node:child_process";
new Function(fs.readFileSync(new URL("../docs/logic.js", import.meta.url), "utf8"))(); const L = globalThis.LP;
const P = (n, pk, l, x) => ({ n, id: n, pk, l, u: 80, t: 80, tn: 20, mod: 80, cb: 1.6, eq: "LAL", rv: "DEN", fecha: "2026-12-22", v: [], ...x });
const T = (mod, patas, x) => ({ id: "a", mod, fecha: "2026-12-16", casa: "Betano", cuota: 5, monto: 100, patas, ...x });

test("los archivos de la app se pueden leer", () => { for (const f of ["app.js", "tickets.js", "logic.js", "cancha.js"]) execFileSync("node", ["--check", "docs/" + f]); });
test("la planilla de anoche no cuenta para los tickets de hoy (30/12)", () => {
  const R = { fecha: "2026-12-30", g: [["HOU", "GSW", "00:00", "9"], ["NOP", "DET", "21:00", "5"]] };
  assert.ok(!L.deJornada({ id: "4", a: "HOU", b: "LAL" }, R)); assert.ok(L.deJornada({ id: "x", a: "DET", b: "NOP" }, R)); assert.ok(L.deJornada({ id: "9", a: "HOU", b: "GSW", ini: Date.parse("2026-12-31T03:00Z") }, R));
  assert.ok(!L.deJornada({ id: "x", a: "HOU", b: "GSW", ini: Date.parse("2026-12-30T03:00Z") }, R), "la revancha de ayer tampoco"); assert.ok(L.deJornada({ a: "HOU", b: "LAL" }, null));
});
test("Betano: dentro de un partido solo se combinan los mercados CA", () => {
  const pts = P("A", "pts", 10.5), reb = P("B", "reb", 5.5), q1 = P("C", "1q_pts", 2.5), otro = P("D", "1q_pts", 2.5, { eq: "BOS", rv: "NYK" });
  assert.ok(L.entraBetano([pts], reb)); assert.ok(!L.entraBetano([pts], q1)); assert.ok(!L.entraBetano([q1], reb)); assert.ok(L.entraBetano([q1], otro));
  assert.equal(L.choqueBetano([pts, reb, otro]).length, 0); assert.equal(L.choqueBetano([pts, q1, otro]).length, 1);
});
test("el mismo partido se reconoce desde los dos equipos, con sigla o con número", () => {
  assert.equal(L.juegoK(P("A", "pts", 1, { eq: "LAL", rv: "1610612743" })), L.juegoK(P("B", "pts", 1, { eq: "DEN", rv: "LAL" })));
});
test("lista en prueba: 75%+, con cuota, sin lesión, sin tiros ni faltas y una por jugador", () => {
  const R = [P("A", "pts", 10.5), P("A", "reb", 5.5, { u: 95, t: 95, mod: 95 }), P("B", "fga", 8.5, { u: 95, t: 95, mod: 95 }), P("C", "ast", 2.5, { cb: 0 }), P("D", "ast", 2.5, { les: "duda" }), P("E", "ast", 2.5, { u: 60 }), P("F", "1q_reb", .5)];
  assert.deepEqual(L.enPrueba(R).map(i => R[i].n + R[i].pk), ["Areb", "F1q_reb"]);
});
test("la calibración cambia la chance pero no la medida cruda", () => { const p = P("A", "pts", 10.5), c = L.crudo(p); L.CAL.pts = .5; assert.ok(L.prob(p) < c); assert.equal(L.crudo(p), c); delete L.CAL.pts; });
test("tickets: una copia vieja con otra fecha no pisa la corregida (caso Queta/Gafford)", () => {
  const buena = T(200, [{ n: "Q", pk: "reb", l: 7.5 }]), vieja = T(100, [{ n: "Q", pk: "reb", l: 7.5, anul: 1, dnp: 1 }], { fecha: "2026-12-15" });
  for (const r of [L.unirTk(buena, vieja), L.unirTk(vieja, buena)]) { assert.equal(r.fecha, "2026-12-16"); assert.ok(!r.patas[0].anul); }
});
test("tickets: los resultados de dos dispositivos se suman", () => {
  const a = T(100, [{ n: "X", pk: "pts", l: 9.5, res: "g", fin: 12 }, { n: "Y", pk: "pts", l: 9.5 }]), b = T(150, [{ n: "X", pk: "pts", l: 9.5 }, { n: "Y", pk: "pts", l: 9.5, res: "p", fin: 3 }], { monto: 500 });
  const r = L.unirTk(a, b); assert.equal(r.monto, 500); assert.deepEqual(r.patas.map(p => p.res), ["g", "p"]); assert.equal(L.canonTk(L.unirTk(r, a)), L.canonTk(r));
});
test("tickets: un resultado automático no cuenta como edición; uno marcado a mano, sí", () => {
  const p = { n: "X", pk: "pts", l: 9.5 }, o = { n: "Z", pk: "otro", l: .5 };
  assert.equal(L.nucleoTk(T(1, [p])), L.nucleoTk(T(9, [{ ...p, res: "g", fin: 12 }]))); assert.equal(L.nucleoTk(T(1, [p])), L.nucleoTk(T(1, [{ ...p, anul: 1, dnp: 1 }])));
  assert.notEqual(L.nucleoTk(T(1, [o])), L.nucleoTk(T(1, [{ ...o, res: "g", man: 1 }])));
});
test("patas de equipo: suma a todo el equipo correcto", () => {
  const h = ["Jugador", "MIN", "3PT", "PTS", "REB", "AST"], g = { a: "GSW", b: "TOR", cabeza: "Final", tablas: [{ eq: "GSW", h, rows: [["S C", "30", "5-9", "20", "4", "6"], ["B P", "28", "3-7", "14", "3", "5"]] }, { eq: "TOR", h, rows: [["I Q", "33", "1-6", "10", "2", "9"]] }] };
  const f = L.eqFind({ n: "Golden State Warriors", pk: "eq_fg3m", l: 13.5 }, [g]); assert.equal(f.v, 8); assert.ok(f.fin); assert.equal(L.eqFind({ n: "Raptors", pk: "eq_pts" }, [g]).v, 10); assert.equal(L.eqFind({ n: "Lakers", pk: "eq_pts" }, [g]), null);
  assert.equal(L.eqFind({ n: "Toronto Raptors", pk: "eq_hcp" }, [g]).v, -24); assert.equal(L.eqFind({ n: "GSW", pk: "eq_hcp" }, [g]).v, 24);
  const H = { pk: "eq_hcp", l: -13.5 }; assert.equal(L.resPata(H, 5, false), ""); assert.equal(L.resPata(H, -13, true), "g"); assert.equal(L.resPata(H, -14, true), "p");
});
test("nombres: no confunde hermanos ni homónimos", () => { assert.ok(!L.sameName("Amen Thompson", "Ausar Thompson")); assert.ok(!L.sameName("Miles Bridges", "Mikal Bridges")); assert.ok(L.sameName("Nikola Jokic", "Nikola Jokić")); });
test("doble, triple y de 5: distintas mientras alcance, con cuota de Betano y sus reglas", () => {
  const eqs = [["LAL", "DEN"], ["BOS", "NYK"], ["MIA", "ORL"], ["GSW", "DAL"], ["PHX", "UTA"]], R = [];
  eqs.forEach(([eq, rv], i) => { R.push(P("A" + i, "pts", 10.5, { eq, rv, u: 90 - i })); R.push(P("B" + i, i % 2 ? "1q_reb" : "reb", 2.5, { eq, rv, u: 80 - i })); });
  R.push(P("X", "pts", 5.5, { cb: 0, c3: 1.5, u: 99, t: 99, mod: 99 }), P("Y", "fga", 5.5, { u: 99, t: 99, mod: 99 }), P("Z", "pts", 5.5, { u: 72, t: 71, mod: 71 }));
  const C = L.trio(R); assert.deepEqual(C.map(c => c.L.length), [2, 3, 5]); assert.equal(C[1].rep, 0); assert.ok(!C[1].L.some(i => C[0].L.includes(i)));
  for (const c of C) { const S = c.L.map(i => R[i]); assert.equal(L.choqueBetano(S).length, 0); assert.equal(new Set(S.map(p => p.n)).size, S.length); assert.ok(!S.some(p => "XYZ".includes(p.n))); }
  assert.deepEqual(L.trio(R.slice(0, 1)), []);
});
test("bet365: junta 1º cuarto dentro del partido, usa sus cuotas y sus líneas", () => {
  const q1 = P("C", "1q_reb", .5), pts = P("A", "pts", 9.5), tov = P("T", "tov", 1.5);
  assert.ok(L.entraBetano([pts], q1, "b365")); assert.ok(!L.entraBetano([pts], q1)); assert.ok(!L.entraBetano([pts], tov, "b365")); assert.equal(L.choqueBetano([pts, q1], "b365").length, 0);
  assert.ok(L.b365(q1).exact); assert.ok(!L.b365(P("C", "1q_reb", 1.5)).exact);
  const R = [P("A", "pts", 9.5, { c3: 1.4 }), P("B", "reb", 4.5, { c3: 1.5, cb: 0 }), P("D", "ast", 4.5)]; assert.deepEqual(L.trio(R, "b365").map(c => c.L.length), [2]); assert.ok(!L.trio(R, "b365")[0].L.includes(2));
});
test("casas: elige la que paga más y sabe cuándo solo una puede", () => {
  const a = P("A", "pts", 9.5, { cb: 1.5, c3: 1.6 }), b = P("B", "reb", 4.5, { cb: 1.5, c3: 1.6 }), q = P("C", "1q_reb", .5, { cb: 1.5, c3: 1.3 }), t = P("D", "tov", 1.5, { cb: 1.6 });
  assert.equal(L.casasDe([a, b]).mejor, "b365"); assert.equal(L.casasDe([a, q]).mejor, "b365"); assert.equal(L.casasDe([a, t]).mejor, "betano"); assert.equal(L.casasDe([q, t]).mejor, null);
  assert.equal(L.conDif([P("A", "pts", 9.5)], [["A", "pts", 9.5, 1, 9, 9, 9], ["A", "pts", 9.5, 0, 1.7, 1.9, 0]])[0].c3, 1.9);
});
test("1º cuarto: más y menos, una por jugador y una por partido en Betano", () => {
  const x = (n, eq, rv, u, m) => ({ id: n, n, eq, rv, pk: "1q_pts", l: 4.5, u, q: 1.9, ca: 50, ac: 70, u10: 70, mn: "titular probable", ...m }), Z = [x("A", "LAL", "DEN", 1), x("B", "DEN", "LAL", 0), x("C", "BOS", "NYK", 0), x("D", "MIA", "ORL", 0, { mn: "suplente" }), x("E", "MIA", "ORL", 0, { ac: 60 })];
  assert.equal(L.cuarto(Z).length, 3); assert.deepEqual(L.cuartoCombos(Z).map(c => c.k), ["qd"]);
});
test("armar apuesta de LudoProps: una por partido mientras alcance y con la regla de Betano", () => {
  const x = (n, eq, rv, pk, pr, q = 1.8) => ({ id: n, n, eq, rv, pk, l: 5.5, u: 1, q, pr }), Z = [x("A", "LAL", "DEN", "pts", 60), x("B", "DEN", "LAL", "reb", 59), x("C", "BOS", "NYK", "fga", 55), x("D", "NYK", "BOS", "reb", 54), x("E", "MIA", "ORL", "ast", 0)];
  assert.deepEqual(L.armadoCombos(Z).map(c => c.L.map(i => Z[i].n).join("")), ["AC", "ABC"]);
});
test("suben con las bajas: 12% arriba de la línea y con aumento", () => {
  const R = [P("A", "pts", 20.5), P("B", "pts", 20.5), P("C", "reb", 5.5)]; assert.deepEqual(L.suben(R, [{ id: "A", pts: [24, 3] }, { id: "B", pts: [21, 3] }, { id: "C", reb: [7, -1] }]).map(x => R[x.i].n), ["A"]);
});
test("chance del ticket: la cuota manda antes de empezar y la proyección en vivo", () => {
  const p = { pk: "pts", l: 24.5 }, pre = Array(10).fill({ e: "⏳", n: 2 }); const a = L.ticketPr(pre, pre.map(() => ({ pk: "fg3m", l: 1.5 })), 2099.53); assert.ok(a > 1e-4 && a < 6e-4, a);
  const f = (v, proj, min) => L.pataPr({ e: "🟡", v, n: 25, proj, min }, p, .5); assert.ok(f(18, 29, 28) > .7 && f(18, 21, 34) < .15 && f(18, 25, 30) > .4 && f(18, 25, 30) < .65);
  assert.equal(L.ticketPr([{ e: "✅" }, { e: "✅" }], [p, p], 5), 1); assert.equal(L.ticketPr([{ e: "✅" }, { e: "❌" }], [p, p], 5), 0);
  const un = L.pataPr({ e: "🟢", v: 10, n: 25, proj: 15, min: 30 }, { ...p, u: 1 }, .5); assert.ok(un > .9);
});
test("horario real del salto: +10 min, también cruzando la medianoche", () => {
  assert.equal(L.salto("21:30"), "21:40"); assert.equal(L.salto("23:58"), "00:08"); assert.equal(L.salto("00:00"), "00:10"); assert.equal(L.salto(undefined), "");
});
test("respaldo de bet365: % de últimos 20 y temporada por escalón", async () => {
  const { filas, valores } = await import("../robot/respaldo.mjs");
  const N = ["minutes", "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "totalRebounds", "assists", "blocks", "steals", "points"], P = [...Array(24)].map((_, i) => valores(N, ["30", "2-7", "5", String(i % 4 ? 6 : 3), "1", "0", "20"]));
  assert.equal(P[1].fg3m, 2); assert.equal(P[1].pra, 31);
  const r = filas({ n: "X", eq: "DET", rv: "1", id: "1" }, P, [["ast", 4.5, 1.5], ["ast", 2.5, 1.05], ["ast", 9.5, 7], ["pts", 19.5, 1.9]]);
  assert.deepEqual(r.map(x => [x.pk, x.l, x.u, x.t, x.tn, x.c3]), [["ast", 4.5, 75, 75, 24, 1.5], ["pts", 19.5, 100, 100, 24, 1.9]]); assert.ok(L.b365({ pk: "ast", l: 12.5, oa: 1 }).exact);
});
test("conexiones: pasador y receptor del mismo equipo", () => {
  const C = { c: { A: [["B", 23]] } }, a = { n: "A", eq: "PHI", pk: "ast", l: 5.5, cb: 1.8, u: 70, t: 70 }, b = { n: "B", eq: "PHI", pk: "pts", l: 19.5, cb: 1.7, u: 70, t: 70 };
  assert.equal(L.seAyudan(C, a, b).pc, 23); assert.equal(L.seAyudan(C, b, a).p.n, "A"); assert.equal(L.seAyudan(C, a, { ...b, eq: "HOU" }), null); assert.equal(L.seAyudan(C, a, { ...b, pk: "reb" }), null); assert.equal(L.seAyudan(null, a, b), null);
  assert.deepEqual(L.parejas(C, a, [a, b, { ...b, l: 24.5, u: 30, t: 30 }]), [{ i: 1, pc: 23 }]);
});
test("combinadas: nada por debajo de 1,25 y prefiere patas que se ayudan", () => {
  const R = [P("A", "ast", 5.5, { eq: "PHI", rv: "HOU", u: 90 }), P("B", "pts", 9.5, { eq: "PHI", rv: "HOU", u: 80 }), P("D", "pts", 9.5, { eq: "LAL", rv: "DEN", u: 82 }), P("E", "pts", 9.5, { eq: "MIA", rv: "CHI", u: 99, cb: 1.2 })];
  assert.deepEqual(L.trio(R)[0].L, [0, 2]); L.CXN.c = { A: [["B", 23]] }; assert.deepEqual(L.trio(R)[0].L, [0, 1]); L.CXN.c = {}; assert.ok(!L.trio(R).some(c => c.L.includes(3)));
});
test("una lectura sin líneas firmes no pisa las buenas", () => {
  const f = (n, u, i) => ({ n: n + i, pk: "pts", l: 9.5, u }), buena = [...Array(300)].map((_, i) => f("A", 40 + i % 50, i)), mala = [...Array(600)].map((_, i) => f("B", 20, i));
  assert.ok(L.sana(buena)); assert.ok(!L.sana(mala)); const J = L.juntarLineas(buena, [...mala, { ...buena[0], u: 77 }]); assert.equal(J.length, 900); assert.equal(J.find(p => p.n == "A0").u, 77);
});
test("en vivo solo cuando hay datos reales, no antes del salto", () => {
  assert.ok(!L.empezo({ a: "DET", b: "ATL", cabeza: "", m: { a: "", pa: "", b: "", pb: "" }, tablas: [] })); assert.ok(L.empezo({ m: { pa: "0", pb: "2" }, tablas: [] })); assert.ok(L.empezo({ m: {}, tablas: [{}] }));
});
test("entretiempo de LudoProps: lee jugador, apuesta, % y cuota", () => {
  const R = L.medio([["Jugador", "Apuesta", "En la 1ª mitad", "Qué necesita", "Nuestra", "Casa", "Cuota"], ["Jaylen Brown BOS", "Menos de 2,5 triples", "lleva 0 · 14 min", "0,1 en 15 min", "95%", "80%", "1,17"], ["Trae Young", "Más de 20,5 pts + reb + ast", "lleva 14", "", "61%", "52%", "1,83"], ["", ""]]);
  assert.equal(R.length, 2); assert.deepEqual([R[0].n, R[0].eq, R[0].u, R[0].l, R[0].pk, R[0].pr, R[0].q], ["Jaylen Brown", "BOS", 1, 2.5, "fg3m", 95, 1.17]); assert.deepEqual([R[1].n, R[1].u, R[1].pk, R[1].q], ["Trae Young", 0, "pra", 1.83]);
  assert.deepEqual(L.medioTop(R, 12, 1.25).map(x => x.n), ["Trae Young"]); assert.equal(L.medioPk("rebotes ofensivos"), ""); assert.equal(L.medioPk("asistencias"), "ast"); assert.equal(L.medioPk("dobles anotados"), "fg2m"); assert.equal(L.medioPk("reb + ast"), "ra");
});
test("1º cuarto en vivo: cuenta lo que falta y si está en el banco", () => {
  const p = { pk: "1q_ast", l: 1.5 }, f = (v, rest, enc) => L.pataPr({ e: "🟡", v, rest, enc }, p, .55);
  assert.ok(f(1, 1.67, 0) < .15, f(1, 1.67, 0)); assert.ok(f(1, 1.67, 1) < .3); assert.ok(f(1, 9, 1) > .6); assert.ok(f(0, 2, 1) < .1); assert.ok(L.pataPr({ e: "🟡", v: 1, rest: 1, enc: 1 }, { ...p, u: 1 }, .5) > .7);
});
test("asegurada: cuota 15 a 40, mismo partido, números que ya alcanzó", () => {
  const f = (id, eq, rv, pk, v) => ({ id, n: id, eq, rv, pk, l: 5.5, tn: 25, u: 60, t: 60, mn: "32 min, titular probable", v }), alt = (a, b) => Array.from({ length: 20 }, (_, i) => i % 4 ? a : b);
  const R = [f("A", "CHA", "ORL", "reb", alt(6, 14)), f("B", "ORL", "CHA", "ast", alt(5, 11)), f("C", "LAL", "DEN", "pts", alt(15, 31)), f("D", "ORL", "CHA", "pts", alt(9, 10))], D = [["A", "reb", 12.5, 0, 0, 5, 0], ["B", "ast", 9.5, 0, 0, 5.5, 0], ["C", "pts", 29.5, 0, 0, 5, 0], ["D", "pts", 24.5, 0, 0, 6, 0]];
  const S = L.asegurada(R, D); assert.equal(S.length, 1); assert.deepEqual(S[0].P.map(x => x.n).sort(), ["A", "B"]); assert.equal(S[0].q, 27.5); assert.equal(S[0].P[0].h, 5); assert.ok(S[0].pr > .03 && S[0].pr < .07); assert.equal(L.asegurada(R.map(p => ({ ...p, mn: "20 min, suplente" })), D).length, 0);
});
test("asegurada: se corrige sola con lo medido, sin mirar el mismo día", () => {
  const d = { "2026-12-24": { G: { asP: { n: 50, g: 10, sp: 20 }, asP_reb: { n: 45, g: 8, sp: 18 } } }, "2026-12-25": { G: { asP: { n: 30, g: 6, sp: 12 } } } };
  L.ajAseg(d); assert.ok(L.ASF["*"] > .6 && L.ASF["*"] < .65 && L.ASF.reb > .6 && L.ASF.reb < .7); L.ajAseg(d, "2026-12-25"); assert.equal(L.ASF["*"], undefined); assert.ok(L.ASF.reb); L.ajAseg({}); assert.deepEqual({ ...L.ASF }, {});
});
test("triple-doble en vivo: necesita 10 en los tres rubros", () => {
  const f = (tri, pk, gm = 24, min = 16) => L.pataPr({ e: "⏳", v: 0, tri, gm, min }, { pk, l: .5 }, .2);
  assert.ok(f([5, 5, 5], "td") > .04 && f([5, 5, 5], "td") < .2); assert.ok(f([2, 6, 6], "td") < .03); assert.ok(f([12, 10, 9], "td") > .85); assert.ok(f([5, 5, 5], "dd") > f([5, 5, 5], "td")); assert.ok(f([9, 9, 9], "td", 48) < .01);
  const g = { games: [{ a: "CHI", b: "MIA", tablas: [{ eq: "CHI", h: ["Jugador", "MIN", "PTS", "REB", "AST", "STL", "BLK"], rows: [["Josh Giddey", "30", "11", "10", "12", "1", "0"]] }] }] }; const s = L.liveFind({ n: "Josh Giddey", pk: "td", l: .5 }, g); assert.equal(s.v, 1); assert.deepEqual(s.tri, [11, 10, 12]);
});
test("en vivo: si ya pasó sus minutos habituales pero queda partido, todavía puede sumar", () => {
  const g = det => ({ cabeza: "POR 80 En vivo BOS 78", m: { a: "POR", pa: "80", b: "BOS", pb: "78", est: "En vivo", det } }), p = { pk: "ast", l: 4.5, mn: "28 min" }, ch = det => { const s = { v: 3, min: 29, gm: g(det) }, e = L.liveEstado(p, s); return L.pataPr({ e: e.e, v: 3, n: 5, proj: e.proj, min: 29 }, p, .6); };
  assert.ok(ch("4º cuarto · 9:00") > .08, ch("4º cuarto · 9:00")); assert.ok(ch("4º cuarto · 0:20") < .02);
});
test("camisetas: saca fondo y número de la foto, y usa la del partido que corresponde", () => {
  const M = (a, b) => [...Array(80).fill(a), ...Array(20).fill(b)], [f, n] = L.colorCamiseta(M([212, 212, 212], [85, 37, 131]));
  assert.equal(f, "#fafafa"); assert.equal(n, "#552583"); assert.ok(L.claraCam(f)); assert.equal(L.colorCamiseta(M([28, 57, 115], [40, 60, 110]))[1], "#ffffff");
  assert.equal(L.colorCamiseta(M([212, 212, 212], [110, 110, 110]))[1], null);
  const C = { d: { "2026-12-23|DEN": ["#a"], "2026-12-25|DEN": ["#b"], "2026-12-27|DEN": ["#c"] } };
  assert.equal(L.camisetaDe(C, "DEN", "2026-12-23")[0], "#a"); assert.equal(L.camisetaDe(C, "DEN", "", "2026-12-24")[0], "#b"); assert.equal(L.camisetaDe(C, "LAL", "", "2026-12-24"), null); assert.equal(L.camisetaDe(null, "LAL"), null);
});
test("puede no volver: noticias y tiempo sin jugar", () => {
  assert.equal(L.novedad("Coby White: Won\u2019t return Wednesday https://x.y").k, "no"); assert.equal(L.novedad("Derrick White: Leaves for locker room").k, "duda"); assert.equal(L.novedad("Luka Doncic: Exits with quad injury Wednesday").k, "duda");
  assert.equal(L.novedad("Coby White: Returns Wednesday").k, "si"); for (const t of ["Anthony Davis: Ruled out for Wednesday", "Cameron Boozer: Set to return Monday", "VJ Edgecombe: Shooting slump continues", "sin dos puntos"]) assert.equal(L.novedad(t), null, t);
  const V = u => ({ ahora: 34, J: [{ id: "1", n: "DeMar DeRozan", eq: "DEN", st: 0, m: 6, E: [{ t: 10, w: 1e6 }, { t: u, w: 2e6, out: 1 }] }] }), rot = { 1: [16, 20, 10] };
  assert.equal(L.noVuelve(V(16.2), rot, [], {}, 0)[0].k, "h1"); assert.equal(L.noVuelve(V(12), rot, [], {}, 0)[0].k, "h5"); assert.equal(L.noVuelve(V(25), rot, [], {}, 0).length, 0);
  const no = { n: "DeMar DeRozan", k: "no", x: "", ts: 3e6 }; assert.equal(L.noVuelve(V(25), rot, [no], {}, 0)[0].k, "no"); assert.equal(L.noVuelve(V(25), rot, [no, { ...no, k: "si", ts: 4e6 }], {}, 0).length, 0);
  assert.equal(L.noVuelve(V(25), rot, [no], {}, 5e6).length, 0, "noticia de antes del partido"); assert.equal(L.noVuelve({ ahora: 34, J: [{ ...V(25).J[0], E: [{ t: 10, w: 1e6 }, { t: 30, w: 9e6 }] }] }, rot, [no], {}, 0).length, 0, "ya volvió");
});
test("cómo gana: separa cash out, devoluciones y qué pasaba si aguantaba", () => {
  const Z = L.estilo([{ st: 10, co: 100, q: 20, n: 3, cash: 1, pr: 200, sal: 0 }, { st: 10, co: 50, q: 30, n: 2, cash: 1, pr: 300, sal: 1 }, { st: 10, co: 10, q: 8, n: 2, cash: 1, pr: 80, sal: 1 }, { st: 20, co: 0, q: 6, n: 5, cash: false, pr: 120, sal: 0 }, { st: 5, co: 20, q: 4, n: 1, cash: false, pr: 20, sal: 1 }]);
  assert.equal(Z.dev, 1); assert.equal(Z.n, 4); assert.equal(Z.res, 125); assert.equal(Z.top, 90); assert.deepEqual([Z.cerro.n, Z.fin.n, Z.fin.v], [2, 2, 1]); assert.deepEqual(Z.vs, { n: 2, co: 150, si: 300, sal: 1 }); assert.equal(Z.cuota.find(g => g.t == "De 15 a 40").n, 2);
});
test("cerrar en vivo: congela antes del salto, sigue la chance y mide cerrar contra aguantar", () => {
  const D = {}, C = [{ q: 20, pr: .05, P: [{ n: "Austin Reaves", eq: "LAL", rv: "DEN", pk: "ast", l: 9.5, q: 4, pr: .22, mn: "34 min" }, { n: "Jamal Murray", eq: "DEN", rv: "LAL", pk: "reb", l: 6.5, q: 5, pr: .2, mn: "34 min" }] }], G = [{ id: "1", a: "LAL", b: "DEN", st: 1000 }];
  assert.equal(L.cierreCongela(D, C, G, 500), 1); assert.equal(L.cierreCongela(D, C, G, 600), 0); assert.equal(L.cierreCongela(D, [], G, 2000), 0); assert.ok(D[1]);
  const box = (det, ast, reb, min, est = "En vivo") => [{ id: "1", a: "LAL", b: "DEN", cabeza: "LAL 50 " + est + " DEN 50", m: { a: "LAL", b: "DEN", pa: "50", pb: "50", est, det }, tablas: [{ eq: "LAL", h: ["Jugador", "MIN", "PTS", "REB", "AST"], rows: [["Austin Reaves", min, "9", "2", ast]] }, { eq: "DEN", h: ["Jugador", "MIN", "PTS", "REB", "AST"], rows: [["Jamal Murray", min, "9", reb, "1"]] }] }];
  L.cierreAnota(D, box("1º cuarto · 6:00", 1, 1, "6")); L.cierreAnota(D, box("1º cuarto · 6:00", 1, 1, "6")); assert.equal(D[1].h.length, 1); L.cierreAnota(D, box("Entretiempo", 9, 6, "18")); assert.ok(D[1].h[1][0] == 24 && D[1].h[1][1] > .7, JSON.stringify(D[1].h));
  L.cierreAnota(D, box("", 9, 8, "36", "Final")); assert.deepEqual([D[1].fin, D[1].g, D[1].anul, D[1].v], [1, 0, undefined, [9, 8]]); assert.equal(L.cierreAnota(D, box("", 9, 8, "36", "Final")), 0);
  const Z = L.cierreMide({ d: D }, .8), r = Object.fromEntries(Z.R.map(x => [x.k, x])); assert.equal(Z.n, 1); assert.equal(r.ag.x, 0); assert.ok(r.et.x > 11 && r.c4.x == r.et.x && r.c4.n == 1); assert.equal(L.cierreMide({}), null);
  const F = { 1: { ...D[1], fin: undefined, g: undefined, h: [] } }, f = box("", 11, 8, "36", "Final"); f[0].tablas.pop(); L.cierreAnota(F, f); assert.equal(F[1].anul, 1); assert.equal(L.cierreMide({ d: F }), null);
});
test("🚑 avisa una vez por jugador, sube de duda a confirmado y no avisa si no juega hoy", async () => {
  await import("../robot/ambulancia-lib.js"); const M = globalThis.AMB, d = {}, N = t => ({ ...L.novedad(t[1]), ts: t[0] }), o = { desde: 100, eqDe: n => /Harris/.test(n) ? "SAS" : null, med: { duda: [31, 44], no: [33, 33] }, tks: [{ patas: [{ n: "Tobias Harris", pk: "reb", l: 6.5 }] }, { patas: [{ n: "Tobias Harris", pk: "reb", l: 6.5, u: 1 }] }] };
  const a = [N([110, "Tobias Harris: Questionable to return Friday (calf)"]), N([115, "Otro Jugador: Won't return Friday"]), N([50, "Tobias Harris: Won't return"])];
  let r = M.avisos(a, d, o); assert.equal(r.length, 1); assert.match(r[0].titulo, /Tobias Harris \(Spurs\) puede no volver/); assert.match(r[0].cuerpo, /^Pantorrilla\. Vestuario o duda: no vuelve 64 de cada 100\.\n🎟️ Está en 1 ticket tuyo/);
  assert.equal(M.avisos(a, d, o).length, 0); a.push(N([120, "Tobias Harris: Won't return Friday"])); r = M.avisos(a, d, o); assert.match(r[0].titulo, /NO VUELVE/); assert.equal(M.avisos(a, d, o).length, 0);
  a.push(N([130, "Tobias Harris: Returns Friday"])); assert.equal(M.avisos(a, d, o).length, 0); a.push(N([140, "Tobias Harris: Heads to locker room"])); assert.equal(M.avisos(a, d, o).length, 1);
});
test("🔗 el enlace de Betano de otro país pasa al de Argentina", async () => { const { aArgentina } = await import("../robot/enlaces.mjs");
  assert.equal(aArgentina("https://www.betano.de/live/new-york-knicks-san-antonio-spurs/90599515/"), "https://www.betano.bet.ar/live/new-york-knicks-san-antonio-spurs/90599515/");
  assert.equal(aArgentina("https://www.betano.de/match-odds/a-b/123/"), "https://www.betano.bet.ar/cuotas-de-partido/a-b/123/"); assert.equal(aArgentina("https://otra.com/live/a/1/"), ""); });

test("Un Final antes de hora (LudoProps) no cierra tickets y la corrección de ESPN les gana a las copias viejas", () => {
  const g = { a: "MIA", b: "BOS", m: { a: "MIA", pa: "7", b: "BOS", pb: "9", est: "Final", det: "" }, cabeza: "MIA 7 Final BOS 9", tablas: [{ rows: [[]] }] };
  assert.ok(!/final/i.test(L.sanaFinal(g).cabeza + L.sanaFinal(g).m.est)); assert.equal(L.sanaFinal({ ...g, rt: 1 }).m.est, "Final");
  assert.equal(L.sanaFinal({ ...g, m: { ...g.m, pa: "93", pb: "88" } }).m.est, "Final");
  assert.deepEqual([L.resPata({ l: 5.5 }, 3, false), L.resPata({ l: 5.5 }, 3, true), L.resPata({ l: 5.5 }, 6, false), L.resPata({ l: 1.5, u: 1 }, 1, false), L.resPata({ l: 1.5, u: 1 }, 1, true), L.resPata({ l: 1.5, u: 1 }, 2, false)], ["", "p", "g", "", "g", "p"]);
  const T = p => ({ id: "a", mod: 1, fecha: "2026-12-25", patas: [{ n: "X", pk: "pts", l: 5.5, ...p }] }), mal = T({ res: "p", fin: 3 }), bien = T({ rv: 9 });
  for (const u of [L.unirTk(mal, bien), L.unirTk(bien, mal)]) assert.deepEqual(u.patas[0], { n: "X", pk: "pts", l: 5.5, rv: 9 });
  assert.equal(L.unirTk(mal, T({ rv: 9, res: "g", fin: 8 })).patas[0].res, "g"); assert.equal(L.unirTk(T({}), mal).patas[0].res, "p"); assert.equal(L.nucleoTk(mal), L.nucleoTk(bien));
});

test("Cancha: cada jugada de ESPN sale con quién, dónde y si entró", () => {
  const S = { boxscore: { players: [{ team: { id: "2", abbreviation: "BOS" }, statistics: [{ athletes: [["6", "Jayson Tatum"], ["7", "Derrick White"]].map(([id, displayName]) => ({ athlete: { id, displayName } })) }] }, { team: { id: "14", abbreviation: "MIA" }, statistics: [{ athletes: [{ athlete: { id: "5", displayName: "Bam Adebayo" } }] }] }] } };
  const J = (t, ty, text, ids, o = {}) => ({ type: { text: ty }, text, team: { id: t }, period: { number: 1 }, clock: { displayValue: "9:00" }, participants: ids.map(id => ({ athlete: { id } })), ...o });
  S.plays = [J("2", "Jump Shot", "Jayson Tatum makes 26-foot three point jumper (Derrick White assists)", ["6", "7"], { shootingPlay: true, scoringPlay: true, scoreValue: 3, coordinate: { x: 25, y: 26 } }),
    J("14", "Layup", "Derrick White blocks Bam Adebayo's 3-foot layup", ["5", "7"], { shootingPlay: true, scoringPlay: false, coordinate: { x: -214748340, y: -214748365 } }),
    J("2", "Defensive Rebound", "Celtics defensive team rebound", []), J("2", "Defensive Rebound", "Jayson Tatum defensive rebound", ["6"]), J("14", "Free Throw - 1 of 2", "Bam Adebayo misses free throw 1 of 2", ["5"], { shootingPlay: true })];
  const R = L.jugadasDe(S); assert.deepEqual(R.map(j => [j.k, j.n, j.eq, j.ok]), [["tiro", "Jayson Tatum", "BOS", 1], ["tiro", "Bam Adebayo", "MIA", 0], ["reb", "Jayson Tatum", "BOS", undefined], ["libre", "Bam Adebayo", "MIA", 0]]);
  assert.deepEqual([L.totalesDe(R, "Jayson Tatum", 99), L.totalesDe(R, "Derrick White", 99)], [{ pts: 3, reb: 1, ast: 0, fg3m: 1, fg2m: 0, stl: 0, blk: 0, tov: 0, pf: 0 }, { pts: 0, reb: 0, ast: 1, fg3m: 0, fg2m: 0, stl: 0, blk: 1, tov: 0, pf: 0 }]);
  assert.deepEqual([R[0].t3, R[0].n2, R[0].y, R[1].tap, R[1].y], [1, "Derrick White", 26, "Derrick White", 3]);
});

test("🧹 combinada de paliza: junta los menos ya cumplidos de los titulares sentados", () => {
  const j = (n, pts, reb, ast, x) => ({ n, eq: "MIA", af: 9, fuera: 1, v: { pts, reb, ast }, ...x });
  const J = [j("Davion Mitchell", 4, 3, 2), j("Giannis Antetokounmpo", 21, 7, 1), j("Bam Adebayo", 10, 7, 2)];
  const lin = { "Giannis Antetokounmpo": [["pts", 21.5, 0], ["reb", 7.5, 0], ["ast", 2.5, 0]], "Bam Adebayo": [["pts", 17.5, 0], ["reb", 8.5, 0], ["ast", 3.5, 1.65], ["pra", 29.5, 0]], "Davion Mitchell": [["pts", 7.5, 0], ["reb", 2.5, 0], ["ast", 4.5, 0]] };
  const x = L.paliza(38, 41, J, lin); assert.equal(x.eq, "MIA"); assert.deepEqual(x.J.map(a => a.p.map(p => p.pk + p.l).join(" ")), ["pts21.5 reb7.5 ast2.5", "pts17.5 reb8.5 ast3.5", "pts7.5 ast4.5"]);
  assert.equal(L.paliza(38, 12, J, lin), null, "partido parejo"); assert.equal(L.paliza(37, 41, J, lin), null, "arranque del 4º: suelen volver"); assert.equal(L.paliza(39, 24, J, lin), null, "24 abajo: recién desde el 41"); assert.ok(L.paliza(41, 24, J, lin)); assert.equal(L.paliza(41, 41, J.map(a => ({ ...a, af: 4 })), lin), null, "recién salieron"); assert.equal(L.paliza(25, 41, J, lin), null, "temprano"); assert.equal(L.paliza(38, 41, J.map(a => ({ ...a, fuera: 0 })), lin), null, "están jugando");
  assert.equal(L.paliza(38, 41, J, {}).lineas, 0, "sin líneas avisa igual a quién mirar");
});

test("🧹 aviso de paliza desde ESPN: sabe quién está sentado y no avisa si vuelve", () => {
  const at = (id, n, st, s, active) => ({ active, starter: st, athlete: { id, displayName: n }, stats: s }), L2 = ["MIN", "PTS", "REB", "AST"];
  const pl = (per, clk, text, ...ids) => ({ period: { number: per }, clock: { displayValue: clk }, text, participants: ids.map(id => ({ athlete: { id } })) });
  const S = { boxscore: { players: [{ team: { id: "1", abbreviation: "MIA" }, statistics: [{ labels: L2, athletes: [at("1", "Giannis Antetokounmpo", true, ["27", "21", "7", "1"], false), at("2", "Bam Adebayo", true, ["22", "10", "7", "2"], false), at("3", "Myron Gardner", false, ["7", "6", "1", "0"], true)] }] }] },
    plays: [pl(3, "5:00", "Myron Gardner enters the game for Bam Adebayo", "3", "2"), pl(3, "2:00", "Nikola Jovic enters the game for Giannis Antetokounmpo", "9", "1"), pl(4, "8:00", "Myron Gardner makes jumper", "3")] };
  const lin = { "Giannis Antetokounmpo": [["pts", 21.5, 0], ["reb", 7.5, 0]], "Bam Adebayo": [["pts", 17.5, 0]] }, { t, J } = L.titulares(S), x = L.paliza(t, 41, J, lin);
  assert.equal(x.J.length, 2); const [ti, cu] = L.palizaTxt(x, { a: "MIA", b: "BOS", pa: 61, pb: 102 }); assert.match(ti, /Heat 61 - Celtics 102/); assert.match(cu, /Antetokounmpo: menos 21,5 pts, 7,5 reb\nAdebayo: menos 17,5 pts/);
  S.plays.push(pl(4, "7:30", "Giannis Antetokounmpo enters the game for Myron Gardner", "1", "3")); const y = L.titulares(S); assert.equal(L.paliza(y.t, 41, y.J, lin), null, "volvió Giannis: queda uno solo");
});

test("🧪 menos del descanso: 3 figuras del que pierde por 15+", () => {
  const J = [["Giannis Antetokounmpo", 10], ["Bam Adebayo", 10], ["Davion Mitchell", 3], ["Pelle Larsson", 4]].map(([n, pts]) => ({ n, eq: "MIA", v: { pts } })), lin = { "Giannis Antetokounmpo": [["pts", 21.5, 1.8], ["reb", 7.5, 0]], "Bam Adebayo": [["pts", 17.5, 0]], "Davion Mitchell": [["pts", 8.5, 0]], "Pelle Larsson": [["pts", 7.5, 0]] };
  assert.deepEqual(L.descanso(19, J, lin).J.map(j => j.l), [21.5, 17.5, 8.5]); assert.equal(L.descanso(14, J, lin), null); assert.equal(L.descanso(19, J, {}).lineas, 0);
});

test("quintetos oficiales de la NBA: confirma titulares y baja al que va al banco", () => {
  const P = (n, position, lineupStatus = "Confirmed") => ({ playerName: n, position, lineupStatus });
  const D = { games: [{ awayTeam: { teamAbbreviation: "DEN", players: [P("Jamal Murray", "PG", "Expected"), P("Nikola Jokić", "C", "Expected")] }, homeTeam: { teamAbbreviation: "GSW", players: [P("Stephen Curry", "PG"), P("Brandin Podziemski", "SG"), P("Gui Santos", "SF"), P("Yaxel Lendeborg", "PF"), P("Draymond Green", "C"), P("Charles Bassey", "")] } }] };
  const Q = L.quintetos(D); assert.deepEqual(Object.keys(Q), ["GSW"], "solo los confirmados");
  const R = [{ n: "Stephen Curry", eq: "GSW", mn: "32 min, titular probable" }, { n: "Charles Bassey", eq: "GSW", mn: "titular probable, 24 min" }, { n: "Nikola Jokic", eq: "DEN", mn: "34 min, titular probable" }];
  assert.equal(L.ponQuintetos(R, Q), 2); assert.deepEqual(R.map(p => p.mn), ["32 min, titular confirmado", "24 min, suplente", "34 min, titular probable"]); assert.equal(L.ponQuintetos(R, Q), 0, "no repite");
});

test("cambió su juego: qué cambió, por quién y qué jugar", () => {
  const H = {}, T = {}, dia = i => "2026-12-" + String(i).padStart(2, "0"), at = ([n, t3, min, pts]) => ({ athlete: { id: n, displayName: n }, stats: [String(min), String(pts), t3, "3", "1"] });
  for (let i = 1; i <= 12; i++) { const X = [["Pivot Nuevo", i > 9 ? ["0-0", "2-2", "1-2"][i - 10] : "0-0", 28, 8], ["Pivot Igual", "0-0", 28, 8], ["Mas Minutos", "2-5", i > 9 ? 31 : 15, i > 9 ? 16 : 6]]; if (i < 10) X.push(["El Lesionado", "3-8", 33, 20]);
    L.sumaCaja(H, { boxscore: { players: [{ team: { abbreviation: "GS" }, statistics: [{ labels: ["MIN", "PTS", "3PT", "REB", "AST"], athletes: X.map(at) }] }] } }, dia(i), T); }
  const R = L.cambios(H, "2026-12-13", T); assert.deepEqual(R.map(x => [x.n, x.k, x.eq]), [["Pivot Nuevo", "t3", "GSW"], ["Mas Minutos", "min", "GSW"]]);
  assert.deepEqual(R[0].u.slice(-3).map(v => v[0] + "/" + v[1]), ["0/0", "2/2", "1/2"]); assert.deepEqual(R[0].sg, { k: "fg3a", N: 1 }); assert.deepEqual(R[1].sg, { k: "pts", N: 13 }); assert.deepEqual(R[1].fa, [{ n: "El Lesionado", m: 33 }]);
  const P = L.parteEspn({ injuries: [{ injuries: [{ status: "Out", athlete: { displayName: "El Lesionado" } }, { status: "Day-To-Day", athlete: { displayName: "Otro" } }] }] }); assert.deepEqual([P("El Lesionado"), P("Otro"), P("Nadie")], ["out", "duda", ""]);
  const con = e => R.map(x => ({ ...x, es: "", fa: x.fa.map(a => ({ ...a, e })) })); assert.equal(L.cambioJugada(con("out")).length, 2); assert.equal(L.cambioJugada(con("")).length, 0, "si volvió el lesionado, no se sugiere"); assert.deepEqual(L.cambioJugada(con("out").map(x => ({ ...x, an: 1 }))).map(x => x.k), ["min"], "el que ya tiraba uno no va en la jugada"); assert.equal(L.cambios(H, "2026-12-30", T).length, 0, "si hace mucho que no juega, no va");
});

test("🚑 raro que no juegue: avisa una vez, con lo que lleva y sus líneas, y no en paliza", async () => {
  await import("../robot/ambulancia-lib.js"); const p = (id, q, ty, tx, who, per, clk) => ({ id: String(id), type: { text: ty }, text: tx, period: { number: per }, clock: { displayValue: clk }, team: { id: "22" }, participants: [{ athlete: { id: who } }], wallclock: "2026-12-26T01:00:00Z", ...q });
  const at = (id, n) => ({ athlete: { id, displayName: n }, starter: false, stats: ["6"] }), S = { boxscore: { players: [{ team: { id: "22", abbreviation: "ORL" }, statistics: [{ labels: ["MIN"], athletes: [at("9", "Kevin Porter Jr."), at("8", "Jalen Suggs")] }] }] }, plays: [p(1, {}, "Defensive Rebound", "Kevin Porter Jr. defensive rebound", "9", 1, "4:00"), p(2, {}, "Defensive Rebound", "Jalen Suggs defensive rebound", "8", 3, "6:00")] };
  const o = { rot: { 9: [14, 20, 10] }, med: { h5: [53, 80] }, dicho: {}, d: 5, r: [{ n: "Kevin Porter Jr.", eq: "ORL", pk: "pts", l: 9.5 }, { n: "Kevin Porter Jr.", eq: "ORL", pk: "reb", l: .5 }], tks: [] }, R = globalThis.AMB.raros(S, o);
  assert.equal(R.length, 1); assert.match(R[0].cuerpo, /Afuera hace 22 min, lo normal es hasta 14[\s\S]*Lleva 0 pts, 1 reb, 0 ast\. Antes del partido: 9,5 pts\./); assert.equal(globalThis.AMB.raros(S, { ...o, d: 25 }).length, 0); assert.equal(globalThis.AMB.raros(S, { ...o, dicho: { 9: 1 } }).length, 0);
  const sin = { ...o, r: [{ n: "Jalen Suggs", eq: "ORL", pk: "pts", l: 9.5, cb: 1.8 }] }; assert.equal(globalThis.AMB.raros(S, sin).length, 0, "Betano no lo ofrece"); assert.equal(globalThis.AMB.raros(S, { ...sin, lin: { "Kevin Porter Jr.": [] } }).length, 1, "lo ofreció en el entretiempo"); assert.equal(globalThis.AMB.raros(S, { ...sin, tks: [{ patas: [{ n: "Kevin Porter Jr.", pk: "reb", l: 4.5 }] }] }).length, 1, "está en un ticket");
});
test("🧊 under de uno solo: el ticket de Boozer al final del 3º", () => {
  const L = globalThis.LP, pl = [], add = (k, o) => pl.push({ id: pl.length + 1, n: "Cameron Boozer", k, ...o }); for (let i = 0; i < 4; i++) add("reb"); for (let i = 0; i < 2; i++) add("tiro", { ok: 1, pts: 2 }); add("tiro", { ok: 1, t3: 1, pts: 3 }); add("per"); pl.push({ id: 99, n: "X", n2: "Cameron Boozer", k: "tiro", ok: 1, pts: 2 });
  const V = { ahora: 36, J: [{ id: "7", n: "Cameron Boozer", eq: "MEM", st: 1, m: 15, E: [{ t: 0 }, { t: 34, out: 1 }] }] }, rot = { 7: [12, 30, 10] }, [x] = L.limitados(V, pl, rot, () => 21, () => true);
  assert.deepEqual(x.L.map(p => p.pk + p.l), ["reb7.5", "ast2.5", "fg2m2.5", "fg3m1.5", "stl0.5", "blk0.5", "tov2.5"]); assert.equal(x.p, .54); assert.match(L.limTxt(x)[1], /Menos: 7,5 rebotes, 2,5 asistencias/);
  assert.equal(L.limitados(V, pl, rot, () => 21, () => false).length, 0, "Betano no lo ofrece"); assert.equal(L.limitados({ ...V, J: [{ ...V.J[0], m: 24 }] }, pl, rot, () => 5, () => true).length, 0, "partido parejo y jugó lo suyo");
  assert.equal(L.limitados({ ahora: 24, J: [{ ...V.J[0], m: 7, E: [{ t: 0 }, { t: 15, out: 1 }] }] }, pl, rot, () => 4, () => true).length, 0, "al descanso y parejo no se recomienda");
});
test("❄️ registro de los unders de uno solo: anota una vez, corrige y separa abiertas de cerradas", async () => {
  process.env.GIST_TOKEN = process.env.GIST_TOKEN || "x"; const L = globalThis.LP, { anota, corrige, vacio } = await import("../robot/solos.mjs"), D = vacio(null), x = { id: "7", n: "Cameron Boozer", eq: "MEM", d: -21, f: 1, m: 15, nor: 30, p: .54, corto: 0, L: [{ pk: "reb", l: 4.5, v: 1 }, { pk: "stl", l: .5, v: 0 }] };
  assert.equal(anota(D, "2026-12-28", [x], 36.2, { "Cameron Boozer": [["pts", 9.5, 0], ["reb", 5.5, 1.8]] }), 1); assert.equal(anota(D, "2026-12-28", [{ ...x, p: .9 }], 40, null), 0, "solo la primera vez"); assert.deepEqual(D.d["2026-12-28"]["7|r"].b, ["pts", "reb"]);
  anota(D, "2026-12-28", [{ ...x, id: "8", n: "Zach Edey" }], 40, { "Otro Tipo": [["pts", 1.5, 0]] }); assert.deepEqual(D.d["2026-12-28"]["8|r"].b, [], "la casa tenía líneas, pero no de él"); anota(D, "2026-12-28", [{ ...x, id: "9", n: "Sin Dato", eq: "LAL" }], 40, null); assert.equal(D.d["2026-12-28"]["9|r"].b, null);
  const pl = [{ id: 1, n: "Cameron Boozer", k: "reb" }, { id: 2, n: "Zach Edey", k: "stl" }, { id: 3, n: "X", n2: "Zach Edey", k: "rob" }]; for (let i = 0; i < 6; i++) pl.push({ id: 9 + i, n: "Zach Edey", k: "reb" }); assert.equal(corrige(D.d["2026-12-28"], pl, ["MEM", "UTA"]), 2, "el de otro partido queda sin corregir"); assert.equal(D.d["2026-12-28"]["7|r"].g, 1); assert.equal(D.d["2026-12-28"]["8|r"].g, 0); assert.deepEqual(D.d["2026-12-28"]["8|r"].x[0], ["reb", 6]);
  { const dia = { [L.nvClave("Nikola Jović")]: L.nvEntrada("Nikola Jović", "MIA", 20, .64), [L.nvClave("T.J. McConnell")]: L.nvEntrada("T.J. McConnell", "IND", 30, .7) }; assert.deepEqual(Object.keys(dia), ["nikola-jovic|v", "t-j-mcconnell|v"]); const V = { J: [{ n: "Nikola Jovic", eq: "MIA", E: [{ t: 5 }, { t: 19.8, out: 1 }, { t: 31 }] }, { n: "T.J. McConnell", eq: "IND", E: [{ t: 0 }, { t: 29, out: 1 }] }] };
    assert.equal(corrige(dia, [], ["MIA", "IND"], V), 2); assert.equal(dia["nikola-jovic|v"].g, 0, "volvió a entrar"); assert.equal(dia["t-j-mcconnell|v"].g, 1, "no volvió"); const Q = L.solosResumen({ d: { "2026-12-28": dia }, ab: { "2026-12-28|nikola-jovic|v": 1 } }); assert.deepEqual([Q.nv, Q.tot, Q.res], [{ g: 1, n: 2 }, { g: 0, n: 0 }, { g: 1, n: 1 }], "no se mezcla con los de uno solo"); }
  D.ab["2026-12-28|8|r"] = 0; const R = L.solosResumen(D, (f, e) => e.n === "Cameron Boozer"); assert.deepEqual([R.tot, R.ab, R.ce, R.pas], [{ g: 1, n: 2 }, { g: 1, n: 1 }, { g: 0, n: 1 }, 1]);
});
test("📣 noticias del canal de Telegram y cómo se juntan con RotoWire", () => {
  const L = globalThis.LP, v = t => { const x = L.novedadTG(t); return x && x.n + "/" + x.k; };
  for (const [t, r] of [["❓ ❗️ Kevin Porter Jr. (hip) questionable to return Saturday.", "Kevin Porter Jr./duda"], ["❗️ John Collins headed to locker room Saturday.", "John Collins/duda"], ["🚫 ❗️ Kevin Porter Jr. (hip) - done for the night Saturday.\n\n#Ad | Others are cashing in", "Kevin Porter Jr./no"], ["❗️ Ryan Dunn (ankle) - left for the locker room Saturday.", "Ryan Dunn/duda"], ["❗️ Victor #Wembanyama (ankle) - back in Friday's game.", "Victor Wembanyama/si"], ["🚫 ❗️ Luka #Doncic (quad contusion) - done for the night Wednesday.", "Luka Doncic/no"], ["❓ Updated ❗️ Darius Garland (ankle) questionable to return Wednesday.", "Darius Garland/duda"],
    ["❗️ Stephen Curry (injury management) probable for Sunday.", null], ["Clippers starters for Saturday: Wagler, Ingram", null], ["❗️ Donte DiVincenzo (injury management) out for Sunday.", null], ["", null]]) assert.equal(v(t), r, t);
  assert.match(L.novedadTG("🚫 ❗️ Kevin Porter Jr. (hip) - done for the night Saturday.").x, /^hip/);
  const tg = [{ n: "Ryan Dunn", k: "duda", ts: 1e6 }, { n: "Ryan Dunn", k: "si", ts: 1.1e6 }], U = L.unirNov(tg, [{ n: "Ryan Dunn", k: "duda", ts: 1.2e6 }, { n: "Naz Reid", k: "no", ts: 1.05e6 }]);
  assert.deepEqual(U.map(x => x.n + x.k), ["Ryan Dunnduda", "Naz Reidno", "Ryan Dunnsi"], "el aviso tardío no tapa que volvió");
});
test("📣 Basketball Monster: lee los avisos de partido y saca los demás", () => {
  const L = globalThis.LP, v = t => { const x = L.novedadBM(t); return x && x.n + "/" + x.k; };
  for (const [t, r] of [["! John Collins PF DET - Will not return - Saturday at CHI (Left Ankle) - 1st 00:00", "John Collins/no"], ["Ryan Dunn SF PHO - In the Locker Room - Saturday at DAL - 1st 5:35", "Ryan Dunn/duda"], ["Ryan Dunn SF PHO - Has Returned - Saturday at DAL", "Ryan Dunn/si"], ["Kevin Porter Jr. SG ORL - Questionable to return - Saturday vs TOR (right hip soreness) - 2nd 7:47", "Kevin Porter Jr./duda"], ["Kingston Flemings PG ATL - Ejected - Wednesday vs DET - 3rd 2:35", "Kingston Flemings/no"],
    ["! Bones Hyland PG MIN - Out - Sunday at GSW (right ankle sprain)", null], ["! Jonathan Kuminga PF MIN - Questionable - Sunday at GSW (x)", null], ["Memphis Grizzlies - Starting - Memphis Grizzlies: Cam Spencer", null]]) assert.equal(v(t), r, t);
  assert.match(L.novedadBM("! John Collins PF DET - Will not return - Saturday at CHI (Left Ankle) - 1st 00:00").x, /Ankle/);
  assert.equal(L.unirNov([{ n: "A B", k: "no", ts: 5e5 }], [{ n: "A B", k: "no", ts: 3e5 }], [{ n: "A B", k: "no", ts: 9e5 }])[0].ts, 3e5, "queda la primera"); 
});
test("🚑 antes del partido: quién no juega, quién está en duda y quién va al banco", () => {
  const L = globalThis.LP, v = t => { const x = L.novedadPre(t); return x && [x.n, x.k, x.dia].join("/"); };
  for (const [t, r] of [["🚫 Jusuf #Nurkic (injury management) - OUT for Sunday (injury report).", "Jusuf Nurkic/out/Sunday"], ["🚫 Moussa Diabate (concussion-like symptoms) - OUT for Sunday (injury report).\n\n#Ad | The next big run", "Moussa Diabate/out/Sunday"], ["✅ Grayson Allen (knee) - off the injury report for Sunday.", "Grayson Allen/juega/Sunday"], ["🚫 Victor #Wembanyama (ankle) - OUT Sunday.", "Victor Wembanyama/out/Sunday"], ["🤕 Jordan McLaughlin (illness) - now DOUBTFUL for Sunday (downgraded).", "Jordan McLaughlin/duda/Sunday"],
    ["Allen Graves PF TOR - Off the Bench - Saturday at ORL", "Allen Graves/banco/Saturday"], ["! Bones Hyland PG MIN - Out - Sunday at GSW (right ankle sprain)", "Bones Hyland/out/Sunday"], ["! Quentin Grimes SG LAL - Playing - Sunday vs MEM (right finger splint)", "Quentin Grimes/juega/Sunday"],
    ["❓ ❗️ Kevin Porter Jr. (hip) questionable to return Saturday.", null], ["🚫 ❗️ Kevin Porter Jr. (hip) - done for the night Saturday.", null], ["John Collins PF DET - Will not return - Saturday at CHI", null], ["Clippers starters for Saturday: Wagler", null]]) assert.equal(v(t), r, t);
});
test("💰 caja: suma igual lo de las dos apps", async () => {
  await import("../docs/caja.js"); const C = globalThis.CAJA, pn = (...r) => r.map(res => ({ n: "A", pk: "pts", l: 9.5, ...(res === "x" ? { anul: 1 } : res ? { res } : {}) }));
  assert.deepEqual(C.deNba({ fecha: "2026-12-26", monto: 1000, cuota: 3, patas: pn("g", "g") }), { f: "2026-12-26", ap: 1000, co: 3000 }); assert.equal(C.deNba({ fecha: "2026-12-26", monto: 1000, cuota: 3, patas: pn("g", "p") }).co, 0); assert.equal(C.deNba({ fecha: "2026-12-26", monto: 1000, cuota: 3, cash: 1500, patas: pn("", "") }).co, 1500);
  assert.deepEqual(C.deNba({ fecha: "2026-12-27", monto: 1000, cuota: 3, patas: pn("g", "") }), { ej: 1000, pot: 3000 }); assert.equal(C.deNba({ aj: 1, monto: 5, patas: [] }), null); assert.deepEqual(C.deNba({ fecha: "2026-12-26", monto: 1000, cuota: 3, bono: 1, patas: pn("g") }), { f: "2026-12-26", ap: 0, co: 2000 });
  const h = "2026-12-27T18:00:00Z"; { const b = { stake: 10000, cuota: 108, bono: 1, patas: [{ hora: h }] }, f = "2026-12-27"; /* fútbol con bono: no es plata tuya y paga solo la ganancia, como dice bet365 */ assert.deepEqual(C.deFut({ ...b, estado: "pendiente" }), { ej: 0, pot: 1070000 }); assert.deepEqual(C.deFut({ ...b, estado: "ganada" }), { f, ap: 0, co: 1070000 }); assert.deepEqual(C.deFut({ ...b, estado: "perdida" }), { f, ap: 0, co: 0 }); assert.deepEqual(C.deFut({ ...b, estado: "anulada" }), { f, ap: 0, co: 0 }); assert.equal(C.deFut({ ...b, estado: "cashout", cobro: 8000 }).co, 8000); }
  assert.deepEqual(C.deFut({ estado: "ganada", stake: 500, cuota: 4, patas: [{ hora: h }] }), { f: "2026-12-27", ap: 500, co: 2000 }); assert.equal(C.deFut({ estado: "cashout", stake: 500, cuota: 4, cobro: "1.250,50", patas: [{ hora: h }] }).co, 1250.5); assert.equal(C.deFut({ estado: "anulada", stake: 500, patas: [{ hora: h }] }).co, 500); assert.equal(C.deFut({ estado: "perdida", stake: 500, aseg: 1, patas: [{ hora: h }] }).co, 0); assert.equal(C.deFut({ estado: "perdida", stake: 500, aseg: 1, dev: "500", patas: [{ hora: h }] }).co, 500); assert.deepEqual(C.deFut({ estado: "pendiente", stake: 500, cuota: 4, patas: [] }), { ej: 500, pot: 2000 });
  const S = C.resumir([{ f: "2026-12-27", ap: 100, co: 0 }, { f: "2026-12-22", ap: 100, co: 500 }, { f: "2026-12-20", ap: 100, co: 900 }, { f: "2026-11-30", ap: 10, co: 0 }, { ej: 50, pot: 90 }, null]); assert.deepEqual(["hoy", "7", "mes", "todo"].map(p => C.cuenta(S, p, "2026-12-27").res), [-100, 300, 1100, 1090]); assert.equal(S.ej, 50);
});
test("📣 las noticias cambian los datos: afuera, en duda, banco y vuelta", () => {
  const L = globalThis.LP, f = (n, x) => ({ n, eq: "MIA", pk: "pts", l: 9.5, cb: 1.8, mn: "30 min, titular probable", les: "", ...x }), D = { r: [f("A Uno"), f("B Dos"), f("C Tres"), f("D Cuatro", { les: "en duda" }), f("E Cinco", { les: "Tobillo: afuera" })], arm: [{ n: "A Uno" }, { n: "B Dos" }], q1: [{ n: "A Uno" }], dif: [["A Uno", "pts"], ["C Tres", "pts"]] };
  const c = L.aplicaNov(D, { "A Uno": { k: "out" }, "B Dos": { k: "duda", g: 1 }, "C Tres": { k: "juega", b: 1 }, "D Cuatro": { k: "juega" }, "E Cinco": { k: "juega" } });
  assert.deepEqual(c.sort(), ["A Uno", "B Dos", "C Tres", "D Cuatro"]); assert.deepEqual(D.r.map(p => p.les), ["hoy no juega", "muy en duda", "", "", "Tobillo: afuera"]); assert.match(D.r[2].mn, /suplente hoy/); assert.equal(D.arm.length, 1); assert.equal(D.q1.length, 0); assert.equal(D.dif.length, 1);
  assert.equal(L.aplicaNov(D, { "A Uno": { k: "out" } }).length, 0, "aplicar dos veces no cambia nada"); L.aplicaNov(D, { "A Uno": { k: "juega" } }); assert.equal(D.r[0].les, "", "si al final juega, vuelve");
});
test("bet365 al momento: entra por equipo y jugador, y no toca lo de Betano", () => {
  const R = [P("James Harden", "1q_pts", 4.5, { eq: "CLE", rv: "CHA" })], d = L.con365(R, [["James Harden", "1q_pts", 4.5, 0, 1.8, 0, 0]], [["CLE Cavaliers", "James Harden", "1q_pts", 4.5, 2], ["CLE Cavaliers", "James Harden", "1q_pts", 2.5, 1.3], ["CHA Hornets", "James Harden", "1q_pts", 2.5, 9], ["POR Trail Blazers", "X", "pts", 1, 2]]);
  assert.deepEqual(d, [["James Harden", "1q_pts", 4.5, 0, 1.8, 2, 0], ["James Harden", "1q_pts", 2.5, 0, 0, 1.3, 0]]); assert.equal(L.conDif(R, d)[0].c3, 2); assert.equal(L.conDif(R, d)[0].cb, 1.8); for (const t of ["POR Trail Blazers", "LA Lakers", "LA Clippers", "GS Warriors", "NY Knicks", "NO Pelicans", "SA Spurs", "PHI 76ers", "OKC Thunder", "MIN Timberwolves"]) assert.ok(L.triDe(t), t);
});
test("1º cuarto en bet365: dos jugadores distintos por partido, entre 1,70 y 2,20", () => {
  const v = Array(20).fill(5), q = (n, x) => P(n, "1q_pts", 4.5, { v, mn: "titular", eq: "CLE", rv: "CHA", ...x }), D = L.q1Dobles([q("A"), q("B"), q("C", { mn: "suplente" }), q("E", { eq: "BOS", rv: "POR" })], [["A", "1q_pts", 4.5, 0, 0, 1.4, 0], ["A", "1q_pts", 2.5, 0, 0, 1.3, 0], ["B", "1q_pts", 4.5, 0, 0, 1.35, 0], ["C", "1q_pts", 4.5, 0, 0, 1.5, 0], ["E", "1q_pts", 4.5, 0, 0, 1.5, 0]]);
  assert.equal(D.length, 1); assert.deepEqual(D[0].P.map(x => x.n + x.l), ["A4.5", "B4.5"]);
});
