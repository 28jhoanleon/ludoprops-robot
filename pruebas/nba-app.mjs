// Prueba de la app de NBA en un navegador, con datos inventados: tarjetas, Registro, tickets cifrados entre dos dispositivos y lectura con Claude
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict"; import { chromium } from "playwright";
import "../docs/futbol/registro.js"; new Function(fs.readFileSync("docs/logic.js", "utf8"))(); const FBR = globalThis.FBR, L = globalThis.LP;
const robot = await FBR.par(), LLAVE = globalThis.crypto.getRandomValues(new Uint8Array(32)), hoy = L.artParts().fecha;
const fila = (n, eq, rv, pk, l, x) => ({ n, eq, pos: "G", rv, id: n, pk, m: "", l, cb: 1.7, c3: 0, mod: 0, u: 85, t: 82, tn: 26, h2: 0, h2n: 0, dvp: 12, cr: "B", ven: 1, b3: 3, b2b: 0, rot: 0, v: Array.from({ length: 20 }, (_, i) => l + (i % 6 ? 1.5 : -.5)), al: 0, au: 0, amod: 0, a3: 0, les: "", lt: "", dt: "", mn: "33 min, titular probable", ...x });
const data = { v: 2, titulo: "Prueba", un: 20, fecha: hoy, ts: Date.now(), mx: {}, sx: {}, f: {}, g: [["LAL", "DEN", "23:59", "1"], ["GSW", "TOR", "23:58", "2"]], r: [
  fila("Austin Reaves", "LAL", "1610612743", "ast", 4.5), fila("Luka Doncic", "LAL", "1610612743", "1q_pts", 6.5), fila("Jamal Murray", "DEN", "1610612747", "fga", 14.5, { u: 95, t: 95 }), fila("Nikola Jokic", "DEN", "1610612747", "reb", 10.5, { mod: 80 }), fila("Stephen Curry", "GSW", "1610612761", "fg3m", 3.5, { u: 60, t: 58 })] };
const g = (n, h) => ({ n, g: h, sp: n * .8, sc: n * .75, nq: n, sn: n * .65, u: 1.2 });
const audit = { ts: Date.now(), ok: Date.now(), err: { "2026-12-20": "x" }, sin: {}, cal: { ast: .95 }, dias: { "2026-12-21": { G: { n75: g(12, 9), n75c: g(8, 6), n75q: g(4, 3), ok: g(5, 3) }, M: { ast: g(20, 12) }, L: [{ n: "Austin Reaves", eq: "LAL", pk: "ast", l: 4.5, v: 6, hit: 1, q: 1.7, pr: .8, k: "n75" }], cmb: [], nl: 900, ts: 1 } } };
let NUBE = { t: { viejo: { id: "viejo", mod: 5, fecha: hoy, casa: "Stake", cuota: 3, monto: 1000, patas: [{ n: "Nikola Jokic", pk: "reb", l: 9.5 }, { n: "Golden State Warriors", pk: "eq_fg3m", l: 13.5 }, { n: "Lakers", pk: "otro", l: .5, txt: "Ganan el 1º cuarto" }] } }, del: {} }, llaves = {}, lecturas = {}, claro = [];
const abre = x => FBR.abrirMio(FBR.jwkDe(robot.pub, robot.jwk.d), x);
const web = http.createServer((q, r) => { const f = path.join("docs", decodeURI(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (f.endsWith("config.js")) { r.setHeader("content-type", "text/javascript"); return r.end(`window.LP_CONFIG={"gist":"G","vapid":"${robot.pub}","user":"u"};`); }
  fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : "application/octet-stream"); r.end(b); }); }).listen(8791);
const nav = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] }), errores = [];
async function dispositivo() {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Argentina/Buenos_Aires" }), p = await c.newPage(); p.on("pageerror", e => errores.push(e.message));
  await p.route(u => !u.href.startsWith("http://127.0.0.1:8791"), async r => { const u = r.request().url(), j = o => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) }), no = () => r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
    if (r.request().method() == "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const m = u.match(/raw\/([^?]+)/); if (m) { const n = m[1]; if (n == "data.json") return j(data); if (n == "audit.json") return j(audit); if (n == "llaves.json") return j(llaves); if (n == "tkc.json") return j({ cif: 1, ...(await FBR.cerrar(LLAVE, NUBE)) });
      if (n == "atk.json") return j({ cif: 1, ...(await FBR.cerrar(LLAVE, { dias: { "2026-12-21": { TK: { mio: { n: 4, g: 1, cash: 0, ap: 1000, co: 2500, sc: 1, nq: 4 } }, TKM: { mio: { ast: { n: 5, g: 3, sp: 3, na: 5 } } } } } })) }); if (lecturas[n]) return j(lecturas[n]); return no(); }
    const w = u.match(/workflows\/([^/]+)\/dispatches/); if (w) { const cuerpo = r.request().postData(), I = JSON.parse(cuerpo).inputs || {}; claro.push(cuerpo);
      if (w[1] == "futbol-reg.yml") { const C = await abre(JSON.parse(I.cambios)); llaves[C.dev.id] = await FBR.cifrarPara(C.dev.pub, { k: FBR.b64(LLAVE) }); }
      if (w[1] == "nba-tickets.yml") { const C = await abre(JSON.parse(I.cambios)); for (const x of C.up) NUBE.t[x.id] = NUBE.t[x.id] ? L.unirTk(NUBE.t[x.id], x) : x; for (const d of C.del) { delete NUBE.t[d]; NUBE.del[d] = Date.now(); } }
      if (w[1] == "nba-leer.yml") { const [v, e, iv, d] = I.img.split("."); assert.equal(v, "x1"); assert.ok((await FBR.abrirMio(FBR.jwkDe(robot.pub, robot.jwk.d), { e, iv, d }, true)).length > 100);
        lecturas["lec-" + I.lote + ".json"] = await FBR.cifrarPara(I.pub, { tickets: [{ casa: "Betano", monto: 7777, cuota: 9.5, fecha: hoy, patas: [{ jugador: "Austin Reaves", mercado: "ast", linea: 4.5 }, { jugador: "Raptors", mercado: "eq_pts", linea: 110.5 }, { jugador: "Denver Nuggets", mercado: "otro", texto: "Gana el partido" }, { jugador: "Luka Doncic", mercado: "cosa rara", texto: "Máximo anotador" }] }] }); }
      return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } }); }
    return r.abort(); });
  await p.addInitScript(() => { localStorage.getItem("ghTok") || localStorage.setItem("ghTok", '"github_pat_x"'); }); await p.goto("http://127.0.0.1:8791/"); return p; }
const esperar = async (p, f, q, ms = 60000) => { try { await p.waitForFunction(f, null, { timeout: ms }); } catch (e) { console.log("FALLÓ:", q, "\n", (await p.evaluate(() => document.body.innerText)).slice(0, 1500), errores); process.exit(1); } console.log("✓", q); };
const ir = (p, t) => p.click(`#tabs button[data-tab=${t}]`);
const A = await dispositivo();
await esperar(A, () => /En prueba/.test(document.querySelector("#nuevo").innerText) && /Austin Reaves/.test(document.querySelector("#nuevo").innerText), "la lista en prueba aparece");
const nt = await A.innerText("#nuevo"); assert.ok(/Luka Doncic[\s\S]*sola en su partido/.test(nt) && !/Murray/.test(nt) && !/Curry/.test(nt), nt); assert.ok(/9 de 12/.test(nt)); console.log("✓ respeta mercados, 75% y muestra lo medido");
if (process.env.FOTOS) { await A.screenshot({ path: process.env.FOTOS + "/jugadas.png", fullPage: true }); }
const bs = await A.$$("[data-nue]"); await bs[0].click(); await (await A.$$("[data-nue]"))[1].click(); await (await A.$$("[data-nue]"))[2].click();
await esperar(A, () => /En Betano no vas a poder combinar/.test(document.querySelector("#sum").innerText), "avisa lo que Betano no combina");
await ir(A, "rg"); await esperar(A, () => /En prueba 75%/.test(document.querySelector("#rend").innerText), "el Registro muestra la lista en prueba"); assert.ok(/no pudo medir 20\/12/.test(await A.innerText("#est"))); console.log("✓ avisa si el Registro falló");
await ir(A, "tk"); await esperar(A, () => document.querySelectorAll("#tickets .tkt").length == 1, "consigue la llave y lee los tickets cifrados");
await A.evaluate(() => document.querySelectorAll("#tickets details").forEach(d => d.open = true)); const tt = await A.innerText("#tickets"); assert.ok(/equipo: triples/i.test(tt) && /Ganan el 1º cuarto/.test(tt), tt); if (process.env.FOTOS) await A.screenshot({ path: process.env.FOTOS + "/tickets.png", fullPage: true });
await A.click("[data-man=g]"); await esperar(A, () => /Cumplida/.test(document.querySelector("#tickets").innerText), "se puede marcar a mano una pata que la app no sigue");
const lienzo = await A.evaluate(() => { const c = document.createElement("canvas"); c.width = 600; c.height = 900; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 600, 900); g.fillStyle = "#000"; g.font = "30px sans-serif"; g.fillText("Ticket", 50, 80); return c.toDataURL("image/png").split(",")[1]; });
await A.setInputFiles("#tkFile", { name: "t.png", mimeType: "image/png", buffer: Buffer.from(lienzo, "base64") });
await esperar(A, () => /Revisá lo que leí/.test(document.querySelector("#tickets").innerText), "lee la captura con Claude, ida y vuelta cifrada");
const pk = await A.$$eval("select[data-tk=pk]", s => s.map(x => x.value)); assert.deepEqual(pk, ["ast", "eq_pts", "otro", "otro"]); console.log("✓ patas de equipo y mercados raros no se fuerzan a otro mercado");
await A.click("#tkSave"); const t0 = Date.now(); while (!Object.values(NUBE.t).some(t => t.monto == 7777) || !NUBE.t.viejo.patas[2].res) { if (Date.now() - t0 > 20000) throw new Error("no sincronizó"); await new Promise(r => setTimeout(r, 300)); } console.log("✓ los cambios llegan a la nube");
const B = await dispositivo(); await ir(B, "tk"); await esperar(B, () => /9,5/.test(document.querySelector("#tickets").innerText), "el segundo dispositivo los ve");
assert.ok(!claro.some(c => /7777|Reaves|Stake/.test(c)), "algo viajó sin cifrar"); console.log("✓ nada viaja a la vista");
await ir(A, "vivo"); assert.deepEqual(errores, []); console.log("✓ sin errores de JavaScript"); await nav.close(); web.close(); process.exit(0);
