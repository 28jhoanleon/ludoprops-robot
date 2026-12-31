// Corre cada 10 minutos: avisos (resumen, 30 min antes, lesiones) y en vivo.
import { LP, gistId, leer, leerTk, escribir, guardarConfig, avisar as push, navegador, URL_LP, finalesESPN, TOKEN_VENCE, calibrar, COMUN } from "./lib.mjs";
import { leerBox, extraer } from "./extract.mjs";
import { execSync } from "node:child_process";
import { pendientes } from "./solos.mjs";

// 🔕 Jhoan no quiere notificaciones de NBA: todo se ve en la app. Quedan el aviso de que vence el token (sin él se frena todo)
// y, desde el 25/12 porque lo pidió, el 🚑 de quien no vuelve o está en duda (ambulancia.mjs).
// Para volver a prenderlas: AVISOS_NBA=1 en tick.yml
const avisar = async (...a) => process.env.AVISOS_NBA === "1" || a[2] === "token" ? push(...a) : false;
const id = await gistId();
await calibrar(id);
guardarConfig(id);
const data = await leer(id, "data.json");
if (!data) { console.log("Todavía no hay datos: corré primero el robot de líneas."); process.exit(0); }
LP.conTitulares(data, await leer(id, "titulares.json").catch(() => null));
const state = (await leer(id, "state.json")) || {};
const now = new Date();
const { fecha, h } = LP.artParts(now);
let cambio = false;
const linea = p => `${p.n} ${Math.round(p.l + .5)}+ ${LP.mName(p)}`;

const games = (data.g || []).map(g => ({ a: g[0], b: g[1], hora: g[2], id: g[3], st: LP.startOf(data.fecha, g[2]) }));
const CASA = process.env.CASA || "todas", R = LP.adjuntar(LP.expandir(data.r), data), cs = LP.casaSet(R), AN = LP.clasificar(R, CASA);
const filas = R.map((p, i) => ({ p, a: AN[i] })).filter(x => LP.isCasa(x.p, cs, CASA));
const ok = filas.filter(x => x.a.k === "ok").sort((x, y) => ((y.a.top ? 1 : 0) - (x.a.top ? 1 : 0)) || y.a.cons - x.a.cons);

// 1) Resumen del día (a partir de las 10)
if (data.fecha === fecha && h >= 10 && h < 22 && state.resumenOk !== fecha) {
  const enviado = await avisar(`🏀 Hoy: ${ok.length} jugables (${ok.filter(x => x.a.top).length} 💎)`, ok.slice(0, 4).map(x => (x.a.top ? "💎 " : "") + linea(x.p)).join(" · ") || "Ninguna sólida hoy. No apostar también es una decisión.", "resumen");
  if (enviado) { state.resumenOk = fecha; cambio = true; }
}

// 2) 30 minutos antes de cada partido
state.avisos = Object.fromEntries(Object.entries(state.avisos || {}).filter(([k]) => k.startsWith(data.fecha)));
for (const g of games) {
  if (!g.st) continue;
  const mins = (g.st - now) / 60000, k = `${data.fecha}|${g.id}`;
  if (mins <= 45 && mins >= 12 && !state.avisos[k]) {
    const n = ok.filter(x => x.p.eq === g.a || x.p.eq === g.b).length;
    await avisar(`⏱ ${g.a} vs ${g.b} en ${Math.round(mins)} min`, "Revisá la alineación oficial antes de apostar." + (n ? ` Tenés ${n} jugable(s) en este partido.` : ""), "pre-" + g.id);
    state.avisos[k] = 1; cambio = true;
  }
}

// 3) Lesiones nuevas en jugadores que estaban como jugables
const lesAhora = {};
data.r.forEach(p => { if (p.les) lesAhora[p.id] = p.les; });
const antes = state.okPrev || [], lesAntes = state.lesPrev || {};
const nuevas = antes.filter(pid => lesAhora[pid] && lesAhora[pid] !== lesAntes[pid]);
if (nuevas.length) {
  const nombres = nuevas.map(pid => (data.r.find(p => p.id === pid) || {}).n + " (" + lesAhora[pid] + ")");
  await avisar("🚑 Cambió el estado de un jugable", nombres.join(" · "), "les");
}
const okIds = [...new Set(ok.map(x => x.p.id))];
const seguir = [...new Set([...antes, ...okIds])];
const lesPrev = Object.fromEntries(seguir.filter(pid => lesAhora[pid]).map(pid => [pid, lesAhora[pid]]));
if (JSON.stringify(okIds) !== JSON.stringify(antes) || JSON.stringify(lesPrev) !== JSON.stringify(lesAntes)) {
  state.okPrev = okIds; state.lesPrev = lesPrev; cambio = true;
}

// 0) Rendimiento: cuando terminaron todos los partidos de la jornada, anoto cómo salieron las ✅/💎 (rend.json)
if (data.fecha && state.rendOk !== data.fecha && ok.length && (data.fecha < fecha || h >= 23 || h < 10)) {
  try {
    const F = await finalesESPN(data.fecha);
    if (F.listo) {
      const rend = (await leer(id, "rend.json")) || { dias: {} };
      const picks = ok.filter(x => !/^1q_/.test(LP.pkOf(x.p))).map(x => { const pk = LP.pkOf(x.p), j = COMUN.elegir(x.p.n, F.P, { eq: x.p.eq, de: (y, e) => y.eq === e, solo: false });
        const v = j && !j.dnp ? j[pk] : null; return { n: x.p.n, eq: x.p.eq, pk, l: x.p.l, top: x.a.top ? 1 : 0, c: LP.cuotaDe(x.p), u: x.p.u, mod: x.p.mod, v, g: v == null ? null : v > x.p.l ? 1 : 0, min: j ? j.min : null }; });
      rend.dias[data.fecha] = { p: picks, ts: Date.now() };
      const dias = Object.keys(rend.dias).sort(); while (dias.length > 120) delete rend.dias[dias.shift()];
      await escribir(id, { "rend.json": rend });
      const val = picks.filter(x => x.g != null), gan = val.filter(x => x.g).length;
      console.log(`Rendimiento ${data.fecha}: ${gan}/${val.length}`);
      state.rendOk = data.fecha; cambio = true;
    } else console.log(F.sin && F.sin.length ? `Rendimiento: ESPN no dio ${F.sin.length} planilla(s), reintento en la próxima vuelta.` : "Rendimiento: la jornada todavía no terminó.");
  } catch (e) { console.log("Rendimiento: no pude leer ESPN", e.message); }
}

// 6) Registro: el reloj de GitHub lo corría entre las 12 y las 16. Lo pido apenas falta el día de ayer (desde las 6), como mucho una vez por hora
if (h >= 6 && process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) try {
  const aud = (await leer(id, "audit.json")) || {}, ayer = new Date(Date.parse(fecha + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  if (!(aud.dias || {})[ayer] && !(aud.sin || {})[ayer] && Date.now() - (+state.audTs || 0) > 60 * 60000) {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/auditoria.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) });
    console.log("Registro:", r.status == 204 ? "pedido" : "no pude pedirlo (" + r.status + ")"); state.audTs = Date.now(); cambio = true;
  }
} catch (e) { console.log("Registro: " + e.message); }

// Los titulares van a su propio archivo (titulares.json): así esta corrida nunca pisa las líneas que "Robot líneas" pudo guardar mientras tanto.
// La app los junta al leer (LP.conTitulares), siempre que sean de la misma jornada.
async function guardarTit(x) {
  const v = await leer(id, "titulares.json", true).catch(() => null), T = v && v.fecha === data.fecha ? v : { fecha: data.fecha, q: {}, mn: {} };
  T.q = { ...T.q, ...(x.q || {}) }; T.mn = { ...T.mn, ...(x.mn || {}) }; T.ts = Date.now(); if (x.nba) T.nba = 1;
  await escribir(id, { "titulares.json": T });
}
// 5) Titulares: LudoProps pasa de "titular probable" a "titular confirmado" ~30 min antes. Releo la tabla (liviana) cada 15 min en esa ventana
{
  const pronto = games.filter(g => g.st && (g.st - now) / 60000 <= 60 && (g.st - now) / 60000 >= -5);
  // Primero la NBA: su archivo oficial de quintetos sale apenas los confirman, y es liviano. LudoProps queda de respaldo
  if (pronto.length) try {
    const r = await fetch(`https://stats.nba.com/js/data/leaders/00_daily_lineups_${data.fecha.replace(/-/g, "")}.json`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status);
    const T = LP.quintetos(await r.json()), Q = {}; pronto.flatMap(g => [g.a, g.b]).forEach(e => { if (T[e]) Q[e] = T[e]; });
    if (Object.keys(Q).length && LP.ponQuintetos(data.r, Q)) { await guardarTit({ q: Q, nba: 1 }); console.log(`Quintetos oficiales (${Object.keys(Q).join(", ")})`); }
  } catch (e) { console.log("Quintetos oficiales: " + e.message); }
  const eqs = new Set(pronto.filter(g => data.r.some(p => (p.eq === g.a || p.eq === g.b) && /probable/i.test(p.mn || ""))).flatMap(g => [g.a, g.b]));
  if (pronto.length) console.log(`Titulares: ${pronto.length} partido(s) en ventana (${pronto.map(g => g.a + "-" + g.b).join(", ")}) · con "probable": ${[...eqs].join(",") || "ninguno"} · última relectura hace ${Math.round((Date.now() - (+state.titTs || 0)) / 60000)} min`);
  if (eqs.size && pronto.some(g => (g.st - now) / 60000 <= 25) && Date.now() - (+state.titTs || 0) > 14 * 60000) {
    state.titTs = Date.now(); cambio = true;
    if (process.env.CI) execSync("npx playwright install --with-deps chromium", { stdio: "inherit" });
    const { browser, page } = await navegador();
    try {
      await page.goto(URL_LP, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 90000 });
      for (const sel of ['#mercados button[data-m="todos"]', '#tablero-n button[data-n="20"]']) { const b = await page.$(sel); if (b) { await b.click().catch(() => {}); await page.waitForTimeout(1500); } }
      await page.waitForSelector("#tablero tbody tr", { state: "attached", timeout: 30000 });
      const r = await Promise.race([page.evaluate(extraer, { FICHAS: 0, LIMITE: 100000, MAXLINEAS: 600 }), new Promise((_, no) => setTimeout(() => no(new Error("tardó demasiado")), 160000))]);
      const mnDe = {}; (r.r || []).forEach(p => { if (p.mn && eqs.has(p.eq)) mnDe[p.n] = p.mn; });
      console.log("Titulares: leí " + (r.r || []).length + " filas; equipos en la tabla: " + [...new Set((r.r || []).map(p => p.eq))].slice(0, 12).join(","));
      let n = 0; data.r.forEach(p => { const nv = mnDe[p.n]; if (nv && nv !== p.mn) { p.mn = nv; n++; } });
      if (n) await guardarTit({ mn: mnDe });
      console.log(`Titulares (${[...eqs].join(", ")}): ${Object.values(mnDe).filter(v => /confirmado/i.test(v)).length} confirmados de ${Object.keys(mnDe).length} jugadores · ${n} líneas actualizadas`);
    } catch (e) { console.log("Titulares: " + e.message); } finally { await browser.close(); }
  }
}

// 🎯 Cerrar en vivo: guardo las aseguradas de cada partido hasta que empieza; después sigo su chance (cierre.json). No manda avisos
let CIE = null, cieN = 0;
try {
  CIE = (await leer(id, "cierre.json")) || {}; const D = CIE[data.fecha] = CIE[data.fecha] || {};
  if (games.some(g => g.st && now < g.st)) {
    const cu = await leer(id, "cuotas.json").catch(() => null), dif = cu && cu.fecha === data.fecha && cu.ts > data.ts && (cu.dif || []).length ? cu.dif : data.dif;
    const au = await leer(id, "audit.json").catch(() => null); LP.ajAseg((au || {}).dias);
    const antes = games.filter(g => g.st && now < g.st), C = LP.asegurada(R.filter(p => antes.some(g => p.eq === g.a || p.eq === g.b)), dif);
    cieN += LP.cierreCongela(D, C, games, +now); console.log(`🎯 Para cerrar en vivo: ${C.length} guardada(s)`);
  }
} catch (e) { console.log("Cerrar en vivo: " + e.message); CIE = null; }

// 4) En vivo: solo si hay partidos en juego
const vivos = games.filter(g => g.st && g.id && now >= g.st - 5 * 60000 && now <= +g.st + 3.5 * 3600000);
// 🚑 Avisos al instante: dejo siempre una corrida mirando las noticias mientras hay partidos (ambulancia.mjs)
if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY && games.some(g => g.st && now >= g.st - 10 * 60000 && now <= +g.st + 3.3 * 3600000)) try {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/ambulancia.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) });
  console.log("🚑 Avisos: " + (r.status == 204 ? "mirando" : "no pude pedirlo (" + r.status + ")"));
} catch (e) { console.log("🚑 Avisos: " + e.message); }
if (vivos.length) {
  if (process.env.CI) execSync("npx playwright install --with-deps chromium", { stdio: "inherit" });
  const { browser, page } = await navegador();
  const out = [];
  try {
    for (const g of vivos) {
      let box = null;
      for (let intento = 0; intento < 2; intento++) {
        await page.goto("about:blank");
        await page.goto(URL_LP + "#box=" + g.id, { waitUntil: "domcontentloaded", timeout: 90000 });
        await page.waitForTimeout(3000);
        await page.evaluate(h => { if (location.hash !== h) location.hash = h; window.dispatchEvent(new HashChangeEvent("hashchange")); }, "#box=" + g.id);
        await page.waitForFunction(eq => { const t = [...document.querySelectorAll("#box-cabeza .pc-tri")].map(x => x.textContent.trim());
          return t.some(x => eq.includes(x)) && document.querySelector("#box-cuerpo table.tabla-box tbody tr"); }, [g.a, g.b], { timeout: 30000 }).catch(() => {});
        await page.waitForTimeout(1500);
        box = await page.evaluate(leerBox);
        const ok = !box.m || !box.m.a || [g.a, g.b].includes(box.m.a) || [g.a, g.b].includes(box.m.b);
        if (!ok) { console.log("Box de otro partido para", g.a, g.b, "→", box.m.a, box.m.b); box = { m: null, cabeza: "", tablas: [], texto: "" }; continue; }
        if (box.tablas.length) break;
        console.log("Reintento box", g.id);
      }
      out.push(LP.sanaFinal({ id: g.id, a: g.a, b: g.b, ...box }));
    }
    /* ⏸ Análisis del entretiempo de LudoProps: solo aparece esos 15 minutos. Lo guardo para medirlo después contra el resultado final */
    try {
      await page.goto("about:blank"); await page.goto(URL_LP + "#vivo", { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForTimeout(5000);
      const nb = (await page.$$("#vivo-partidos button, #vivo-partidos a")).length, nue = [];
      for (let i = 0; i < nb; i++) { const b = (await page.$$("#vivo-partidos button, #vivo-partidos a"))[i]; if (!b) continue; await b.click().catch(() => {}); await page.waitForTimeout(3500);
        const x = await page.evaluate(() => { const e = document.getElementById("vivo-cuerpo"); if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll("svg,img,script,style").forEach(y => y.remove()); return { t: e.innerText.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").slice(0, 12000), h: c.innerHTML.replace(/\s+/g, " ").slice(0, 40000),
          f: [...e.querySelectorAll("table")].filter(t => /apuesta/i.test((t.querySelector("thead") || t.rows[0] || {}).textContent || "")).slice(0, 1).flatMap(t => [...t.querySelectorAll("tr")].slice(0, 121).map(r => [...r.cells].map(z => (z.innerText || z.textContent).replace(/\s+/g, " ").trim()))) }; });
        if (x && x.t.length > 250 && !/se analizan en el entretiempo/i.test(x.t)) nue.push(x); }
      if (nue.length) { const M = (await leer(id, "medio.json").catch(() => null)) || {}, D = M[data.fecha] = M[data.fecha] || {}; let k = 0;
        for (const x of nue) { const g = vivos.find(g => x.t.slice(0, 80).includes(g.a) && x.t.slice(0, 80).includes(g.b)); if (!g || D[g.id]) continue; D[g.id] = { ts: Date.now(), a: g.a, b: g.b, t: x.t, f: x.f, ...(k++ ? {} : { h: x.h }) }; }
        const lim = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10); for (const f of Object.keys(M)) if (f < lim) delete M[f]; if (k) { await escribir(id, { "medio.json": M }); console.log("⏸ Entretiempo guardado:", k); } }
    } catch (e) { console.log("Entretiempo no disponible: " + e.message); }
  } finally { await browser.close(); }
  const live = { ts: Date.now(), games: out.filter(LP.empezo) };
  // ⏸ a la app solo va el entretiempo de los últimos 25 minutos
  try { const M = ((await leer(id, "medio.json")) || {})[data.fecha] || {}, med = {};
    for (const [k, x] of Object.entries(M)) if (Date.now() - x.ts < 25 * 60000) { const r = LP.medio(x.f).slice(0, 40); if (r.length) med[k] = { ts: x.ts, r }; else console.log("⏸ Entretiempo sin filas legibles:", x.a, x.b, (x.f || []).length); }
    // 🚑 líneas de Betano que había en el entretiempo, para mostrar cuáles "menos" ya se cumplen si un jugador no vuelve
    const lin = {}; for (const [k, x] of Object.entries(M)) if (Date.now() - x.ts < 2.5 * 3600e3) { const o = {}; for (const r of LP.medio(x.f)) { if (!r.pk || !r.n) continue; (o[r.n] = o[r.n] || []).push([r.pk, r.l, r.u ? r.q : 0]); } if (Object.keys(o).length) lin[k] = o; }
    if (Object.keys(lin).length) live.lin = lin;
    if (Object.keys(med).length) { live.med = med; console.log("⏸ Entretiempo en la app:", Object.keys(med).length); } } catch (e) { console.log("inicio:", e && e.message) }
  /* ⚡ Anota cada idea en vivo la primera vez que aparece, para corregirla en el Registro */
  let ideasLog = null;
  try {
    const IL = (await leer(id, "ideas.json")) || {}, dia = IL[data.fecha] = IL[data.fecha] || {}, RR = LP.expandir(data.r); let nuevas = 0;
    for (const g of out) { if (/final/i.test(g.cabeza || "")) continue;
      for (const x of LP.ideasJuego(RR, g, g.m || {})) for (const [tipo, o] of [["seg", x.seg], ["val", x.val]]) { if (!o) continue; const k = x.n + "|" + x.pk + "|" + o.N; if (dia[k]) continue;
        dia[k] = { n: x.n, eq: x.eq, pk: x.pk, N: o.N, pr: +o.pr.toFixed(3), tipo, v: x.s.v, min: Math.round(x.s.min), t: Date.now() }; nuevas++; } }
    const lim = new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10); for (const f of Object.keys(IL)) if (f < lim) delete IL[f];
    if (nuevas) { ideasLog = IL; console.log("⚡ Ideas en vivo nuevas:", nuevas); }
  } catch (e) { console.log("Ideas en vivo: " + e.message); }
  try { if (CIE) cieN += LP.cierreAnota(CIE[data.fecha], live.games); } catch (e) { console.log("Cerrar en vivo: " + e.message); }
  await escribir(id, { "live.json": live, ...(ideasLog ? { "ideas.json": ideasLog } : {}) });
  console.log("En vivo:", out.map(x => `${x.a}-${x.b} (${x.tablas.length} tablas) ${x.cabeza.slice(0, 60)}`).join(" | "));

  // Aviso de jugables que ya se cumplieron
  state.cumplidas = state.cumplidas || {};
  const hechas = [];
  for (const x of ok) {
    const k = `${data.fecha}|${x.p.id}|${x.p.pk}|${x.p.l}`;
    if (state.cumplidas[k]) continue;
    const s = LP.liveFind(x.p, live);
    if (s && s.v > x.p.l) { state.cumplidas[k] = 1; hechas.push(linea(x.p)); }
  }
  state.cumplidas = Object.fromEntries(Object.entries(state.cumplidas).filter(([k]) => k.startsWith(data.fecha)));
  if (hechas.length) { await avisar(`✅ Cumplidas: ${hechas.length}`, hechas.join(" · "), "cumplidas"); cambio = true; }

  // Avisos de TUS tickets (tk.json, sincronizados desde la web)
  try {
    const TKS = Object.values((await leerTk(id)).t).filter(t => t.fecha === data.fecha && t.cash == null && !t.aj);
    state.tkAv = Object.fromEntries(Object.entries(state.tkAv || {}).filter(([k]) => k.startsWith(data.fecha)));
    state.tkMin = state.tkMin || {};
    const eqDe = n => { const r = data.r.find(p => p.n === n); return r ? LP.corto(r.eq) : ""; };
    const nombre = t => `${t.casa || "Ticket"}${t.cuota ? " @" + String(t.cuota).replace(".", ",") : ""}`;
    const msgs = [];
    for (const t of TKS) {
      const patas = t.patas.filter(p => !p.anul && !p.u && !/^1q_/.test(p.pk)); // los under se cierran al final (web/registro)
      let ok2 = 0, mal = null;
      for (const p of patas) {
        const s = p.res ? null : LP.liveFind({ n: p.n, pk: p.pk, l: p.l }, live), k = `${data.fecha}|${t.id}|${p.n}|${p.pk}`;
        const fin = s && /final/i.test(s.gm.cabeza || ""), r = p.res || (s ? LP.resPata(p, s.v, fin) : ""), hecho = r === "g"; // misma regla que la app
        if (hecho) { ok2++; if (!p.res && !state.tkAv[k + "|ok"]) { state.tkAv[k + "|ok"] = 1; msgs.push(`✅ ${p.n} (${eqDe(p.n)}) ${Math.floor(p.l) + 1}+ ${LP.mName({ pk: p.pk }).toLowerCase()} · ${nombre(t)}`); } continue; }
        if (r === "p") { mal = mal || `${p.n} ${s ? s.v : ""}/${Math.floor(p.l) + 1}`; continue; }
        if (s && !fin && s.min != null) { // ¿dejó de jugar?
          const gm = LP.minJ(s.gm.m || {}), o = state.tkMin[p.n];
          if (!o || s.min > o.min + .3) state.tkMin[p.n] = { min: s.min, gm, f: data.fecha };
          else { const r = data.r.find(x => x.n === p.n), esp = LP.num(r && r.mn) || 28;
            if (s.enc === 0 && gm - o.gm >= 8 && s.min < esp - 6 && gm < 46 && !state.tkAv[k + "|banco"]) { state.tkAv[k + "|banco"] = 1;
              msgs.push(`⚠️ ${p.n} (${eqDe(p.n)}) no juega hace ${Math.round(gm - o.gm)} min de partido (${Math.round(s.min)} min jugados). ¿Lesión? Mirá el cash out de ${nombre(t)}`); } }
        }
      }
      const kt = `${data.fecha}|${t.id}`;
      if (mal && !state.tkAv[kt + "|p"]) { state.tkAv[kt + "|p"] = 1; msgs.push(`❌ Se cayó ${nombre(t)}: ${mal}`); }
      else if (!mal && patas.length && ok2 === patas.length && patas.length === t.patas.filter(p => !p.anul).length && !state.tkAv[kt + "|g"]) { state.tkAv[kt + "|g"] = 1; msgs.push(`🎉 ¡Ganado! ${nombre(t)}${t.monto && t.cuota ? " → $" + Math.round(COMUN.premio(t, { cu: p => p.q }).v).toLocaleString("es-AR") : ""}`); }
    }
    state.tkMin = Object.fromEntries(Object.entries(state.tkMin).filter(([, v]) => v.f === data.fecha));
    if (msgs.length) { await avisar(msgs.length === 1 ? "🎟️ Tus tickets" : `🎟️ Tus tickets (${msgs.length})`, msgs.join("\n"), "tickets"); }
    cambio = true;
  } catch (e) { console.log("Avisos de tickets:", e.message); }
}

if (CIE && cieN) { const lim = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10); for (const f of Object.keys(CIE)) if (f < lim) delete CIE[f];
  try { await escribir(id, { "cierre.json": CIE }); console.log("🎯 Cerrar en vivo: " + cieN + " cambio(s)"); } catch (e) { console.log("Cerrar en vivo: " + e.message); } }

// 5) El GIST_TOKEN vence: aviso una vez por día en los últimos 10 días
if (TOKEN_VENCE) { const dias = Math.floor((new Date(TOKEN_VENCE) - now) / 86400e3);
  if (dias <= 10 && state.tokAv !== fecha) { await avisar("🔑 El token del robot vence en " + Math.max(0, dias) + " días", "Renová GIST_TOKEN en GitHub (Settings → Developer settings → Tokens) y actualizá el secreto del repo, o el robot deja de guardar datos.", "token"); state.tokAv = fecha; cambio = true; }
  console.log("GIST_TOKEN vence:", TOKEN_VENCE); }

// ❄️ Corrige los "under de uno solo" de los partidos que terminaron
try { const n = await pendientes(id); if (n) console.log("❄️ Unders corregidos: " + n); } catch (e) { console.log("Unders de uno solo: " + e.message); }

if (cambio) await escribir(id, { "state.json": state });
console.log(`Tick ${fecha} ${h}h: ${ok.length} jugables, ${vivos.length} en vivo.`);
