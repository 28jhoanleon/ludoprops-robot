// Corre cada 10 minutos: avisos (resumen, 30 min antes, lesiones) y en vivo.
import { LP, gistId, leer, escribir, guardarConfig, avisar, navegador, URL_LP } from "./lib.mjs";
import { leerBox } from "./extract.mjs";
import { execSync } from "node:child_process";

const id = await gistId();
guardarConfig(id);
const data = await leer(id, "data.json");
if (!data) { console.log("Todavía no hay datos: corré primero el robot de líneas."); process.exit(0); }
const state = (await leer(id, "state.json")) || {};
const now = new Date();
const { fecha, h } = LP.artParts(now);
let cambio = false;
const linea = p => `${p.n} ${Math.round(p.l + .5)}+ ${LP.mName(p)}`;

const games = (data.g || []).map(g => ({ a: g[0], b: g[1], hora: g[2], id: g[3], st: LP.startOf(data.fecha, g[2]) }));
const CASA = process.env.CASA || "todas", R = LP.expandir(data.r), cs = LP.casaSet(R), AN = LP.clasificar(R, CASA);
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

// 4) En vivo: solo si hay partidos en juego
const vivos = games.filter(g => g.st && g.id && now >= g.st - 5 * 60000 && now <= +g.st + 3.5 * 3600000);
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
      out.push({ id: g.id, a: g.a, b: g.b, ...box });
    }
  } finally { await browser.close(); }
  const live = { ts: Date.now(), games: out };
  await escribir(id, { "live.json": live });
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
}

if (cambio) await escribir(id, { "state.json": state });
console.log(`Tick ${fecha} ${h}h: ${ok.length} jugables, ${vivos.length} en vivo.`);
