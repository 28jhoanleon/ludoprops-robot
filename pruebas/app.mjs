import { chromium } from "playwright";
import { fileURLToPath } from "node:url"; import path from "node:path"; import http from "node:http"; import fs from "node:fs"; import { spawn, execFileSync } from "node:child_process";
import webpush from "web-push";
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let mal = 0; const ok = (n, c) => { console.log((c ? "✅ " : "❌ ") + n); if (!c) mal++ };
const TIPO = { html: "text/html", js: "text/javascript", json: "application/json", png: "image/png" };
http.createServer((q, r) => { let f = path.join(RAIZ, "docs", decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": TIPO[f.split(".").pop()] || "text/plain" }); r.end(b) }) }).listen(8790);
const K = webpush.generateVAPIDKeys(), G = "a".repeat(32);
const D = JSON.parse(fs.readFileSync(new URL("./futbol.json", import.meta.url), "utf8")); D.ts = Date.now(); D.fecha = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); D.partidos.forEach((p, i) => p.hora = new Date(Date.now() + (i + 1) * 3600e3).toISOString());
const hoy = D.fecha, man = new Date(Date.now() + 21 * 3600e3).toISOString().slice(0, 10), h3 = new Date(Date.now() - 4 * 3600e3).toISOString();
const T = (id, x = {}) => ({ id, casa: "bet365", tipo: "Crear Apuesta", stake: 1000, cuota: 20, estado: "pendiente", ts: Date.now() - 864e5, mod: 5, patas: [{ jug: "Fulano Secreto", eq: "Zzz", s: "remates", L: 2.5, sel: "3+ remates", fj: hoy }], ...x });
const files = { "futbol.json": JSON.stringify(D), "reg.json": JSON.stringify({ r: { hoy1: T("hoy1"), man1: T("man1", { patas: [{ jug: "Otro", eq: "Yyy", s: "remates", L: 1.5, sel: "2+", fj: man }] }),
  fin1: T("fin1", { patas: [{ jug: "Ya Jugo", pid: "9", mid: "m9", hora: h3, s: "remates", L: 1.5, sel: "2+", eqn: ["A", "B"] }] }) }, del: {} }), "res.json": JSON.stringify({ p: { m9: { e: "terminado", j: Object.fromEntries([...Array(12)].map((_, i) => [i, { m: 90, t: 1, s: { remates: [3, 3] } }])) } } }) };
let nd = 0, logs = "", patch = 0; const env = { ...process.env, GH_API: "http://127.0.0.1:8799", GIST_TOKEN: "x", GIST_ID: G, VAPID_PUBLIC: K.publicKey, VAPID_PRIVATE: K.privateKey, CI: "1" };
http.createServer((q, r) => { let b = ""; q.on("data", c => b += c).on("end", () => { r.setHeader("content-type", "application/json");
  if (q.method === "PATCH") { patch++; for (const [k, v] of Object.entries(JSON.parse(b).files)) v ? files[k] = v.content : delete files[k]; }
  r.end(JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: v }])) })) }) }).listen(8799);
const correr = (f, e = {}) => new Promise(ok => { const p = spawn("node", ["robot/" + f], { cwd: RAIZ, env: { ...env, ...e } }); let o = ""; p.stdout.on("data", d => o += d); p.stderr.on("data", d => o += d); p.on("close", c => { logs += o; ok(o.trim() + " [" + c + "]") }) });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] }); const errs = [];
async function disp(nom, tok, reg = []) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: "block" }), p = await c.newPage(); p.on("pageerror", e => errs.push(nom + ": " + e.message));
  await p.route(/fotmob|espncdn|site\.api\.espn|sofascore|version\.json/, r => r.fulfill({ status: 404 }));
  await p.route(/config\.js/, r => r.fulfill({ contentType: "text/javascript", body: `window.LP_CONFIG={"gist":"${G}","vapid":"${K.publicKey}","user":"u"};` }));
  await p.route(/gist\.githubusercontent\.com/, r => { const f = r.request().url().match(/raw\/([^?]+)/)[1]; files[f] ? r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: files[f] }) : r.fulfill({ status: 404 }) });
  await p.route(/api\.github\.com/, async r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); if (!/futbol-reg\.yml\/dispatches/.test(r.request().url())) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }); const j = r.request().postDataJSON(); nd++; if (/Secreto|stake/.test(j.inputs.cambios)) errs.push("SALIÓ SIN CIFRAR"); correr("futbol-reg.mjs", { CAMBIOS: j.inputs.cambios }); r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } }) });
  await p.addInitScript(([t, g]) => { localStorage.setItem("fb2_vista", '"registro"'); localStorage.setItem("fb_subOk", "1"); if (t) localStorage.setItem("ghTok", '"' + t + '"'); if (!localStorage.getItem("fb2_reg")) localStorage.setItem("fb2_reg", JSON.stringify(g)) }, [tok, reg]);
  await p.goto("http://127.0.0.1:8790/futbol/"); await p.waitForTimeout(2000); return p }
const ver = async p => ({ n: await p.evaluate(() => JSON.parse(localStorage.fb2_reg).map(r => r.id + ":" + r.estado).sort()), pend: await p.evaluate(() => { const s = JSON.parse(localStorage.fb_regSync || "{}"); return [Object.keys(s.pend || {}), s.del] }), sec: (await p.locator(".reg-sec").allInnerTexts()).map(t => t.replace(/\n/g, " ")) });
const liq = await correr("futbol-liquidar.mjs"); ok("el robot cierra un ticket terminado", /1 tickets actualizados/.test(liq)); ok("lo guardado en la nube está cifrado", files["reg.json"].startsWith('{"cif":1') && !/Secreto/.test(files["reg.json"]));
const A = await disp("A", "github_pat_a"), B = await disp("B", "github_pat_b"), S = await disp("SinToken", "");
await A.waitForTimeout(26000); const a = await ver(A), b1 = await ver(B), s0 = await ver(S);
ok("dos dispositivos se habilitan y ven lo mismo", a.n.length === 3 && a.n.join() === b1.n.join()); ok("sin token no ve apuestas", s0.n.length === 0); ok("un ticket con fecha de hoy y sin hora aparece en Hoy", a.sec.some(x => /Hoy/.test(x)));
const nuevo = async (p, id) => { await p.evaluate(id => { const R = JSON.parse(localStorage.fb2_reg); R.push({ id, casa: "Betano", tipo: "Combinada", stake: 777, cuota: 9, estado: "pendiente", ts: Date.now(), mod: Date.now(), patas: [{ jug: "X Secreto", s: "remates", L: 1.5, sel: "2+", fj: "2099-01-01" }] }); localStorage.fb2_reg = JSON.stringify(R) }, id); await p.reload() };
await Promise.all([nuevo(A, "nA"), nuevo(B, "nB")]); await A.waitForTimeout(22000); await Promise.all([A.reload(), B.reload()]); await A.waitForTimeout(14000);
const a2 = await ver(A), b2 = await ver(B); ok("guardan a la vez y no se pierde nada", a2.n.length === 5 && a2.n.join() === b2.n.join() && !a2.pend[0].length && !b2.pend[0].length);
const d1 = nd; for (let k = 0; k < 2; k++) { await A.reload(); await B.reload(); await A.waitForTimeout(6000) } ok("si no hay cambios, no manda nada", nd === d1);
for (const v of ["picks", "tickets", "partidos", "explorar", "registro"]) { await A.click(`#tabs [data-v=${v}]`); await A.waitForTimeout(700); const m = await A.evaluate(() => [document.querySelector("#main").innerText.trim().length, document.documentElement.scrollWidth - innerWidth]); ok(`pantalla ${v}: tiene contenido y entra en el celular`, m[0] > 20 && m[1] <= 1) }
ok("los registros públicos no muestran datos", !/Secreto|777|\$/.test(logs)); ok("sin errores en la app" + (errs.length ? ": " + errs.join(" | ") : ""), !errs.length);
await b.close(); console.log(mal ? `\n${mal} pruebas fallaron` : "\nTodo bien"); process.exit(mal ? 1 : 0);
