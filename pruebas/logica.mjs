// Pruebas rápidas (sin internet ni navegador): reglas del registro, cifrado y que ningún archivo tenga errores de escritura
import "../docs/comun.js";
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { execFileSync } from "node:child_process";
import "../docs/futbol/logic.js"; import "../docs/futbol/registro.js"; globalThis.window = globalThis; await import("../docs/futbol/vivo.js");
const { FBR, VIVO } = globalThis, hoy = Date.now(), dia = new Date(hoy + 2 * 864e5).toISOString().slice(0, 10), h = dia + "T18:00:00Z";
const CAL = { p: [{ id: "1", s: "eng.1", l: "PL", h, e: [["a", "Fulham", "Fulham"], ["b", "Brighton & Hove Albion", "Brighton"]] }, { id: "2", s: "eng.1", l: "PL", h, e: [["c", "Tottenham Hotspur", "Spurs"], ["d", "AFC Bournemouth", "Bournemouth"]] }], r: {} };
const pata = (jug, eq, x = {}) => ({ jug, eq, fj: dia, s: "remates", L: 1.5, ...x }), tk = (tipo, patas, x = {}) => ({ id: "t", tipo, estado: "pendiente", stake: 100, cuota: 10, ts: hoy, mod: 1, patas, ...x });
test("todos los robots y la app se pueden leer", () => { for (const d of ["robot", "docs/futbol", "cloudflare"]) for (const f of fs.readdirSync(d)) if (/\.m?js$/.test(f) && f !== "logic-antes.js" && !(d === "cloudflare")) execFileSync("node", ["--check", `${d}/${f}`]);
  for (const f of ["app.js", "inicio.js", "vivo.js", "registro.js", "efectos.js"]) execFileSync("node", ["--check", "docs/futbol/" + f]); });
test("la versión se pone sola al publicar, en todos lados, y le gana a la anterior", async () => { const { nueva, sellar } = await import("../robot/version.mjs"), d = fs.mkdtempSync("/tmp/ver-"); fs.cpSync("docs", d, { recursive: true }); const v = nueva(Date.parse("2026-12-31T08:12:00Z")); assert.equal(v, "20261231z0512"); sellar(d, v);
  const lee = f => fs.readFileSync(d + "/" + f, "utf8"); for (const f of ["index.html", "abrir.html", "futbol/index.html", "lg.css", "futbol/vidrio.css"]) for (const m of lee(f).matchAll(/\?v=(\w+)/g)) assert.equal(m[1], v, f); assert.equal(lee("futbol/app.js").match(/const VER = "(\w+)"/)[1], v); assert.equal(JSON.parse(lee("futbol/version.json")).v, v); assert.ok(lee("index.html").match(/app\.js\?v=(\w+)/)[1] === v);
  assert.ok(v > "20261231d" && nueva(Date.parse("2026-12-31T08:13:00Z")) > v && nueva(Date.parse("2027-01-01T05:00:00Z")) > v); fs.rmSync(d, { recursive: true }); // en el repo queda en 0: nadie lo toca a mano
  for (const f of ["docs/index.html", "docs/futbol/index.html"]) for (const m of fs.readFileSync(f, "utf8").matchAll(/\?v=(\w+)/g)) assert.equal(m[1], "0", "La versión se pone sola: dejala en 0 (" + f + ")"); });
test("fútbol: la app cierra y el robot avisa con la misma regla", () => { const x = { e: "terminado", j: { 1: { t: 1, s: { remates: [3, 1] } }, 2: { t: 0, s: { remates: [4, 4] } } } }, r = (p, y = x) => { const o = FBR.resultado({ s: "remates", L: 1.5, ...p }, y); return o.nulo ? "n" : o.res; };
  assert.deepEqual([r({ pid: 1 }), r({ pid: 1, ss: 1 }), r({ pid: 1, L: 3.5 }), r({ pid: 2 }), r({ pid: 9 }), r({ pid: 1 }, { e: "cancelado" })], [1, 0, 0, "n", "n", "n"]); assert.match(fs.readFileSync("robot/futbol-avisos.mjs", "utf8"), /FBR\.resultado\(pt, x\)/); });
test("cada workflow llama a un robot que existe", () => { for (const f of fs.readdirSync(".github/workflows")) for (const m of fs.readFileSync(".github/workflows/" + f, "utf8").matchAll(/node (?:repo\/)?(robot\/[\w-]+\.mjs)/g)) assert.ok(fs.existsSync(m[1]), `${f} → ${m[1]}`); });
test("Crear Apuesta: todas las patas al mismo partido", () => { const r = tk("Crear Apuesta", [pata("Aa Bbbb", "Fulham"), pata("Cc Dddd", "Brighton")]); FBR.enlazarCal(CAL, [r]); assert.deepEqual(r.patas.map(p => p.cal), ["1", "1"]); assert.equal(r.tipo, "Crear Apuesta"); });
test("Crear Apuesta mal leído con partidos distintos: pasa a Combinada", () => { const r = tk("Crear Apuesta", [pata("Aa Bbbb", "Brighton"), pata("Cc Dddd", "Bournemouth")]); FBR.enlazarCal(CAL, [r]); assert.deepEqual(r.patas.map(p => p.cal), ["1", "2"]); assert.equal(r.tipo, "Combinada"); });
test("patas de equipo (goles, córners): no se atan a ningún partido", () => { const r = tk("Combinada", [pata("Aa Bbbb", "Fulham", { s: "otro" })]); FBR.enlazarCal(CAL, [r]); assert.equal(r.patas[0].cal, undefined) });
test("nunca ata a un partido de otro día", () => { const r = tk("Combinada", [pata("Aa Bbbb", "Fulham", { fj: "2099-01-01" })]); FBR.enlazarCal(CAL, [r]); assert.equal(r.patas[0].cal, undefined); });
const RES = { m: { e: "terminado", j: Object.fromEntries([...Array(14)].map((_, i) => [i, { t: 1, s: { remates: [3, 1] } }])) } }; RES.m.j[13] = { t: 0, s: { remates: [5, 5] } };
const liq = ps => { const r = tk("Combinada", ps.map(p => pata("x", "y", { mid: "m", ...p }))); FBR.liquidar([r], RES, () => null, VIVO); return r };
test("cierre: ganada, perdida y Suplente+", () => { assert.equal(liq([{ pid: 1 }]).estado, "ganada"); assert.equal(liq([{ pid: 1, L: 3.5 }]).estado, "perdida"); assert.equal(liq([{ pid: 1, ss: 1 }]).estado, "perdida"); });
test("cierre: el que no fue titular se anula aunque entre", () => { assert.equal(liq([{ pid: 13 }]).estado, "anulada"); assert.equal(liq([{ pid: 13 }, { pid: 1 }]).estado, "ganada"); assert.equal(liq([{ pid: 13, ss: 1 }, { pid: 1 }]).patas[0].nulo, 1); });
test("cierre: no toca lo marcado a mano", () => { const r = liq([{ pid: 1, res: 0, auto: 0 }]); assert.equal(r.patas[0].res, 0); });
test("al mezclar dos copias nunca se pierde un resultado", () => { const v = tk("Combinada", [pata("x", "y")], { mod: 9 }), c = tk("Combinada", [pata("x", "y", { res: 1, val: 3 })], { mod: 2, estado: "ganada" }), u = FBR.unirTicket(v, c); assert.equal(u.estado, "ganada"); assert.equal(u.patas[0].res, 1); });
test("cifrado: solo lo abre quien tiene la clave", async () => { const a = await FBR.par(), b = await FBR.par(), m = await FBR.cifrarPara(a.pub, { x: "ñ" }); assert.deepEqual(await FBR.abrirMio(a.jwk, m), { x: "ñ" }); await assert.rejects(FBR.abrirMio(b.jwk, m)); });
const { FB } = globalThis;
test("el Techo no usa al arco y los formatos no prometen de más", () => { const D = JSON.parse(fs.readFileSync("pruebas/futbol.json", "utf8")), A = FB.analizar(D, {}, {}); assert.ok(!A.techo.some(t => t.patas.some(e => e.s === "al_arco"))); assert.ok(A.formatos.length > 0); for (const f of A.formatos) { assert.ok(f.prob > 0 && f.prob < 0.2); assert.equal(new Set(f.patas.map(e => e.j.id)).size, f.patas.length); } });
test("cash out: rematar 2 veces al 35' vale más que al 70'", () => { const a = FB.chanceVivo("remates", 2, 2, 2, 35), b = FB.chanceVivo("remates", 2, 2, 2, 70); assert.ok(a > b * 2); assert.equal(FB.chanceVivo("remates", 2, 4, 0, 50), 1); });
test("arqueros: a más atajadas esperadas, más chance", () => { assert.ok(FB.probAtaj(4.1, 5) > FB.probAtaj(3.6, 5) && FB.probAtaj(3.6, 5) > FB.probAtaj(3.6, 6)); });

test("para cobrar: dobles de partidos distintos, a la misma hora y con valor", () => {
  const D = JSON.parse(fs.readFileSync(new URL("./futbol.json", import.meta.url), "utf8")), X = FB.analizar(D, {}, {}).cobrar;
  assert.ok(X.sueltas.length); for (const t of X.dobles) { assert.equal(t.patas.length, 2); assert.notEqual(t.patas[0].p.id, t.patas[1].p.id); assert.ok(Math.abs(Date.parse(t.patas[0].p.hora) - Date.parse(t.patas[1].p.hora)) <= 20 * 60000); t.pr.forEach((p, i) => assert.ok(p * t.cs[i] >= 1)); }
});
test("cash out: reproduce ofertas reales y la casa paga de más cuando faltan patas", () => {
  const V = FB.valorVivo([{ s: "al_arco", c: 0.23, mid: 1 }, { s: "al_arco", c: 0.39, mid: 1 }]); assert.ok(Math.abs(V.casa - 1 / 7) < 0.02); assert.ok(V.casa > V.p);
  assert.equal(FB.valorVivo([{ s: "remates", c: 1, mid: 1 }]).p, 1); assert.equal(FB.valorVivo([{ s: "remates", c: 0, mid: 1 }, { s: "remates", c: 1, mid: 1 }]).p, 0);
});
test("ofertas de cash out: se anotan con su chance, no se repiten y una captura vieja no lleva chance", async () => {
  const C = globalThis.COMUN, t0 = 1e12, L = C.sumaOf([], { t: t0, v: 300, p: 3000, ch: .12, g: 2, pj: [20] }); assert.equal(L.length, 1); assert.equal(C.sumaOf(L, { t: t0 + 6e4, v: 300, p: 3000 }), null);
  assert.equal(C.sumaOf(L, { t: t0 + 6e5, v: 4000, p: 3000 }), null, "más que el premio es un error de lectura"); assert.ok(!("ch" in C.sumaOf([], { t: t0, v: 5, p: 50, ch: NaN })[0]), "sin chance no se inventa");
  assert.ok(Math.abs(C.minCaptura("Q3 04:19", 1) - 31.68) < .05); assert.ok(Math.abs(C.minCaptura("3C 4:19", 1) - 31.68) < .05); assert.equal(C.minCaptura("Descanso", 1), 24); assert.equal(C.minCaptura("45+2"), 47); assert.equal(C.minCaptura("38'"), 38); assert.equal(C.minCaptura(null), null);
  assert.ok(C.esDeAhora(31.7, [0, 33])); assert.ok(!C.esDeAhora(12, [33])); assert.ok(C.esDeAhora(null, [0])); assert.ok(!C.esDeAhora(null, [20]));
  const B = C.balanceOf([{ of: [{ t: 1, v: 100, p: 1000, ch: .2 }, { t: 2, v: 400, p: 1000, ch: .3 }], cash: 400, sal: 0, pr: 1000 }, { of: [{ t: 1, of: 300, p: 900, ch: .5 }], cash: null, sal: 1, pr: 900 }, { of: [{ t: 1, v: 9, p: 90 }], cash: null, sal: null, pr: 90 }, { cash: 5, sal: 0 }]);
  assert.deepEqual([B.n, B.tk, B.ac.co, B.ac.si, B.re.mej, B.re.co, B.cal.n, B.cal.sal], [4, 3, 400, 0, 300, 900, 2, 1]); assert.match(C.balanceTxt(B), /Cerraste 1[\s\S]*No cerraste 1/);
  if (!globalThis.LP) await import("../docs/logic.js"); const x = { id: "a", fecha: "2026-12-31", mod: 2, patas: [], of: [{ t: 1, v: 5 }] }, y = { ...x, mod: 1, of: [{ t: 2, v: 6 }] }; assert.equal(globalThis.LP.unirTk(x, y).of.length, 2);
});
test("registro: las ofertas de dos dispositivos se juntan", () => {
  const a = { id: "x", mod: 2, estado: "pendiente", patas: [], oL: [{ t: 1, of: 5, j: 4 }] }, b = { ...a, mod: 1, oL: [{ t: 2, of: 6, j: 4 }] }; assert.equal(FBR.unirTicket(a, b).oL.length, 2);
});
test("Suplente+: separa lo que hizo el titular de lo que suma el que entró", () => {
  const J = (id, n, v, x = {}) => ({ id, n, t: n.toLowerCase().split(" "), tit: 1, v, ...x }), x = { est: "in", jug: [J("1", "Davide Frattesi", { shotsOnTarget: 1 }, { sale: 1 }), J("2", "Nicolo Rovella", { shotsOnTarget: 1 }, { tit: 0 })], cambios: [{ sale: "1", entra: "2" }] };
  const v = VIVO.pata(x, { jug: "Davide Frattesi", s: "al_arco", L: 1.5 }); assert.equal(v.propio, 1); assert.equal(v.val, 2); assert.equal(v.rep, "Nicolo Rovella"); assert.ok(v.ok);
});

test("simples: solo remates que valen su cuota, una por jugador y ordenadas por valor", () => {
  const D = JSON.parse(fs.readFileSync(new URL("./futbol.json", import.meta.url), "utf8")), A = FB.analizar(D, {}, {}), P = A.picks;
  assert.ok(P.length); assert.equal(new Set(P.map(e => e.p.id + "|" + e.j.id)).size, P.length); assert.ok(Array.isArray(A.picksV));
  P.forEach((e, i) => { assert.equal(e.s, "remates"); assert.ok(e.vale.v >= 1 && e.b365 >= 1.3 && e.b365 <= 5 && e.j.tit); if (i) assert.ok(P[i - 1].vale.v >= e.vale.v); });
});

const { cobroDe, minutoA } = await import("../robot/cobro.mjs");
test("cuánto daba cerrar: cumplido vale más que faltando, y cero si el jugador ya salió", () => {
  const h = "2026-12-26T15:00:00Z", x = (id, ev, k = {}) => ({ e: { s: "remates", L: 2.5, p: { id, hora: h } }, c: 4, m: 2, ev, sale: null, res: false, ...k });
  const bien = cobroDe([x(1, [5, 20, 40], { res: true }), x(2, [10, 50])], 16), mal = cobroDe([x(1, []), x(2, [10])], 16), salio = cobroDe([x(1, [5, 20, 40], { res: true }), x(2, [10, 50], { sale: 55 })], 16);
  assert.ok(bien.v > 1 && bien.v < 16 && mal.v < bien.v && bien.tope >= bien.v); assert.equal(salio.v, 0); assert.equal(minutoA(78), 60);
});
test("soñadoras: tres a 4+ del mismo partido, los dos partidos más abiertos y con suplente", () => {
  const e = (l, r) => ({ id: l + 1, n: "E" + l, local: l, pj: 10, loc: "1".repeat(12), res: { remates: [r, r] }, sede: {} });
  const par = (id, r, ligaId = 47, tit = 1) => { const j = ["4252413524", "3425142534", "5134241352", "0100101000"].map((x, i) => ({ id: id * 10 + i, n: "J" + id + i, pos: "DEL", eq: i % 2, tit, min: "", ti: "1".repeat(10), s: { remates: x }, v: {} })), q = c => Object.fromEntries(j.map(x => [x.id, [c, c]])); return { id, ligaId, liga: "X", hora: "2026-12-30T20:00:00Z", xi: "predicted", eq: [e(1, r), e(0, r)], j, q: { "remates|2.5": q(2), "remates|3.5": q(3.4) } } };
  const arma = ps => FB.analizar({ v: 2, ts: 1, partidos: ps }, {}, {}).armados.filter(t => t.k === "sonadora"), T = arma([par(5, 9), par(6, 16), par(7, 13)]);
  assert.deepEqual(T.map(t => t.ps[0].id), [6, 7]); for (const t of T) { assert.equal(t.patas.length, 3); assert.ok(t.patas.every(x => x.L === 3.5 && x.p.id === t.ps[0].id && x.j.id % 10 !== 3)); assert.ok(Math.abs(t.cuota - 3.4 ** 3 * 0.88) < 1e-6); }
  assert.equal(arma([par(5, 9, 71)]).length, 0); assert.equal(arma([par(5, 9, 47, 0)]).length, 0);
  const p = (mid, L = 3.5) => ({ s: "remates", L, mid }); assert.ok(FB.esSonadora([p(1), p(1), p(1)])); assert.ok(!FB.esSonadora([p(1), p(1), p(2)])); assert.ok(!FB.esSonadora([p(1), p(1), p(1, 2.5)]));
});
test("dos y dos: dos a 2+ al arco en cada uno de dos partidos del mismo horario", () => {
  const e = l => ({ id: l + 1, n: "E" + l, local: l, pj: 10, loc: "1".repeat(12), res: { al_arco: [5, 5] }, sede: {} });
  const par = (id, h, ligaId = 47) => { const j = ["2202022022", "2130212021", "0100101000"].map((x, i) => ({ id: id * 10 + i, n: "J" + id + i, pos: "DEL", eq: i % 2, tit: 1, min: "", ti: "1".repeat(10), s: { al_arco: x }, v: {} })); return { id, ligaId, liga: "X", hora: `2026-12-30T${h}:00Z`, xi: "predicted", eq: [e(1), e(0)], j, q: { "al_arco|1.5": Object.fromEntries(j.map(x => [x.id, [3.5, 3.5]])) } } };
  const arma = ps => FB.analizar({ v: 2, ts: 1, partidos: ps }, {}, {}).armados.filter(t => t.k === "dosydos"), T = arma([par(5, "20:00"), par(6, "20:15"), par(7, "17:00")]);
  assert.equal(T.length, 1); assert.deepEqual([...new Set(T[0].ps.map(p => p.id))].sort(), [5, 6]); assert.equal(new Set(T[0].patas.map(x => x.j.id)).size, 4); assert.ok(!T[0].patas.some(x => x.j.id % 10 === 2)); assert.ok(Math.abs(T[0].cuota - 3.5 ** 4 * .92 ** 2) < 1e-6);
  assert.equal(arma([par(5, "20:00"), par(6, "20:15", 71)]).length, 0);
});
test("lectura: de noche el robot duerme y no es que LudoProps no responda", () => {
  const u = t => Date.parse(t), n = u("2026-12-31T07:46:00Z"), leyo = u("2026-12-31T01:16:00Z");
  assert.deepEqual(FB.atraso(leyo, n), { atrasada: false, prox: "8:40" }); // 04:46 con datos de las 22:16
  assert.equal(FB.atraso(leyo, u("2026-12-31T12:30:00Z")).atrasada, false); // 9:30: la de las 8:40 todavía puede venir tarde
  assert.equal(FB.atraso(leyo, u("2026-12-31T13:45:00Z")).atrasada, true); // 10:45 y sigue lo de anoche
  assert.equal(FB.atraso(u("2026-12-30T18:40:00Z"), n).atrasada, true); // se perdió la de las 20:40
  assert.equal(FB.atraso(u("2026-12-31T16:41:00Z"), u("2026-12-31T17:00:00Z")).prox, "15:40");
});
test("soñadoras: la cuenta cierra al triplicar o al 60'", () => {
  const h = "2026-12-26T15:00:00Z", x = ev => ({ e: { s: "remates", L: 3.5, p: { id: 1, hora: h } }, c: 4, m: 2.4, ev, sale: null, res: false });
  const bien = cobroDe([x([3, 9, 14]), x([5, 12, 20]), x([8, 16, 21])], 60), mal = cobroDe([x([]), x([]), x([])], 60); assert.ok(bien.x3 >= 3); assert.ok(mal.x3 < 1 && mal.x3 === mal.v);
});
// Arqueros de Armados (26/12): favorito, visitante y líneas alcanzables
const pArq = (ml, local, liga = "Premier League") => { const eq = l => ({ n: "x", local: l, pj: 10, nSede: 8, res: { al_arco: [5, 5], goles: [1.5, 1.5] }, sede: { al_arco: [5, 5] } }); return { id: 1, liga, hora: "2026-12-30T20:00:00Z", ml, eq: [eq(1), eq(0)], _l: local } };
const jArq = eq => ({ id: 9, n: "Arq", pos: "POR", eq, tit: 1, _s: { atajadas: [3, 4, 3, 4, 3, 4, 3, 4] } });
test("arqueros: visitante contra un favorito ataja más que local contra uno inferior", () => { const a = FB.arqEspera(pArq([1.3, 5.5, 9]), jArq(1)), b = FB.arqEspera(pArq([1.3, 5.5, 9]), jArq(0)); assert.ok(a > b * 1.3, a + " " + b); });
test("arqueros: en copa europea sin 1X2 no arriesga", () => { assert.equal(FB.arqEspera(pArq(null, 0, "Champions League"), jArq(1)), null); assert.ok(FB.arqEspera(pArq(null), jArq(1)) > 0); });
test("arqueros: Armados los junta en las demás ligas, pero nunca los del Championship", () => {
  const e = l => ({ id: l + 1, n: "E" + l, local: l, pj: 10, loc: "1".repeat(12), res: { al_arco: [6, 6], goles: [1.5, 1.5] }, sede: { al_arco: [6, 6] }, nSede: 8 }), j = { id: 9, n: "Arq", pos: "POR", eq: 1, tit: 1, min: "", ti: "1".repeat(10), s: { atajadas: "4343534344" }, v: {} };
  const par = (id, ligaId) => ({ id, ligaId, liga: "X", hora: "2026-12-30T20:00:00Z", xi: "predicted", ml: [1.4, 5, 8], eq: [e(1), e(0)], j: [{ ...j, id: id * 10 }], q: { "atajadas|3.5": { [id * 10]: [3, null] } } }), arma = l => FB.analizar({ v: 2, ts: 1, partidos: [par(1, l), par(2, l), par(3, l)] }, {}, {}).armados.filter(t => t.k === "atajadas");
  assert.ok(arma(47).length >= 1); assert.equal(arma(48).length, 0); });
test("arqueros: la chance baja con la línea y sube con la espera", () => { assert.ok(FB.arqProb(4, 4, 2) > FB.arqProb(4, 5, 3) && FB.arqProb(5, 5, 3) > FB.arqProb(3, 5, 3)); });
test("sin XI probable: toma a los habituales y se corrige cuando sale la formación", () => { const j = (id, ti) => ({ id, n: "J" + id, pos: "DEL", eq: 0, tit: 0, min: "", ti, s: {}, v: {} }), e = l => ({ n: "E" + l, local: l, pj: 10, res: {}, sede: {} });
  const D = { v: 2, ts: 1, partidos: [{ id: 5, liga: "X", hora: "2026-12-30T20:00:00Z", xi: null, eq: [e(1), e(0)], j: [j(1, "1111111111"), j(2, "0100010000"), j(3, "1101111111")], q: {} }] }; FB.analizar(D, {}, {}); const p = D.partidos[0];
  assert.deepEqual(p.j.map(x => x.tit), [1, 0, 1]); assert.equal(FB.xiEstado(p, p.j[0]).k, "ded"); FB.aplicarXI(D, { 5: { xi: "confirmed", ts: 9, tit: [2, 3] } }); FB.analizar(D, {}, {}); assert.deepEqual(p.j.map(x => x.tit), [0, 1, 1]); assert.equal(FB.xiEstado(p, p.j[1]).k, "entra"); });

// Formaciones leídas de la foto oficial del club (27/12)
import { validarXI } from "../robot/formaciones-xi.mjs";
test("foto del club: con un lado confirma solo ese equipo; con los dos, el partido", () => { const j = (id, eq, tit) => ({ id, n: "J" + id, pos: "DEL", eq, tit, min: "", ti: "", s: {}, v: {} });
  const D = { v: 2, ts: 5, partidos: [{ id: 7, liga: "X", hora: "2026-12-30T20:00:00Z", xi: "predicted", eq: [{ n: "A" }, { n: "B" }], j: [j(1, 0, 1), j(2, 0, 0), j(3, 1, 1), j(4, 1, 0)], q: {} }] }, p = D.partidos[0], l0 = { ts: 9, tit: [2] }, l1 = { ts: 10, tit: [4] };
  FB.aplicarXI(D, FB.unirXI({}, { 7: { l: { 0: l0 } } })); assert.deepEqual(p.j.map(x => x.tit), [0, 1, 1, 0]); assert.equal(FB.xiEstado(p, p.j[0]).k, "banco"); assert.equal(FB.xiEstado(p, p.j[1]).k, "entra"); assert.equal(FB.xiEstado(p, p.j[2]).k, "prob"); assert.equal(p.xi, "predicted");
  FB.aplicarXI(D, FB.unirXI({}, { 7: { l: { 0: l0, 1: l1 } } })); assert.equal(p.xi, "confirmed"); assert.equal(p.xiSrc, "club"); assert.deepEqual(p.j.map(x => x.tit), [0, 1, 0, 1]);
  const of = { 7: { xi: "confirmed", ts: 11, tit: [1, 3] } }; FB.aplicarXI(D, FB.unirXI(of, { 7: { l: { 0: l0, 1: l1 } } })); assert.deepEqual(p.j.map(x => x.tit), [1, 0, 1, 0]); FB.aplicarXI(D, {}); assert.equal(p.xiL, null); assert.deepEqual(p.j.map(x => x.tit), [1, 0, 1, 0]); });
test("foto del club: ante cualquier duda no se usa", () => { const N = ["Emiliano Martínez", "Reece James", "Levi Colwill", "Wesley Fofana", "Marc Cucurella", "Moisés Caicedo", "Enzo Fernández", "Cole Palmer", "Estêvão", "Pedro Neto", "João Pedro", "Pedro Pérez"], pl = N.map((n, i) => ({ id: i + 1, n, pos: i ? "MED" : "POR" })), ok = N.slice(0, 11).map((n, i) => ({ leido: n.split(" ").slice(-1)[0].toUpperCase(), id: i + 1 }));
  assert.equal(validarXI({ xi: ok }, pl).tit.length, 11); const c = (k, x) => validarXI({ xi: ok.map((o, i) => i === k ? x : o) }, pl);
  assert.ok(c(9, { leido: "PEDRO", id: null }).mal); assert.ok(c(3, { leido: "PALMER", id: 8 }).mal); assert.equal(c(4, { leido: "CUCURELA", id: 5 }).tit.length, 11); assert.ok(c(4, { leido: "CUCURELA", id: null }).mal); assert.ok(c(3, { leido: "KANE", id: 4 }).mal); assert.ok(c(3, { leido: "FOFANA", id: 99 }).mal); assert.deepEqual(c(3, { leido: "KANE", id: null }).fuera, ["KANE"]); assert.ok(validarXI({ xi: ok.slice(1) }, pl).mal); assert.ok(validarXI(null, pl).mal);
  const g = [...pl.slice(0, 10), { id: 50, n: "Pascal Groß", pos: "MED" }]; assert.equal(validarXI({ xi: [...ok.slice(0, 10), { leido: "13. Gross (C)", id: 50 }] }, g).tit.length, 11); });
test("mixtos: uno a 2+ y tres a 1+ al arco, un partido, los dos equipos y con suplente", () => {
  const e = l => ({ id: l + 1, n: "E" + l, local: l, pj: 10, loc: "1".repeat(12), res: { al_arco: [5, 5] }, sede: {} }), s = ["2202022022", "1101111011", "1110111101", "1011101110", "1111011110", "0000000000"], j = s.map((x, i) => ({ id: i + 1, n: "J" + i, pos: "DEL", eq: i % 2, tit: 1, min: "", ti: "1".repeat(10), s: { al_arco: x }, v: {} }));
  const q = c => Object.fromEntries(j.map(x => [x.id, [c, c]])), arma = (ligaId, js = j, tit = 1) => FB.analizar({ v: 2, ts: 1, partidos: [{ id: 5, ligaId, liga: "X", hora: "2026-12-30T20:00:00Z", xi: "predicted", eq: [e(1), e(0)], j: js.map(x => ({ ...x, tit })), q: { "al_arco|0.5": q(1.7), "al_arco|1.5": q(3.2) } }] }, {}, {}).armados.filter(t => t.k === "mixto");
  const [t, ...mas] = arma(47); assert.equal(mas.length, 0); assert.deepEqual(t.patas.map(x => x.L), [1.5, 0.5, 0.5, 0.5]); assert.equal(new Set(t.patas.map(x => x.j.id)).size, 4); assert.equal(new Set(t.patas.map(x => x.j.eq)).size, 2); assert.ok(t.abre && !t.patas.some(x => x.j.id === 6)); assert.ok(Math.abs(t.cuota - 3.2 * 1.7 ** 3 * 0.93) < 1e-6);
  assert.equal(arma(71).length, 0); assert.equal(arma(47, j.filter(x => x.eq === 0)).length, 0); });
