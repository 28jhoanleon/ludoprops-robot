/* Código principal de Props Fútbol (antes estaba dentro de index.html) */
{
const CFG = window.LP_CONFIG || {};
const $ = i => document.getElementById(i);
const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
const lsw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { COMUN.anota("lsw", e) } };
const PV = n => document.documentElement.classList.contains("p" + n); // parte n del diseño nuevo
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Acepta "2.50", "2,50" y montos con puntos de miles ("1.300.000" o "1.300.000,50")
const FIL = COMUN.filtros("fb2_fil"), guardaFil = o => FIL.pone({ ...FIL.lee(), ...o }); // los filtros se acuerdan hasta el día siguiente
const num = v => { let s = String(v == null ? "" : v).trim().replace(/[$\s]/g, ""); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(",", "."); const x = parseFloat(s); return isFinite(x) ? x : null };
const numC = v => { const x = parseFloat(String(v == null ? "" : v).trim().replace(",", ".")); return isFinite(x) ? x : null }; // cuotas: siempre decimales
const plata = x => x == null ? "–" : "$" + Math.round(x).toLocaleString("es-AR");
const { sel, pct, pts, r1, r2, hora, partidoTxt, NOMBRE, LINEAS, POS, CLASE } = FB;
const PROMPT_BASE = `Actúa como el mejor analista cuantitativo y tipster del mundo especializado en fútbol, mercados estadísticos de jugador y arquero, bet365, Crear Apuesta (Bet Builder), combinadas/múltiples entre partidos y gestión activa de Cash out. Tu objetivo es replicar un sistema de alto rendimiento enfocado en ganancias consistentes (ya sea por cierre anticipado / Cash out o resolución en verde), explotando a fondo todo el repertorio de StatsHub y LudoProps (https://ludoprops.com/futbol/), incluyendo métricas como DvP, Cruce, Ventaja, volúmenes por partido/90 min, tendencias recientes y todos los mercados disponibles.
CRITERIOS: cada pata se evalúa contra su cuota de bet365 (break-even = 1/cuota; edge = acierto de los últimos 40 con Suplente+ − break-even). Valor > +3 pts, justa ±3, mala < −5. Bajar la línea no arregla una pata mala: buscá el escalón con más edge. Modo ticket: 3 patas de remates o atajadas del mismo partido, cuota 8-30, todas con edge; una pata mala hunde el ticket. Lectura del partido: asedio, partido abierto, favorito que va perdiendo, equipo con 10. Arqueros: línea alta en equipos que van a sufrir; un gol no es atajada. Suplente+: extremos y mediapuntas que salen entre el 60' y el 75' con reemplazo que patea. Cash out: cerrar cuando la oferta supera el valor justo (probabilidad real × retorno potencial).
FORMATO DE SALIDA para cada propuesta:
1. **Mercado y selección(es)** (Simple o Crear Apuesta) con cuota y edge de cada pata.
2. **Lectura StatsHub + LudoProps**: últimos 10/20/40, sede, cruce, lectura del partido.
3. **Suplente+ y Cash out**: cómo opera Suplente+, stake sugerido (0.25u a 2u) y criterio concreto de cashout.
Si faltan datos, alineaciones o cuotas exactas, decilo o trabajá con supuestos marcados como tales.`;
const SITUACION = [[1, "Normal"], [1.25, "Su equipo va perdiendo"], [1.2, "El rival tiene 10"], [0.75, "Su equipo tiene 10"], [0.6, "Remates a la mitad en el 2º tiempo"], [0.8, "Ya juega el suplente"]];

let XIS = ls("fb_xi", {}), RES = ls("fb_res", {});
// Actualización automática: la app instalada en el inicio guarda la página vieja; al abrirla
// (o volver a ella) comparo con version.json y, si hay una nueva, recargo con la versión en la URL
const VER = "0";
let revisando = 0, RECARGA = 0;
async function revisarVersion() {
  if (revisando || !navigator.onLine) return; revisando = 1;
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    if (r.ok) { const v = (await r.json()).v; if (v && v !== VER && sessionStorage.getItem("fb_recarga") !== v) { sessionStorage.setItem("fb_recarga", v); RECARGA = 1; if (AVISO_HOY && performance.now() < 2e4) lsw("fb_avisoUlt", 0); /* recién abierta desde un aviso: que lo atienda la versión nueva */ location.replace("./?v=" + v + location.hash); return } }
  } catch (e) { COMUN.anota("revisarVersion", e) }
  revisando = 0;
}
revisarVersion();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") revisarVersion() });
let D = ls("fb_datos", null), A = null, MIS = ls("fb_mis", {}), CA = ls("fb_ca", {}), vista = (() => { try { if (!sessionStorage.getItem("abierta")) { sessionStorage.setItem("abierta", 1); return "registro" } } catch (e) { COMUN.anota("revisarVersion", e) } return ls("fb2_vista", "registro") })(), liga = (FIL.lee().liga || ""), soloPend = 1;
// Patas que no estaban en los datos (otro día, jugador nuevo): las busco por nombre en hoy y en los próximos días
// Equipos que nombra un texto (tokens de 3+ letras) y si un nombre de equipo coincide con alguno
const { tkEq, eqCoincide, eqParecido, partidoDelTicket, fArt, unirTicket, mio, paga } = FBR; // registro.js: la misma lógica que usan los robots
// Nombre corto de un equipo para que entre en la tarjeta: "Brighton & Hove Albion" → "Brighton", "Manchester United" → "Man United"
const EQ_CORTO = { "manchester united": "Man United", "manchester city": "Man City", "nottingham forest": "Forest", "tottenham hotspur": "Tottenham", "wolverhampton wanderers": "Wolves", "west ham united": "West Ham", "newcastle united": "Newcastle", "sheffield united": "Sheffield Utd", "borussia monchengladbach": "Gladbach", "borussia dortmund": "Dortmund", "bayer leverkusen": "Leverkusen", "eintracht frankfurt": "Frankfurt", "bayern munchen": "Bayern", "paris saint-germain": "PSG", "atletico madrid": "Atlético", "athletic club": "Athletic", "real sociedad": "R. Sociedad", "deportivo alaves": "Alavés", "feyenoord rotterdam": "Feyenoord", "heart of midlothian": "Hearts" };
const eqCorto = n => { const k = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); if (EQ_CORTO[k]) return EQ_CORTO[k];
  const w = String(n || "").replace(/\s*&.*$/, "").split(/\s+/).filter(x => !/^(FC|CF|AFC|SC|SSC|AC|AS|SK|CD|UD|RC|SV|VfB|VfL|1\.|Calcio|Town|Albion|Hotspur|City|United)$/i.test(x));
  return w.length ? w.slice(0, 2).join(" ") : String(n || "") };
// Crear Apuesta = un solo partido: si una pata quedó atada a un partido que no incluye el equipo de otra pata (Ndoye es del
// Forest y quedó en Fleetwood–Everton), ese partido está mal: suelto las patas sin resultado para que se vuelvan a ubicar.
function revisarCrearApuesta() {
  let n = 0; const ch = new Set();
  for (const r of REG) {
    if (!/crear/i.test(r.tipo || "") || r.estado !== "pendiente") continue;
    const mids = [...new Set(r.patas.filter(p => p.mid).map(p => p.mid))];
    for (const mid of mids) {
      const enM = r.patas.find(p => p.mid === mid), eqs = enM.eqn || [];
      const choca = r.patas.some(p => p.eq && p.mid !== mid && !eqs.some(n2 => eqCoincide(p.eq, n2)));
      if (!choca) continue;
      r.patas.forEach(p => { if (p.mid === mid && p.res == null) { delete p.pid; delete p.mid; delete p.hora; delete p.eqn; delete p.liga; p.manual = 1; p.suelta = 1; n++; ch.add(r.id) } });
      if (r.partido && !r.patas.some(p => p.mid)) r.partido = null;
    }
  }
  if (n) { lsw("fb2_reg", REG); guardarReg(...ch) }
  return n;
}
function reubicarManuales(Dx) {
  if (!Dx || !Dx.partidos) return 0; let n = 0; const ch = new Set();
  const tk = tkEq;
  for (const r of REG) for (const pt of r.patas) {
    if ((!pt.manual && !(pt.pid && !pt.mid)) || (pt.pid && pt.mid) || pt.res != null || pt.nulo) continue; if (!tk(pt.jug).length) continue; // también las que tienen el id del jugador pero ningún partido (antes quedaban colgadas del calendario)
    let m = null;
    // Si la pata sabe su equipo y la fecha del partido, el jugador tiene que ser de ese equipo y ese día; "Michel Adopo" nunca es un "Michael"
    const eqT = tk(pt.eq || ""), dos = tk(pt.jug).length >= 2;
    const mismoEq = n => !eqT.length || tk(n).some(w => eqT.some(v => v === w || (v.length >= 5 && w.length >= 5 && (v.startsWith(w) || w.startsWith(v)))));
    const enFecha = p => !pt.fj || new Date(new Date(p.hora).getTime() - 3 * 3600e3).toISOString().slice(0, 10) === pt.fj; // la fecha del ticket es la del partido (hora argentina): "1. FC Köln" del sábado no es el Viktoria Köln del viernes
    // En un Crear Apuesta, el partido tiene que incluir el equipo de cada pata que lo conoce (y el de las que ya están ubicadas)
    const una = /crear/i.test(r.tipo || ""), otrosEq = una ? r.patas.filter(o => o !== pt && o.eq).map(o => o.eq) : [], otroMid = una ? (r.patas.find(o => o !== pt && o.mid) || {}).mid : null;
    for (const p of Dx.partidos) { if (pt.mid && p.id !== pt.mid) continue; if (!enFecha(p) || !partidoDelTicket(r, p.eq.map(q => q.n))) continue;
      if (otroMid && p.id !== otroMid) continue; if (otrosEq.some(o => !p.eq.some(e => eqCoincide(o, e.n)))) continue;
      for (const j of p.j || []) if (pt.pid ? String(j.id) === String(pt.pid) : (!(dos && !/\s/.test(j.n.trim())) && mismoEq((p.eq[j.eq] || {}).n || "") && FB.mismoJugador(pt.jug, j.n))) { if (m) { m = "doble"; break } m = { p, j } } }
    if (m === "doble") continue;
    if (!m) { // el jugador no figura en la lista del partido (suplente, recién llegado): lo ubico por su equipo y la fecha, y se liquida por nombre con ESPN
      const ok = (pt.eq && (pt.fj || otroMid)) ? Dx.partidos.filter(p => (!otroMid || p.id === otroMid) && enFecha(p) && partidoDelTicket(r, p.eq.map(q => q.n)) && p.eq.some(e => eqCoincide(pt.eq, e.n)) && !otrosEq.some(o => !p.eq.some(e => eqCoincide(o, e.n)))) : [];
      if (ok.length !== 1) continue;
      const p = ok[0]; Object.assign(pt, { mid: p.id, liga: p.liga, hora: p.hora, eqn: p.eq.map(q => q.n), manual: 0, sinLista: 1 }); delete pt.cal; delete pt.calS; n++; ch.add(r.id);
      if (!r.partido) r.partido = partidoTxt(p);
      continue;
    }
    const e = m.p.eq[m.j.eq] || m.p.eq[0];
    Object.assign(pt, { pid: m.j.id, mid: m.p.id, liga: m.p.liga, hora: m.p.hora, eqn: m.p.eq.map(q => q.n), jug: m.j.n, eq: e ? e.n : pt.eq, eqId: e ? e.id : null, manual: 0 }); delete pt.cal; delete pt.calS; n++; ch.add(r.id);
    if (!r.partido) r.partido = partidoTxt(m.p);
  }
  if (n) { lsw("fb2_reg", REG); guardarReg(...ch) }
  return n;
}
async function traerFuturos() {
  if (!FUT_IDX || !FUT_IDX.dias) return;
  for (const d of FUT_IDX.dias) { const f = d.fecha; if (FUT[f] || (D_HOY && f <= D_HOY.fecha)) continue;
    try { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/futuro-" + f + ".json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) FUT[f] = await r.json() } catch (e) { COMUN.anota("traerFuturos", e) } }
}
/* ---------- Calendario de ESPN (lo arma el robot: 3 semanas, con planteles) ----------
   Cada pata sin partido se ata a su partido real del calendario: el equipo sale del plantel de ESPN (no del nombre que
   leyó la captura) y la fecha del ticket; en un Crear Apuesta, el partido tiene que tener a los equipos de todas sus patas.
   Así se liquida por nombre al terminar aunque LudoProps nunca lo cargue, y cuando lo cargue se conecta con fecha exacta. */
let CAL = null;
function enlazarCal() { const ids = FBR.enlazarCal(CAL, REG); if (ids.size) { lsw("fb2_reg", REG); guardarReg(...ids) } return ids.size }
async function reubicarTodo() {
  if (!CAL) { CAL = await gistRaw("calendario.json"); if (CAL) rerender() } // con el calendario aparecen los escudos de ESPN
  let n = revisarCrearApuesta(); n += reubicarManuales(D_HOY); n += enlazarCal();
  if (REG.some(r => r.patas.some(p => (p.manual || p.pid) && !p.mid && p.res == null && !p.nulo))) { await traerFuturos(); for (const f in FUT) n += reubicarManuales(FUT[f]) }
  if (n) rerender();
}
/* ---------- Próximos días: el robot lee mañana y los 2 siguientes (futuro-AAAA-MM-DD.json) ---------- */
let D_HOY = D, DIA_SEL = "", FUT = {}, FUT_IDX = ls("fb_futIdx", null);
let SALUD = [];
async function cargarSalud() { const x = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/salud.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null); const p = (x && x.p) || []; if (JSON.stringify(p) !== JSON.stringify(SALUD)) { SALUD = p; if (vista === "registro") rerender() } }
async function cargarFuturoIdx() {
  if (!CFG.gist) return;
  try { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/futuro.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) { FUT_IDX = await r.json(); lsw("fb_futIdx", FUT_IDX); pintarDias() } } catch (e) { COMUN.anota("cargarFuturoIdx", e) }
}
function pintarDias() {
  const el = $("dias"); if (!el) return;
  const dias = (FUT_IDX && FUT_IDX.dias || []).map(d => d.fecha).filter(f => !D_HOY || f > D_HOY.fecha);
  if (!dias.length) { el.innerHTML = ""; return }
  const nom = f => new Date(f + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }).replace(".", "");
  el.innerHTML = [["", "Hoy"], ...dias.map(f => [f, nom(f)])].map(([f, n]) => `<button class="chip ${DIA_SEL === f ? "on" : ""}" data-dia="${f}">${n}</button>`).join("");
}
async function elegirDia(f) {
  DIA_SEL = f;
  if (!f) { D = D_HOY; pintarDias(); render(); return }
  pintarDias(); $("est").textContent = "Cargando " + f + "…";
  try {
    if (!FUT[f]) { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/futuro-" + f + ".json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw new Error("error " + r.status); FUT[f] = await r.json() }
    D = FUT[f]; render();
  } catch (e) { $("est").textContent = "No pude traer ese día (" + e.message + ")." ; DIA_SEL = ""; D = D_HOY; pintarDias() }
}
let EX = ls("fb2_ex", { s: "remates", L: 1.5, cl: "", q: "" });
let CALC = ls("fb2_calc", { patas: [], minuto: 60, adicion: 4, potencial: "", oferta: "" });
let REG = ls("fb2_reg", []);
/* ---------- Registro compartido entre dispositivos (reg.json en el gist, vía el robot futbol-reg) ---------- */
let SYNC = ls("fb_regSync", { pend: {}, del: [] }), syncT = 0, SYNC_EST = "";
function guardarReg(...ids) {
  const t = Date.now();
  ids.filter(Boolean).forEach(i => { const r = REG.find(x => x.id === i); if (r) { r.mod = t; SYNC.pend[i] = 1 } });
  lsw("fb2_reg", REG); lsw("fb_regSync", SYNC); clearTimeout(syncT); syncT = setTimeout(subirReg, 4000);
}
const FREN = {}; // lo recién borrado espera unos segundos antes de irse de la nube, por si tocás Deshacer
function borrarReg(i) { REG = REG.filter(x => x.id !== i); delete SYNC.pend[i]; SYNC.del.push(i); lsw("fb2_reg", REG); lsw("fb_regSync", SYNC); clearTimeout(syncT); syncT = setTimeout(subirReg, 4000) }
/* Todo lo tuyo viaja y se guarda cifrado (el repo es público). El token de GitHub habilita a este dispositivo: con él pide la
   clave del registro una sola vez, el robot se la deja cifrada para este dispositivo y queda guardada acá. */
const mandarReg = async (tok, obj) => { const m = await FBR.cifrarPara(CFG.vapid, obj);
  const r = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol-reg.yml/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { cambios: JSON.stringify(m) } }) });
  if (!r.ok) throw new Error("GitHub " + r.status) };
async function miPar() { let d = ls("fb_dev", null); if (!d) { d = { id: Math.random().toString(36).slice(2, 12).padEnd(8, "0"), ...(await FBR.par()) }; lsw("fb_dev", d) } return d }
let LLAVE_T = 0;
async function llaveReg() { // clave AES del registro (o null si este dispositivo todavía no está habilitado)
  const k = ls("fb_llave", null); if (k) return FBR.de64(k);
  const d = await miPar();
  const L = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/llaves.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (L && L[d.id]) { const x = await FBR.abrirMio(d.jwk, L[d.id]); lsw("fb_llave", x.k); SYNC_EST = "ok"; return FBR.de64(x.k) }
  const tok = ls("ghTok", ""); if (!tok) { SYNC_EST = "sin token"; return null }
  if (Date.now() - ls("fb_devPed", 0) > 10 * 60000) { lsw("fb_devPed", Date.now()); await mandarReg(tok, { dev: { id: d.id, pub: d.pub } }) }
  SYNC_EST = "habilitando"; clearTimeout(LLAVE_T); LLAVE_T = setTimeout(bajarReg, 20000); return null;
}
let SUBIENDO = 0;
async function subirReg() {
  const tok = ls("ghTok", ""); if (!tok) { SYNC_EST = "sin token"; return }
  if (SUBIENDO) { clearTimeout(syncT); syncT = setTimeout(subirReg, 5000); return }
  // Un cambio queda pendiente hasta que lo veo guardado en la nube (bajarReg lo confirma): si el robot falla, se manda de nuevo
  const ENV = SYNC.env = SYNC.env || {}, ENVD = SYNC.envD = SYNC.envD || {}, tarde = t => !t || Date.now() - t > 4 * 60000;
  const up = Object.keys(SYNC.pend).map(i => REG.find(x => x.id === i)).filter(x => x && (!ENV[x.id] || ENV[x.id].mod !== x.mod || tarde(ENV[x.id].t))), del = SYNC.del.filter(i => !(FREN[i] > Date.now()) && tarde(ENVD[i]));
  if (!up.length && !del.length) return;
  // Cada disparo de GitHub acepta ~65 mil caracteres (cifrado ocupa un tercio más): mando de a tandas
  const pesa = t => new Blob([JSON.stringify(t)]).size, tandas = []; let t = { up: [], del }; for (const x of up) { t.up.push(x); if (pesa(t) > 42000 && t.up.length > 1) { t.up.pop(); tandas.push(t); t = { up: [x], del: [] } } } tandas.push(t);
  SUBIENDO = 1;
  try {
    for (const c of tandas) { await mandarReg(tok, c); c.up.forEach(x => ENV[x.id] = { mod: x.mod, t: Date.now() }); c.del.forEach(i => ENVD[i] = Date.now()) }
    SYNC.ts = Date.now(); SYNC_EST = "ok"; clearTimeout(syncT); syncT = setTimeout(bajarReg, 75000); // al rato confirmo que quedó
  } catch (e) { SYNC_EST = "error: " + e.message; clearTimeout(syncT); syncT = setTimeout(subirReg, 90000) }
  finally { SUBIENDO = 0; lsw("fb_regSync", SYNC) }
}
async function bajarReg() {
  if (!CFG.gist) return;
  if (window.CAJA) CAJA.bajar(async n => { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/" + n + "?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return null; const X = await r.json(); if (!X.cif) return X; const k = await llaveReg(); return k ? FBR.abrir(k, X) : null });
  try {
    const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/reg.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return; // sin leer la nube no puedo saber qué falta subir
    let X = await r.json(), cambio = 0;
    if (X.cif) { const k = await llaveReg(); if (!k) { if (SYNC_EST === "sin token" && vista === "registro") rerender(); return } try { X = await FBR.abrir(k, X) } catch (e) { lsw("fb_llave", null); lsw("fb_devPed", 0); return } }
    for (const d of Object.keys(X.del || {})) if (REG.some(x => x.id === d)) { REG = REG.filter(x => x.id !== d); cambio++ }
    const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, canon(v[k])])) : v, sinMod = x => JSON.stringify(canon({ ...x, mod: 0 }));
    for (const x of Object.values(X.r || {})) { const i = REG.findIndex(y => y.id === x.id); if (SYNC.del.includes(x.id)) continue; if (i < 0) { REG.push(x); cambio++; continue }
      const u = unirTicket(REG[i], x); if (JSON.stringify(u) === JSON.stringify(REG[i])) continue;
      // Si quedó igual a lo de la nube, tomo su versión tal cual (antes la marcaba como más nueva y los dispositivos se la reenviaban sin parar)
      u.mod = sinMod(u) === sinMod(x) ? x.mod : Math.max(REG[i].mod || 0, x.mod || 0) + 1; REG[i] = u; cambio++ }
    // Lo que tengo acá y la nube no (o tengo más nuevo) se sube; lo que ya está, deja de estar pendiente
    for (const x of REG) { const y = X.r && X.r[x.id]; if (!y || (x.mod || 0) > (y.mod || 0)) SYNC.pend[x.id] = 1; else { delete SYNC.pend[x.id]; if (SYNC.env) delete SYNC.env[x.id] } }
    for (const i of Object.keys(SYNC.pend)) if (!REG.some(x => x.id === i)) delete SYNC.pend[i];
    SYNC.del = SYNC.del.filter(i => { const queda = X.r && X.r[i]; if (!queda && SYNC.envD) delete SYNC.envD[i]; return queda });
    lsw("fb_regSync", SYNC);
    if (cambio) { lsw("fb2_reg", REG); rerender() }
    if (Object.keys(SYNC.pend).length || SYNC.del.length) subirReg();
  } catch (e) { COMUN.anota("canon", e) }
}
const VISTAS = ["app", "hoy", "mas", "picks", "tickets", "arqueros", "partidos", "previa", "explorar", "cashout", "registro"];
if (!VISTAS.includes(vista)) vista = "picks";

/* El tema día / noche vive en ../eclipse.js, igual que en la app de NBA */

/* ---------- Datos ---------- */
const hace = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? "recién" : m < 60 ? "hace " + m + " min" : "hace " + Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") };
let FALLO = ""; // por qué no llegó la última carga
function pintaEstado() {
  const t = D ? Math.max(D.ts || 0, (D.oa && D.oa.ts) || 0) : 0, d = $("dot"); d.classList.toggle("fallo", !!FALLO); d.classList.toggle("viejo", !FALLO && Date.now() - t > 3600000);
  const e = $("falloB"), h = FALLO ? EFE.iconos(`<div class="viejo-c"><span>⚠️</span><span><b>${FALLO}.</b> ${t ? "Estás viendo datos de " + hace(t) + "." : "Todavía no hay datos guardados."}</span><button class="btn s" data-reint>Reintentar</button></div>`) : ""; if (e && e._h !== h) { e._h = h; e.innerHTML = h }
  if (FALLO) $("est").textContent = FALLO + (t ? " · datos de " + hace(t) : "");
}
document.addEventListener("click", e => { const b = e.target.closest("[data-reint]"); if (b) { b.textContent = "Buscando…"; b.disabled = true; cargar() } });
async function cargar() {
  if (!CFG.gist) { $("est").textContent = "Falta la configuración del robot (config.js)."; render(); return }
  $("refr").textContent = "…";
  const raw = "https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/futbol.json?t=" + Date.now();
  try {
    let d = null;
    try { const r = await COMUN.pedir(raw, { cache: "no-store", ms: 15000, intentos: 2 }); if (r.ok) d = await r.json() } catch (e) { COMUN.anota("cargar", e) }
    await cargarXI(false); await cargarRES(false); cargarAUD(); cargarSalud(); cargarArqP(); await cargarBK2(); bajarReg().then(cargarSegC);
    if (!d) {
      const r = await fetch("https://api.github.com/gists/" + CFG.gist, { cache: "no-store" });
      if (!r.ok) throw new Error(r.status == 403 ? "límite de GitHub, probá en unos minutos" : "error " + r.status);
      const f = (await r.json()).files["futbol.json"];
      if (f) d = JSON.parse(f.truncated ? await (await fetch(f.raw_url, { cache: "no-store" })).text() : f.content);
    }
    if (d) { D_HOY = d; lsw("fb_datos", d); if (!DIA_SEL) D = d } FALLO = "";
    await cargarFuturoIdx();
    render(); reubicarTodo();
  } catch (e) { COMUN.anota("cargar", e); FALLO = navigator.onLine === false || /fetch|load failed|network|contestó/i.test(e.message || "") ? "Sin conexión" : "No pude traer los datos"; render() }
  $("refr").textContent = "↻";
}
// Alineaciones: archivo chico que el robot de alineaciones actualiza cada 10 minutos
// Resultados: el robot guarda lo que hizo cada jugador cuando termina el partido (res.json)
async function cargarRES(redibujar) {
  if (!CFG.gist) return;
  try {
    const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/res.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const x = await r.json(), p = x && x.p || {};
    if (JSON.stringify(p) === JSON.stringify(RES)) return;
    RES = p; lsw("fb_res", RES);
    if (redibujar) rerender();
  } catch (e) { COMUN.anota("cargarRES", e) }
}
/* ---------- Auditoría: cómo le fue a la app ---------- */
let AUD = ls("fb_aud", null), AUD_DIA = null;
async function cargarAUD() {
  if (!CFG.gist) return;
  try {
    const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/auditoria.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const x = await r.json(); if (AUD && x.ts === AUD.ts) return;
    const antes = JSON.stringify(calK().f);
    AUD = x; lsw("fb_aud", AUD); if (["picks", "tickets"].includes(vista) || (vista === "registro" && REG_TAB === "app") || JSON.stringify(calK().f) !== antes) rerender();
  } catch (e) { COMUN.anota("cargarAUD", e) }
}
const MERC = { remates: "Remates", al_arco: "Al arco", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas", atajadas: "Atajadas", tarjetas: "Tarjetas" };
const sumar = gs => gs.filter(Boolean).reduce((a, g) => ({ n: a.n + g.n, h: a.h + g.h, esp: a.esp + g.esp, be: a.be + g.be, u: a.u + g.u }), { n: 0, h: 0, esp: 0, be: 0, u: 0 });
const uTxt = u => `<b class="${u >= 0 ? "pos" : "neg"}">${u >= 0 ? "+" : "−"}${Math.abs(Math.round(u * 10) / 10)}u</b>`;
function filaG(nom, g) {
  if (!g || !g.n) return "";
  const real = g.h / g.n, esp = g.esp / g.n, be = g.be / g.n;
  return `<tr><td>${nom}</td><td class="n">${g.n}</td><td class="n"><b class="${real >= be ? "pos" : "neg"}">${pct(real)}</b></td><td class="n hm">${pct(esp)}</td><td class="n">${pct(be)}</td><td class="n">${uTxt(g.u)}</td></tr>`;
}
const tablaG = filas => `<div class="scroll"><table class="aud"><thead><tr><th></th><th class="n">Jug.</th><th class="n">Salió</th><th class="n hm">Prometía</th><th class="n">Necesit.</th><th class="n">Result.</th></tr></thead><tbody>${filas.join("")}</tbody></table></div>`;
/* ---------- Descuento del Crear Apuesta ----------
   Cada ticket cargado (tuyo o ajeno) trae la cuota real de cada bloque. La comparo con las cuotas sueltas de esas
   mismas patas en esa casa: así aprendo cuánto paga de verdad un Crear Apuesta. Se guarda en este dispositivo. */
let CAB = ls("fb2_cab", []), AJE = ls("fb2_aje", []), NOTA_IMP = "";
// Todas las patas cerradas que la app puede usar para calibrar: tus tickets y los ajenos (retroactivo, sin límite de fecha)
const legsCal = () => [...(typeof REG !== "undefined" ? REG : []), ...AJE].flatMap(r => (r.patas || []).map(p => ({ s: p.s, p40: p.p40r != null ? p.p40r : p.p40, res: p.res, nulo: p.nulo, val: p.val, L: p.L, avg: p.avg })));
const calK = () => FB.calibracion(AUD, legsCal());
function avisoTop(m) { NOTA_IMP = m; setTimeout(() => { NOTA_IMP = ""; rerender() }, 9000) }
function muestrasDe(r) { // r = lectura del ticket (FB.leerTicket)
  const casa = r.casa, campo = casa === "Betano" ? "betano" : casa === "bet365" ? "b365" : null; if (!campo) return [];
  const bls = new Map(); r.patas.forEach(q => { if (!bls.has(q.bloque)) bls.set(q.bloque, []); bls.get(q.bloque).push(q) });
  const out = [];
  for (const [b, qs] of bls) {
    const c = qs[0].cBloque || (bls.size === 1 && r.tipo === "Crear Apuesta" ? r.cuota : null);
    if (!c || qs.length < 2 || qs.some(q => !q.e || !q.e[campo])) continue;
    const su = qs.reduce((a, q) => a * q.e[campo], 1);
    out.push({ casa, n: qs.length, c: +c, su: Math.round(su * 100) / 100, f: Math.round(c / su * 1000) / 1000, ts: Date.now(), k: qs.map(q => q.e.j.id + q.e.s + q.e.L).sort().join(",") });
  }
  return out;
}
function sumarMuestras(r) { const ms = muestrasDe(r); for (const m of ms) if (!CAB.some(x => x.k === m.k && Math.abs(x.c - m.c) < 0.01)) CAB.push(m); CAB = CAB.slice(-400); lsw("fb2_cab", CAB); return ms.length }
const mediana = xs => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 };
function factorCA(casa, n) { // cuánto de las sueltas paga el Crear Apuesta (mínimo 3 tickets)
  const de = CAB.filter(m => m.casa === casa && m.f > 0.05 && m.f < 3), g = de.filter(m => (n >= 4 ? m.n >= 4 : m.n === n));
  if (g.length >= 3) return { f: mediana(g.map(m => m.f)), n: g.length, exacto: 1 };
  if (de.length >= 3) return { f: mediana(de.map(m => m.f)), n: de.length };
  return null;
}
function cardDescuento() {
  const filas = ["Betano", "bet365"].map(casa => { const de = CAB.filter(m => m.casa === casa); if (!de.length) return "";
    const por = [2, 3, 4].map(n => { const g = de.filter(m => n >= 4 ? m.n >= 4 : m.n === n); return g.length ? `<span class="gc ${mediana(g.map(m => m.f)) >= 0.9 ? "pos" : "neg"}"><i>${n >= 4 ? "4+" : n} patas</i><b>${Math.round(mediana(g.map(m => m.f)) * 100)}%</b><em>${g.length} tk</em></span>` : `<span class="gc"><i>${n >= 4 ? "4+" : n} patas</i><b>–</b><em>0 tk</em></span>` }).join("");
    return `<div style="margin-top:10px"><b>${casa}</b> <span class="sub"><i class="pto">· </i>${de.length} bloque${de.length > 1 ? "s" : ""}</span><div class="g-ch" style="grid-template-columns:repeat(3,1fr)">${por}</div></div>` }).join("");
  return `<div class="glass" style="padding:14px 16px;margin-top:12px"><b>🧮 Cuánto paga de verdad un Crear Apuesta</b>
    <div class="sub" style="margin-top:4px">Cuota real del bloque dividida por las cuotas sueltas de esas mismas patas en la casa. 100% = paga igual que jugarlas sueltas; 60% = paga 40% menos. Sale de los tickets que cargás (tuyos y ajenos).</div>
    ${filas || '<div class="sub" style="margin-top:8px">Todavía no hay tickets con datos. Cargá capturas de Crear Apuesta (tuyas o ajenas, terminadas o no) y se va llenando.</div>'}
    ${AJE.length ? `<div class="sub" style="margin-top:10px">Tickets ajenos o ya terminados cargados: <b>${AJE.length}</b> · no cuentan en tus números</div>` : ""}</div>`;
}
function vApp() { return vApp0() + origenHtml() + cardDescuento() }
function vApp0() {
  const dias = AUD && AUD.dias ? Object.keys(AUD.dias).sort().reverse() : [];
  if (!dias.length) return `<div class="glass vacio">Todavía no hay auditorías. Cada mañana el robot compara lo que la app recomendó el día anterior con lo que pasó, y lo muestra acá.</div>` + calHtml();
  const dia = AUD_DIA && AUD.dias[AUD_DIA] ? AUD_DIA : dias[0], X = AUD.dias[dia];
  const ult = n => dias.slice(0, n).map(d => AUD.dias[d]);
  const acum = n => { const ds = ult(n); const st = {}; for (const k of Object.keys(MERC)) st[k] = sumar(ds.map(d => d.st && d.st[k])); return { d: ds.length, vieja: sumar(ds.map(d => d.sv ? d.vieja : d.simples)), simples: sumar(ds.map(d => d.sv)), top10: sumar(ds.map(d => d.sv && d.top10)), st, tk: ds.reduce((a, d) => [a[0] + d.tickets.h, a[1] + d.tickets.n], [0, 0]), cb: ds.reduce((a, d) => [a[0] + (d.comb ? d.comb.h : 0), a[1] + (d.comb ? d.comb.n : 0), a[2] + (d.comb ? d.comb.u : 0), a[3] + (d.combSueltas ? d.combSueltas.u : 0)], [0, 0, 0, 0]), te: ds.reduce((a, d) => [a[0] + (d.techo ? d.techo.h : 0), a[1] + (d.techo ? d.techo.n : 0)], [0, 0]) } };
  const S = acum(30), opt = S.simples.n ? (S.simples.esp - S.simples.h) / S.simples.n : 0;
  const fechaTxt = d => new Date(d + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
  const chips = `<div class="chips" style="margin:0 0 10px">${dias.slice(0, 10).map(d => `<button class="chip ${d === dia ? "on" : ""}" data-act="audDia" data-v="${d}">${fechaTxt(d)}</button>`).join("")}</div>`;
  const s = X.simples;
  return chips + `<article class="glass card">
   <div class="quien">🤖 ${fechaTxt(dia)}</div>
   <div class="kpis k3" style="margin-top:10px"><div class="kpi lente"><b class="${s.u >= 0 ? "pos" : "neg"}">${s.u >= 0 ? "+" : "−"}${Math.abs(Math.round(s.u * 10) / 10)}u</b><span>simples (1u c/u)</span></div><div class="kpi lente"><b>${s.n ? pct(s.h / s.n) : "–"}</b><span>salieron · prometía ${s.n ? pct(s.esp / s.n) : "–"}</span></div><div class="kpi lente"><b>${X.tickets.h}/${X.tickets.n}</b><span>tickets · techo ${X.techo ? X.techo.h + "/" + X.techo.n : "–"}</span></div></div>
   ${X.comb && X.comb.n ? `<div class="sub" style="margin-top:10px">🧩 Combinadas: <b>${X.comb.h}/${X.comb.n}</b> salieron → ${uTxt(X.comb.u)} · las mismas patas sueltas: ${uTxt(X.combSueltas.u)}</div>` : ""}
   <div class="blq"><h3>Por mercado</h3>${tablaG([filaG("<b>Todas</b>", s), filaG("Top 10", X.top10), filaG("Top 20", X.top20), ...Object.keys(MERC).map(k => filaG(MERC[k], X.st && X.st[k])), filaG('<span class="sub">Control: líneas "mala"</span>', X.mala)])}
    <div class="sub">"Prometía" es el acierto de los últimos 40 que mostraba la app; "Necesitaba" es el break-even de la cuota. Verde: salieron más de lo que necesitaban.</div></div>
   ${ABIERTO.has("aud-p") ? `<div class="blq"><h3>Top 20 simples</h3><ul class="pl" style="margin:0">${X.picks.map(e => `<li><span class="pl-n"><span class="pl-r">${e.ok === true ? "✅" : e.ok === false ? "❌" : "⚪"}</span><b>${esc(e.n)}</b> <span class="sub">(${esc(e.eq)}) ${ico(e.s)}${esc(e.sel)} @${fmtC(e.c)}</span></span><span class="sub">hizo ${e.v === "nj" ? "–" : e.v}</span></li>`).join("")}</ul></div>
   <div class="blq"><h3>Tickets</h3>${X.tickets.det.map(t => `<div class="aud-t"><div><b>${t.ok ? "✅" : "❌"} ${esc(t.pa)}</b> <span class="sub">@${fmtC(t.c)}${!t.ok && t.falta === 1 ? " · a una pata" : ""}</span></div><div class="sub">${t.patas.map(p => `${p.ok === true ? "✓" : p.ok === false ? "✗" : "–"} ${esc(p.n.split(" ").slice(-1)[0])} ${esc(p.sel)} (${p.v === "nj" ? "no jugó" : p.v})`).join(" · ")}</div></div>`).join("") || '<div class="sub">Sin tickets ese día.</div>'}</div>
   ${X.comb && X.comb.det.length ? `<div class="blq"><h3>Combinadas</h3>${X.comb.det.map(t => `<div class="aud-t"><div><b>${t.ok ? "✅" : "❌"} @${fmtC(t.c)}</b>${!t.ok && t.falta === 1 ? ' <span class="sub">· a una pata</span>' : ""}</div><div class="sub">${t.patas.map(p => `${p.ok === true ? "✓" : p.ok === false ? "✗" : "–"} ${esc(p.n.split(" ").slice(-1)[0])} (${esc(p.eq)}) ${esc(p.sel)} (${p.v === "nj" ? "no jugó" : p.v})`).join(" · ")}</div></div>`).join("")}</div>` : ""}
   ${X.techo && X.techo.det.length ? `<div class="blq"><h3>Techo</h3>${X.techo.det.map(t => `<div class="aud-t"><div><b>${t.ok ? "✅" : "❌"} ${esc(t.t || "")}</b> <span class="sub">${esc(t.pa)} @${Math.round(t.c)}${!t.ok ? ` · salieron ${t.patas.filter(p => p.ok === true).length}/${t.patas.length}` : ""}${t.av ? ` · cumplido al 60' <b>${Math.round(t.av[1] * 100)}%</b>, al 75' <b>${Math.round(t.av[2] * 100)}%</b>` : ""}</span></div></div>`).join("")}</div>` : ""}
   ${X.techitos && X.techitos.det.length ? `<div class="blq"><h3>🎯 Techitos dobles</h3>${X.techitos.det.map(t => `<div class="aud-t"><div><b>${t.ok ? "✅" : "❌"} ${esc(t.t || "")}</b> <span class="sub">${esc(t.pa)} @${Math.round(t.c)}${!t.ok ? ` · salieron ${t.patas.filter(p => p.ok === true).length}/${t.patas.length}` : ""}${t.av ? ` · cumplido al 60' <b>${Math.round(t.av[1] * 100)}%</b>, al 75' <b>${Math.round(t.av[2] * 100)}%</b>` : ""}</span></div></div>`).join("")}</div>` : ""}
   ${X.cashout && X.cashout.det.length ? `<div class="blq"><h3>🧲 Cash out</h3>${X.cashout.det.map(t => `<div class="aud-t"><div><b>${t.ok ? "✅" : "❌"} ${esc(t.t || "")}</b> <span class="sub">${esc(t.pa)} @${Math.round(t.c)}${!t.ok ? ` · salieron ${t.patas.filter(p => p.ok === true).length}/${t.patas.length}` : ""}${t.av ? ` · cumplido al 60' <b>${Math.round(t.av[1] * 100)}%</b>, al 75' <b>${Math.round(t.av[2] * 100)}%</b>` : ""}</span></div></div>`).join("")}</div>` : ""}` : ""}
   ${tog("aud-p", "Ver simples y tickets del día")}</article>
  <article class="glass card"><div class="quien">📈 ${S.d > 1 ? `Últimos ${S.d} días` : "Acumulado (1 día)"}</div>
   <div class="sub" style="margin-top:6px">${S.simples.n ? `La app prometió ${pct(S.simples.esp / S.simples.n)} y salió <b>${pct(S.simples.h / S.simples.n)}</b>: ${Math.abs(opt) < 0.02 ? "está bien calibrada." : opt > 0 ? `es optimista por ${Math.round(opt * 100)} puntos.` : `es pesimista por ${Math.round(-opt * 100)} puntos.`}` : ""} Tickets ${S.tk[0]}/${S.tk[1]} · Techo ${S.te[0]}/${S.te[1]}.${S.cb[1] ? ` Combinadas ${S.cb[0]}/${S.cb[1]} → ${uTxt(S.cb[2])} (sueltas ${uTxt(S.cb[3])}).` : ""}</div>
   ${tablaG([filaG("<b>Simples (desde el 23/12)</b>", S.simples), filaG("Top 10", S.top10), filaG("Lista anterior", S.vieja), ...Object.keys(MERC).map(k => filaG(MERC[k], S.st[k]))])}
   ${calHtml()}
   ${S.d < 7 ? `<div class="sub">Con ${S.d} día${S.d > 1 ? "s" : ""} todavía es poca muestra: a partir de 1–2 semanas los números por mercado empiezan a ser firmes.</div>` : ""}</article>`;
}
// Tus tickets según de dónde salieron: los que la app reconoce como suyos (📱), mitad app (🧩) y los que armaste vos
function origenHtml() {
  const G = { app: { t: "📱 De la app", n: 0, g: 0, ap: 0, co: 0 }, mixto: { t: "🧩 Mitad app", n: 0, g: 0, ap: 0, co: 0 }, propio: { t: "✍️ Armados por vos", n: 0, g: 0, ap: 0, co: 0 } };
  for (const r of REG) { const x = G[r.orig]; if (!x || !["ganada", "perdida", "cashout"].includes(r.estado) || !r.stake) continue;
    const st = mio(r), cob = r.estado === "perdida" ? (r.aseg && num(r.dev)) || 0 : num(r.cobro) || (r.estado === "ganada" ? paga(r, num(r.cuota)) : 0);
    x.n++; x.ap += st; x.co += cob; if (cob > st) x.g++; }
  const filas = Object.values(G).filter(x => x.n);
  if (!filas.length) return `<article class="glass card"><div class="quien">📱 De la app vs. armados por vos</div><div class="sub" style="margin-top:6px">Desde el 20/12 la app reconoce sola si un ticket salió de lo que te ofreció. Cuando se cierren los primeros marcados, acá vas a ver cuánto rinde cada grupo.</div></article>`;
  return `<article class="glass card"><div class="quien">📱 De la app vs. armados por vos</div>
   <div class="scroll"><table class="aud"><thead><tr><th></th><th class="n">Tickets</th><th class="n">Ganaron</th><th class="n">Neto</th><th class="n">ROI</th></tr></thead><tbody>${filas.map(x => `<tr><td>${x.t}</td><td class="n">${x.n}</td><td class="n">${x.g}</td><td class="n ${x.co - x.ap >= 0 ? "pos" : "neg"}">${x.co - x.ap < 0 ? "−" : "+"}${plata(Math.abs(x.co - x.ap))}</td><td class="n">${Math.round((x.co - x.ap) / x.ap * 100)}%</td></tr>`).join("")}</tbody></table></div>
   <div class="sub">Solo tickets cerrados y marcados (desde el 20/12). Con pocos tickets un solo premio grande mueve todo: mirarlo con 2–3 semanas de datos.</div></article>`;
}
/* ---------- En vivo (ESPN) ---------- */
let VIV = {}, vivoCorriendo = 0;
const infoP = pt => {
  const p = pt.mid && [D, D_HOY, ...Object.values(FUT || {})].reduce((a, Dx) => a || (Dx && Dx.partidos || []).find(q => q.id === pt.mid), null); // hoy o próximos días
  if (p) { // el vínculo de calendario (ESPN) solo vale si es de estos mismos equipos: una pata mal enlazada a otro partido traía su marcador y dejaba todo "a mano"
    const c = pt.cal && CAL && CAL.p && CAL.p.find(q => q.id === pt.cal), calOk = c && p.eq.every(q => c.e.some(e => eqParecido(q.n, e[1]) || eqParecido(q.n, e[2])));
    return { mid: p.id, liga: p.liga, ligaId: p.ligaId, hora: p.hora, eq: p.eq.map(q => q.n), ids: p.eq.map(q => q.id), espn: calOk ? pt.cal : undefined, slug: calOk ? pt.calS : undefined } }
  if (!pt.hora) return null;
  const n = pt.eqn || [], c = CAL && CAL.p && (pt.cal ? CAL.p.find(q => q.id === pt.cal) : n.length === 2 && CAL.p.find(q => Math.abs(Date.parse(q.h) - Date.parse(pt.hora)) < 3 * 3600e3 && [0, 1].every(k => eqParecido(n[k], q.e[k][1]) || eqParecido(n[k], q.e[k][2])))); // sin vínculo: por equipos y hora, para los escudos
  return { mid: pt.mid || (pt.cal ? "c" + pt.cal : undefined), liga: pt.liga, hora: pt.hora, eq: pt.eqn || [], ids: c ? c.e.map(e => "e:" + e[0]) : undefined, espn: pt.cal, slug: pt.calS };
};
const empezo = i => i && new Date(i.hora).getTime() <= Date.now() && Date.now() <= new Date(i.hora).getTime() + 150 * 60000 && !(RES[i.mid] && RES[i.mid].e);
const enJuego = i => { if (!i) return false; const t = new Date(i.hora).getTime(), n = Date.now(); return n >= t - 5 * 60000 && n <= t + 150 * 60000 && !(RES[i.mid] && RES[i.mid].e) };
const sinPidAbierta = (pt, i) => !pt.pid && pt.res == null && !pt.nulo && i && new Date(i.hora).getTime() < Date.now() && Date.now() - new Date(i.hora).getTime() < 30 * 3600e3; /* la liquido con el final de ESPN */
/* Pata de un partido que ya terminó hace rato y sigue sin resultado (p. ej. res.json ya no lo tiene): busco el final en ESPN.
   Solo una vez cada 10 minutos por partido, y hasta 3 semanas para atrás. */
const sinLiquidar = (pt, i) => pt.res == null && !pt.nulo && i && (t => Date.now() - t > 110 * 60000 && Date.now() - t < 21 * 864e5)(new Date(i.hora).getTime()) && !(VIV[i.mid] && Date.now() - (VIV[i.mid].ts || 0) < 600000);
function midsVivos() { const m = {}; REG.filter(r => r.estado === "pendiente" || r.estado === "cashout").forEach(r => r.patas.forEach(pt => { const i = infoP(pt); if (enJuego(i) || sinPidAbierta(pt, i) || sinLiquidar(pt, i)) { m[i.mid] = m[i.mid] || i; if (pt.s === "entradas") m[i.mid].sofa = true } })); return m }
async function actualizarVivo() {
  const M = midsVivos(); if ((vivoCorriendo && Date.now() - vivoCorriendo < 30000) || !Object.keys(M).length || !window.VIVO) return;
  vivoCorriendo = Date.now();
  try { await Promise.all(Object.values(M).map(async i => { try { VIV[i.mid] = await VIVO.partido(i); VIV[i.mid].ts = VIV[i.mid].ts || Date.now() } catch (e) { VIV[i.mid] = { ...(VIV[i.mid] || {}), error: e.message, ts: Date.now() } } })) }
  finally { vivoCorriendo = 0 }
  liquidar();
  try { avisaCumplidas() } catch (e) { console.warn("isla", e) }
  if (vista === "registro") rerender(); else misJugadas();
}
/* Aviso cuando un jugador cumple: comparo cómo estaba cada pata en la vuelta anterior y cómo está ahora.
   Solo se llama después de traer datos en vivo (nunca al dibujar), y la primera vuelta solo toma nota. */
let PATOK = null, GANO = {}; // GANO: tickets que se completaron recién (una vuelta de luz)
function avisaCumplidas() {
  const ant = PATOK, hoy = {}, vistos = new Set(), avisos = [];
  for (const r of REG) { if (r.estado !== "pendiente") continue;
    const sts = r.patas.map(estPata); sts.forEach((s, k) => { const c = r.id + "|" + k; hoy[c] = s.k === "ok" ? 1 : s.k === "vivo" && s.val != null && (i => i && VIV[i.mid] && VIV[i.mid].est === "in" && !VIV[i.mid].error)(infoP(r.patas[k])) ? 0 : ant ? ant[c] : undefined }); // "todavía no" solo si lo vi en vivo: sin datos no tomo nota
    if (!ant || sts.some(s => s.k === "mal")) continue; // un ticket ya caído no festeja
    const val = sts.filter(s => s.k !== "nula" && s.k !== "banco"), van = val.filter(s => s.k === "ok").length;
    sts.forEach((s, k) => { if (s.k !== "ok" || s.man || ant[r.id + "|" + k] !== 0) return; avisos.push({ r, k, s, van, tot: val.length }) }) }
  PATOK = hoy;
  // El mismo jugador puede estar en varios tickets: aviso una vez, con el que está más cerca de cobrarse
  avisos.sort((a, b) => (a.tot - a.van) - (b.tot - b.van));
  for (const { r, van, tot } of avisos) if (van === tot) GANO[r.id] = Date.now();
  for (const { r, k, s, van, tot } of avisos) { const p = r.patas[k], ub = ubicar(p), id = FB.normT(p.jug) + p.s; if (vistos.has(id) || vistos.size > 2) continue; vistos.add(id);
    const f = tot - van, ce = cuotaEf(r), pr = r.stake && ce.c ? (ce.n ? "~" : "") + plata(paga(r, ce.c)) : "", eq = p.eq || (ub ? eqDe({ p: ub.p, j: ub.j }).n : ""), que = p.s === "tarjetas" ? "amarilla" : `${s.val != null ? s.val : Math.ceil(s.nec)} ${MERC_T[p.s] || ""}`.trim();
    EFE.isla((s.rep || p.jug).split(" ").slice(-1)[0] + " cumplió", eq, f ? `${que} · ${f === 1 ? "falta 1 pata" : "faltan " + f + " patas"}${pr ? " para " + pr : ""}` : `¡Ticket completo!${pr ? " " + pr : ""}`, van, tot, () => irTicket(r.id)) }
}
function irTicket(id) { vista = "registro"; REG_TAB = "abiertas"; REG_CASA = "todas"; ABIERTO.add("r" + id); AB_IR = id; if (GANO[id]) GANO[id] = Date.now(); render(); const e = $("bt-" + id); if (e) { e.scrollIntoView({ block: "center" }); e.classList.add("mira") } }
// Con un partido en juego pregunto cada 12 s (ESPN renueva cada ~10); si no hay ninguno, cada 40
let vivoUlt = 0;
setInterval(() => { if (document.visibilityState !== "visible") return; const juega = Object.values(VIV).some(x => x && x.est === "in"); if (Date.now() - vivoUlt < (juega ? 11000 : 39000)) return; vivoUlt = Date.now(); actualizarVivo() }, 4000);
// Remates directo de bet365 cada 5 s mientras hay un partido en juego (ESPN tarda más)
let rapCorre = 0;
setInterval(async () => { if (document.visibilityState !== "visible" || rapCorre || !Object.values(VIV).some(x => x && x.est === "in")) return; rapCorre = 1;
  try { const M = midsVivos(), n = await VIVO.rapido(Object.values(M)); if (!n.length) return; for (const m of n) if (VIV[m]) VIVO.unir(VIV[m], m);
    try { avisaCumplidas() } catch (e) { console.warn("isla", e) } if (vista === "registro") rerender(); else misJugadas() } finally { rapCorre = 0 } }, 5000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { actualizarVivo(); bajarReg().then(cargarSegC) } });
// Minuto jugado desde el reloj de ESPN ("45'+1'", "HT", "Final")
const minutoDe = x => x.est === "post" ? 95 : /HT|descanso|half|entretiempo/i.test(x.reloj + (x.det || "")) ? 45 : (String(x.reloj).match(/\d+/g) || [0]).slice(0, 2).reduce((a, b) => a + +b, 0);
// Chance en vivo de una pata: lo que le falta contra su ritmo (últimos 20, con Suplente+) en el tiempo que queda
function chanceViva(pt, x, v) {
  if (v.ok) return 1;
  if (v.val == null) return null;
  if (x.est === "post") return 0;
  const mk = VIVO.mercado(x, pt, v); if (mk != null) return mk; // la cuota en vivo de bet365 sabe más que el promedio
  const ub = ubicar(pt), e = ub && A ? A.todos.find(y => y.j.id === ub.j.id && y.p.id === ub.p.id && y.s === pt.s) : null;
  let ritmo = ub && A ? FB.ritmoCal(A.todos, ub.p.id, ub.j.id, pt.s) : null; if (ritmo == null && e) ritmo = e.avg20;
  if (ritmo == null && pt.p40 != null && pt.p40 > 0 && pt.p40 < 1) { let lo = 0.01, hi = 15; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (FB.poisMas(m, v.nec - 1) < pt.p40) lo = m; else hi = m } ritmo = lo } /* sin ritmo guardado: lo saco de su % previo */
  if (ritmo == null) return null;
  return FB.chanceVivo(pt.s, ritmo, v.val, v.nec - v.val, minutoDe(x));
}
// Vista cerrada en vivo: una fila por pata, ordenadas por chance (como en la app de NBA)
function vivoCompacto(r) {
  const filas = [];
  r.patas.forEach(pt => { const i = infoP(pt), x = i && enJuego(i) && VIV[i.mid]; if (!x || x.sin || x.est === "pre") return; const v = VIVO.pata(x, pt); filas.push({ pt, i, x, v, c: v.noJuega ? null : chanceViva(pt, x, v) }) });
  if (!filas.length) return "";
  filas.sort((a, b) => (!!a.v.noJuega - !!b.v.noJuega) || (b.v.ok - a.v.ok) || ((b.c ?? -1) - (a.c ?? -1)));
  const cs = filas.filter(f => !f.v.noJuega).map(f => f.c), todas = cs.every(c => c != null) ? cs.reduce((a, c) => a * c, 1) : null, ok = filas.filter(f => f.v.ok).length;
  const corto = n => String(n || "").replace(/^(FC|CF|SSC|SK|AFC|RB)\s+/i, "").slice(0, 3).toUpperCase();
  return `<div class="lv"><div class="lv-cab"><span><span class="punto"></span>En vivo${VIVO.rapidoOk() ? " ⚡" : ""} · <b>${ok}/${filas.filter(f => !f.v.noJuega).length}</b> salieron</span>${todas != null ? `<span>Ticket <b>${pct(todas)}</b></span>` : ""}</div>
   ${filas.map(({ pt, i, x, v, c }) => { const k = v.ok ? "ok" : c != null && c < 0.15 ? "mal" : c != null && c >= 0.5 ? "bien" : "";
     return `<div class="lv-f ${k}"><i class="lv-fill" style="width:${v.val != null ? Math.min(100, Math.round(v.val / v.nec * 100)) : 0}%"></i>
      <span class="lv-n"><b>${esc(pt.jug.split(" ").slice(-1)[0])}</b> <span class="sub">${ico(pt.s)}${pt.s === "tarjetas" ? "tarjeta" : pt.L + 0.5 + "+"}</span></span>
      <span class="lv-m sub">${corto(i.eq[0])} ${esc(x.gl)}-${esc(x.gv)} ${corto(i.eq[1])} · ${esc(x.est === "post" ? "Final" : x.reloj)}</span>
      <span class="lv-v">${v.val != null ? v.val : "–"}/${v.nec}</span>
      <span class="lv-p">${v.noJuega ? "banco" : v.ok ? "✓" : c != null ? pct(c) : "–"}</span></div>` }).join("")}</div>`;
}
function vivoHtml(r) {
  const grupos = {};
  r.patas.forEach(pt => { const i = infoP(pt); if (enJuego(i) && VIV[i.mid]) (grupos[i.mid] = grupos[i.mid] || { i, ps: [] }).ps.push(pt) });
  const abierto = ABIERTO.has("r" + r.id);
  if (!abierto) return vivoCompacto(r);
  return Object.values(grupos).map(({ i, ps }) => { const x = VIV[i.mid];
    const enVivo = !x.sin && x.est !== "pre", reloj = x.est === "post" ? "Final" : x.reloj;
    if (!abierto && enVivo) { const vs = ps.map(pt => VIVO.pata(x, pt)), ok = vs.filter(v => v.ok).length;
      return `<div class="vivo"><div class="vivo-cab"><span>🔴 ${esc(i.eq[0])} ${esc(x.gl)}-${esc(x.gv)} ${esc(i.eq[1])}</span><span class="rel">${esc(reloj)}</span></div><div class="sub" style="margin-top:4px">${vs.map((v, k) => `${v.ok ? "✅" : "⏳"} ${esc(ps[k].jug.split(" ").slice(-1)[0])} ${v.val != null ? v.val + "/" + v.nec : "–/" + v.nec}`).join(" · ")} · <b>${ok}/${ps.length}</b></div></div>` }
    // Desplegado: como el ticket de Betano (partido con escudos y marcador; patas en línea de tiempo con su contador)
    const cab = `<div class="vm"><div class="vm-eq"><span>${escudoId(i.ids && i.ids[0], "m")}${esc(i.eq[0])}</span><span>${escudoId(i.ids && i.ids[1], "m")}${esc(i.eq[1])}</span></div>
      ${enVivo ? `<div class="vm-min"><span class="rayo" aria-hidden="true">⚡</span><span data-nk="ht${r.id}-${i.mid}">${esc(reloj)}</span></div><div class="vm-gol"><b data-nk="hl${r.id}-${i.mid}">${esc(x.gl)}</b><b data-nk="hv${r.id}-${i.mid}">${esc(x.gv)}</b></div>` : `<div class="vm-min sub">${x.sin ? "sin datos en vivo" : "por empezar"}</div>`}</div>`;
    const patas = !enVivo ? "" : `<ol class="vl">${ps.map(pt => { const v = VIVO.pata(x, pt), k = r.patas.indexOf(pt);
      const umbral = pt.s === "tarjetas" ? "Tarjeta" : (pt.L + 0.5) + "+", merc = (FB.NOMBRE[pt.s] || pt.sel).replace(/ \(.*\)/, "");
      const cnt = v.val != null ? `<div class="vl-c"><span>${ico(pt.s)}<b data-nk="hp${r.id}-${k}">${v.val}</b></span><i class="vl-b"><i style="width:${Math.min(100, Math.round(v.val / v.nec * 100))}%"></i></i></div>` : `<div class="vl-c"><span>${ico(pt.s)}<b>–</b></span></div>`;
      const paso = (v.man || v.sin) ? `<span class="paso"><button class="btn s" data-act="man" data-r="${r.id}" data-i="${k}" data-d="-1" aria-label="Restar">−</button><button class="btn s" data-act="man" data-r="${r.id}" data-i="${k}" data-d="1" aria-label="Sumar">+</button></span>` : "";
      const nota = v.sale ? `🔁 Salió${v.rep ? ": suma lo de " + esc(v.rep) : ""}` : v.noJuega ? "No está jugando" : v.sin ? "Sin dato en vivo: cargalo mirando la casa" : v.man ? "Cargado a mano" : "";
      return `<li class="${v.ok ? "ok" : ""}"><div class="vl-t"><b>${umbral}</b>${v.ok ? '<span class="tilde" aria-label="Salió">✓</span>' : ""}${ICO_SUP}</div>
        <div class="vl-f"><div class="vl-n">${esc(pt.jug)} ${esc(merc)}</div>${cnt}</div>${nota || paso ? `<div class="vl-x sub">${nota}${paso}</div>` : ""}</li>` }).join("")}</ol>`;
    const pie = x.est === "in" ? `<div class="vm-pie"><button class="btn s" data-act="calcReg" data-r="${r.id}" data-m="${i.mid}">🧮 Cash out</button><button class="btn s" data-act="vivoYa" aria-label="Actualizar en vivo">↻</button><span class="sub">${x.soloSofa ? "Sofascore" : "ESPN"} · ${Date.now() - x.ts < 90000 ? "recién" : hace(x.ts)}</span></div>` : "";
    return `<div class="vivo vx">${cab}${patas}${pie}</div>` }).join("");
}
// Marca solas las patas registradas cuando su partido terminó (salvo las que marcaste a mano)
function liquidar() {
  const ids = FBR.liquidar(REG, RES, p => { const k = p.mid || (p.cal && "c" + p.cal); return k && VIV[k] }, window.VIVO);
  if (ids.size) lsw("fb2_reg", REG); // el robot hace lo mismo en la nube cada 10 min: no hace falta subirlo
}
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  const ahora = Date.now();
  if (REG.some(r => r.patas.some(p => p.res == null && !p.nulo && p.mid && D && D.partidos && (pp => !pp || ahora - new Date(pp.hora).getTime() > 100 * 60000)(D.partidos.find(q => q.id === p.mid))))) cargarRES(true);
}, 300000);
async function cargarXI(redibujar) {
  if (!CFG.gist) return false;
  try {
    const G = "https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/";
    const [r, ig] = await Promise.all([fetch(G + "xi.json?t=" + Date.now(), { cache: "no-store" }), fetch(G + "xi-ig.json?t=" + Date.now(), { cache: "no-store" }).then(q => q.ok ? q.json() : {}).catch(() => ({}))]); // xi-ig: la foto oficial del club, suele salir antes
    if (!r.ok) return false;
    const x = FB.unirXI(await r.json(), ig);
    const cambio = JSON.stringify(x) !== JSON.stringify(XIS);
    XIS = x || {}; lsw("fb_xi", XIS);
    if (cambio && redibujar) rerender();
    return cambio;
  } catch (e) { return false }
}
// Mientras haya partidos por empezar (o recién empezados) y la app esté a la vista, revisa cada minuto
setInterval(() => {
  if (document.visibilityState !== "visible" || !D || !D.partidos) return;
  const ahora = Date.now();
  if (D.partidos.some(p => { const t = new Date(p.hora).getTime(); return t - ahora < 100 * 60000 && ahora - t < 15 * 60000 })) cargarXI(true);
}, 60000);
function proxRobot() { const n = new Date(); for (const [h, m] of [[8, 40], [11, 40], [13, 40], [15, 40], [17, 40], [20, 40]]) { const d = new Date(n); d.setHours(h, m, 0, 0); if (d > n) return ("0" + h).slice(-2) + ":" + m } return "mañana 08:40" }

/* ---------- Helpers ---------- */
const enLiga = p => !liga || String(p.ligaId) === liga;
const pend = p => !soloPend || new Date(p.hora).getTime() > Date.now() - 10 * 60000;
const okP = p => enLiga(p) && pend(p);
const eqDe = e => e.p.eq[e.j.eq], rivDe = e => e.p.eq[1 - e.j.eq];
const fmtC = c => COMUN.cuotaTxt(c, "–");
const claseB = c => `<span class="badge c-${c}">${CLASE[c]}</span>`;
const edgeTxt = e => e.edge == null ? '<span class="sub">sin cuota</span>' : `<b class="${e.edge > 0.03 ? "pos" : e.edge < -0.03 ? "neg" : ""}">${pts(e.edge)}</b>`;
const wTxt = w => w ? `${w.h}/${w.n} <span class="sub">${pct(w.pct)}</span>` : "–";
const linkCasa = p => p.casas && p.casas.b365 && p.casas.b365.u && p.casas.b365.e === "ok" ? `<a href="${esc(p.casas.b365.u)}" target="_blank" rel="noopener">Abrir en bet365</a>` : "";
const serieHtml = e => `<div class="serie" aria-label="Últimos ${e.ult10.length}, del más nuevo al más viejo">${e.ult10.map(x => `<i class="${x > e.L ? "si" : "no"}">${x}</i>`).join("")}</div>`;
const tagsLec = (lec, e) => lec && lec.tags.length ? lec.tags.map(t => `<div class="lec"><span aria-hidden="true">🧭</span><span>${esc(t.txt)}${e && e.alineada ? ' <b class="ok">· esta pata va a favor</b>' : ""}</span></div>`).join("") : "";
const xiChip = (p, j) => { const x = FB.xiEstado(p, j); return `<span class="xi xi-${x.k}">${esc(x.txt)}</span>` };
// Escudos: FotMob para los partidos de LudoProps; ESPN ("e:123") para los que solo están en el calendario
const LOGO = id => String(id).startsWith("e:") ? `https://a.espncdn.com/i/teamlogos/soccer/500/${String(id).slice(2)}.png` : `https://images.fotmob.com/image_resources/logo/teamlogo/${id}.png`;
const escudo = (eq, c) => eq && eq.id ? `<img class="escudo ${c || ""}" src="${LOGO(eq.id)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
const escudoId = (id, c) => id ? escudo({ id }, c) : "";
const vsHtml = p => `<span class="vsx"><span>${escudo(p.eq[0], "g")}${esc(p.eq[0].n)}</span><span class="sub">vs</span><span>${escudo(p.eq[1], "g")}${esc(p.eq[1].n)}</span></span>`;
const ABIERTO = new Set(); // tarjetas desplegadas (como en Betano: cerradas por defecto)
const tog = (k, txt) => `<button class="tog ${ABIERTO.has(k) ? "on" : ""}" data-act="tog" data-k="${esc(k)}" aria-expanded="${ABIERTO.has(k)}">${ABIERTO.has(k) ? "Ocultar" : (txt || "Ver análisis")} <i aria-hidden="true">⌄</i></button>`;
// Botón de Betano: el ticket armado si el robot lo reservó; si no, el partido (cuando todas las patas son del mismo)
function btnBetano(patas, id) {
  const bk = bkDe(patas);
  if (bk) return `<a class="btn betano" href="${esc(bk.u)}" target="_blank" rel="noopener">Abrir en Betano${bk.c ? " · " + fmtC(bk.c) : ""}</a>`;
  const k = FB.claveBk(patas), x = BK2[k];
  if (id && patas.length > 1 && patas.every(e => e.betano)) {
    if (PEND[k]) return `<button class="btn s" disabled>⏳ Armando en Betano…</button>`;
    return `<button class="btn s betano-o" data-act="armarBk" data-id="${id}">🔗 Armar en Betano</button>${x && x.err ? `<span class="sub">${esc(x.err)}</span>` : ""}`;
  }
  const con = patas.filter(e => e.betano), sin = patas.filter(e => !e.betano), ape = xs => xs.map(e => esc(e.j.n.split(" ").slice(-1)[0]) + (e.s === "tarjetas" ? " tarjeta" : " " + (e.L + 0.5) + "+")).join(", ");
  if (id && patas.length > 1 && con.length && sin.length) { /* armo lo que se puede y te digo qué sumar a mano */
    const bp = bkDe(con), kp = FB.claveBk(con), xp = BK2[kp];
    const nota = `<span class="sub bk-nota">Sumalas a mano en Betano: ${ape(sin)}</span>`;
    if (bp) return `<a class="btn betano" href="${esc(bp.u)}" target="_blank" rel="noopener">Abrir en Betano · ${con.length} de ${patas.length}</a>${nota}`;
    if (PEND[kp]) return `<button class="btn s" disabled>⏳ Armando en Betano…</button>`;
    return `<button class="btn s betano-o" data-act="armarBk" data-id="${id}" data-parcial="1">🔗 Armar en Betano ${con.length} de ${patas.length}</button>${xp && xp.err ? `<span class="sub">${esc(xp.err)}</span>` : nota}`;
  }
  const ps = [...new Set(patas.map(e => e.p))], u = ps.length === 1 && ps[0].casas && ps[0].casas.betano && ps[0].casas.betano.u;
  return u ? `<a class="btn s" href="${esc(u)}" target="_blank" rel="noopener">Betano ↗ <span class="sub">partido</span></a>` : "";
}
// Comparación de precios: bet365 contra Betano (su Crear Apuesta si está armado, o las patas multiplicadas)
function casasHtml(patas) {
  const bk = bkDe(patas), todas = k => patas.every(e => e[k]) ? patas.reduce((a, e) => a * e[k], 1) : null;
  const b = todas("b365"), bt = bk && bk.c ? bk.c : todas("betano"), sinBt = patas.filter(e => !e.betano);
  if (!b && !bt) { const f365 = patas.filter(e => !e.b365), fbt = patas.filter(e => !e.betano), ap = xs => xs.map(e => esc(e.j.n.split(" ").slice(-1)[0])).join(", ");
    if (patas.length < 2 || (f365.length === patas.length && fbt.length === patas.length)) return "";
    return `<div class="casas"><span class="ca">bet365 <b>–</b></span><span class="ca bt">Betano <b>–</b></span><span class="sub">Ninguna casa tiene todas en los datos: bet365 no ofrece ${ap(f365)}${fbt.every(e => e.s === "tarjetas") ? `; de Betano no me llega la cuota de tarjetas (${ap(fbt)}), aunque en Betano sí están` : `; a Betano le falta ${ap(fbt)}`}</span></div>` }
  const mejor = b && bt ? (bt > b * 1.005 ? "bt" : b > bt * 1.005 ? "b" : "=") : null;
  const dif = b && bt ? Math.round(Math.abs(bt / b - 1) * 100) : 0;
  return `<div class="casas"><span class="ca ${mejor === "b" ? "on" : ""}">bet365 <b>${b ? fmtC(b) : "–"}</b></span><span class="ca bt ${mejor === "bt" ? "on" : ""}">Betano <b>${bt ? fmtC(bt) : "–"}</b>${bk && bk.c && patas.length > 1 ? ' <span class="sub">armado</span>' : ""}</span>
   <span class="sub">${mejor === "bt" ? `Betano paga ${dif}% más` : mejor === "b" ? `bet365 paga ${dif}% más` : mejor === "=" ? "pagan lo mismo" : sinBt.length && !bk ? `Betano no ofrece ${sinBt.length === patas.length ? "esta línea" : sinBt.map(e => e.j.n.split(" ").slice(-1)[0]).join(", ")}` : ""}</span></div>`;
}
function miniAcc(id, patas) {
  return `${marcaReg(patas)}${casasHtml(patas)}<div class="mini">${btnBetano(patas, id)}<button class="btn s" data-act="copiar" data-id="${id}">📋 Copiar patas</button></div>`;
}

// Íconos propios por mercado (dibujos simples, en el color del texto)
const SVG = b => `<svg class="mi" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const ICONO = {
  remates: SVG('<circle cx="16" cy="12" r="5"/><path d="M16 7l1.6 3.2-1.6 2.3-1.6-2.3zM2 9h6M3 12h5M2 15h6"/>'),
  al_arco: SVG('<path d="M3 19V6h18v13"/><path d="M3 10h18M8 6v13M16 6v13" stroke-width="1" opacity=".55"/><circle cx="12" cy="15" r="3" fill="currentColor" stroke="none"/>'),
  recibidas: SVG('<path d="M3 14a4.5 4.5 0 0 0 8.6 1.9L17 14v-3.5H8.4A4.5 4.5 0 0 0 3 14z"/><circle cx="7.5" cy="14.3" r="1.2"/><path d="M21 3l-6 6M15 5v4h4" stroke-width="2.2"/>'),
  faltas: SVG('<path d="M3 14a4.5 4.5 0 0 0 8.6 1.9L17 14v-3.5H8.4A4.5 4.5 0 0 0 3 14z"/><circle cx="7.5" cy="14.3" r="1.2"/><path d="M15 9l6-6M17 3h4v4" stroke-width="2.2"/>'),
  entradas: SVG('<circle cx="6" cy="7" r="2"/><path d="M7 10l3.5 4.5H16M10.5 14.5L7 18M3 21h18" /><circle cx="19" cy="17" r="2.3"/>'),
  atajadas: SVG('<path d="M7 21v-5L4.5 12a1.6 1.6 0 0 1 2.7-1.7L9 13V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-3 5.2V21z"/>'),
  tarjetas: '<svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="11" height="17" rx="2" transform="rotate(10 12 12)" fill="#f5c518" stroke="rgba(0,0,0,.25)"/></svg>'
};
const ICO_SUP = '<svg class="mi sup" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12l-3-3M20 15H8l3 3"/></svg>';
const ico = s => ICONO[s] || "";
const selI = (s, L) => `<span class="mk">${ico(s)}${esc(sel(s, L))}</span>`;
const ID = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function cuotaInput(e) {
  const k = FB.clave(e.p, e.j, e.s, e.L);
  if (e.cuota && e.fuente !== "tuya") return `<div class="cuota"><b>${fmtC(e.cuota)}</b><div class="sub">${e.fuente === "Betano" ? "Betano" + (e.b365 ? " · bet365 " + fmtC(e.b365) : "") : "bet365" + (e.betano ? " · Betano " + fmtC(e.betano) : "")}</div></div>`;
  return `<div class="cuota"><label for="c-${esc(k)}">${e.fuente === "tuya" ? "Tu cuota" : "Cuota bet365"}</label><br><input class="miC" id="c-${esc(k)}" data-k="${esc(k)}" inputmode="decimal" placeholder="ej. 2,50" value="${e.fuente === "tuya" ? e.cuota : ""}"></div>`;
}
const escalon = x => x.s === "tarjetas" ? "Tarjeta" : (x.L + 0.5) + "+";
function escalera(e) {
  return `<div class="esc" aria-label="Escalera de líneas">${e.escalera.map(x => `<div class="lente ${x === e ? "yo" : ""}"><b>${escalon(x)}${x.mejorEscalon ? " ★" : ""}</b>${pct(x.hit)}<br><span class="sub">${x.cuota ? "@" + fmtC(x.cuota) : "sin cuota"}</span><br>${x.cuota ? `<span class="${x.edge > 0.03 ? "pos" : x.edge < -0.03 ? "neg" : "sub"}">${pts(x.edge)}</span>` : `<span class="sub">valor ≥ ${x.desde ? fmtC(x.desde) : "–"}</span>`}</div>`).join("")}</div>`;
}
// Los dos números: de titular (el que usa la app para el valor) y con los que entró desde el banco. Con menos de 10 de titular, solo el segundo
const acT = e => e.WT ? `de titular ${e.WT.h}/${e.WT.n} (${pct(e.WT.pct)}), todos ${pct(e.W[40].pct)}` : `últ. 40 ${e.W[40].h}/${e.W[40].n} (${pct(e.W[40].pct)}), con pocos de titular`;
function ventanas(e) {
  const celda = w => w && w.n ? `<div class="vc"><b>${w.h}/${w.n}</b><small>${pct(w.pct)}</small><span class="bar ${e.be && w.pct < e.be ? "baja" : ""}"><i style="width:${Math.round(w.pct * 100)}%"></i></span></div>` : `<div class="vc sub">–</div>`;
  const fila = (nom, W) => `<div class="vr">${nom}</div>${[10, 20, 40, 0].map(n => celda(W ? W[n] : null)).join("")}`;
  return `<div class="vent" role="table" aria-label="Acierto por ventana"><div></div>${["Últ. 10", "Últ. 20", "Últ. 40", "Total"].map(t => `<div class="vh">${t}</div>`).join("")}
   ${e.WT ? `<div class="vr"><b>De titular</b></div><div class="vc sub" style="grid-column:span 2;text-align:left">solo cuando arrancó</div>${celda(e.WT)}<div class="vc sub">–</div>` : ""}${fila("Con Suplente+", e.W)}${fila("Sin Suplente+", e.WV)}<div class="vr">${e.sedeTxt === "de local" ? "De local" : "De visitante"}</div>${celda(e.sede)}<div class="vc sub" style="grid-column:span 3;text-align:left">últimos ${e.sede.n} en esta sede</div></div>`;
}
// Puntaje como anillo (0–100)
function anillo(v, titulo, nom) {
  if (v == null) return "";
  if (PV(3)) return `<div class="orbe ${nom ? "" : v >= 70 ? "alto" : v >= 40 ? "medio" : "bajo-n"}" style="--n:${v}" title="${esc(titulo || "")}" role="img" aria-label="${nom ? nom + " " + v + "%" : "Puntaje " + v + " de 100"}"><span class="orbe-v"><i></i></span><b>${v}${nom ? "<em>%</em>" : ""}</b><small>${nom || "puntaje"}</small></div>`;
  const c = 2 * Math.PI * 22, col = v >= 70 ? "var(--g)" : v >= 40 ? "var(--o)" : "var(--mu)";
  return `<div class="anillo" title="${esc(titulo || "")}" aria-label="${nom ? nom + " " + v + "%" : "Puntaje " + v + " de 100"}"><div class="aro"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" class="pista"/><circle cx="26" cy="26" r="22" stroke="${col}" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 26 26)"/></svg><span>${v}${nom ? "<i>%</i>" : ""}</span></div><small>${nom || "puntaje"}</small></div>`;
}
const porQue = e => e.vale ? `Chance ${pct(e.vale.pr)}: sale de su ritmo como titular, lo que deja rematar ${rivDe(e).n} y la cuota de bet365. A @${fmtC(e.vale.c)}, de cada $100 volverían $${Math.round(100 * e.vale.v)} en promedio. Conviene desde @${fmtC(1 / e.vale.pr)}.` : e.pj ? `Puntaje ${e.pj.v}: Kelly con piso de acierto ${pct(e.pj.pl)} a cuota ${fmtC(e.cuota)} = ${r2(e.pj.k)} · confianza ×${r2(e.pj.conf)}${e.pj.f.length > 1 ? " (" + e.pj.f.slice(1).map(x => x[1]).join(", ") + ")" : ""}` : "";
const ayuda = (resumen, detalle) => `<div class="intro"><span class="sub">${resumen}</span>${detalle ? ` <details class="ayuda"><summary>ⓘ Cómo se lee</summary><div class="sub">${detalle}</div></details>` : ""}</div>`;
const ORDEN = { picks: [["mejor", "Más valor"], ["prob", "Más probables"], ["cuota", "Más cuota"], ["hora", "Por horario"]], tickets: [["mejor", "Mejores"], ["prob", "Más probables"], ["cuota", "Más cuota"], ["hora", "Por horario"]] };
let ORD = ls("fb2_orden", { picks: "mejor", tickets: "mejor" }), LIM = { picks: 20, tickets: 12 };
function barra(v, titulo, n, total) {
  return `<div class="barra"><div class="b-t"><b>${titulo}</b> <span class="sub">${n === total ? total : n + " de " + total}</span></div>
   <div class="b-a"><button class="lnk" data-act="todas" data-v="${v}">${ABIERTO.size ? "Contraer" : "Expandir"}</button>${ORDEN[v] ? `<select data-orden="${v}" aria-label="Ordenar">${ORDEN[v].map(([k, t]) => `<option value="${k}" ${ORD[v] === k ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}</div></div>`;
}
function ordenar(lista, v) {
  const o = ORD[v] || "mejor", L = lista.slice(), h = x => new Date(x.p.hora).getTime();
  const f = { mejor: (a, b) => (b.vale ? b.vale.v : 0) - (a.vale ? a.vale.v : 0) || (b.pj ? b.pj.v : -1) - (a.pj ? a.pj.v : -1) || (b.edge || 0) - (a.edge || 0), edge: (a, b) => (b.edge || 0) - (a.edge || 0), prob: (a, b) => (b.prob || (b.vale && b.vale.pr) || b.hit) - (a.prob || (a.vale && a.vale.pr) || a.hit), cuota: (a, b) => b.cuota - a.cuota, hora: (a, b) => h(a) - h(b) || (b.pj ? b.pj.v : 0) - (a.pj ? a.pj.v : 0) }[o];
  return L.sort(f);
}
let BK2 = ls("fb_bk2", {});
const bkDe = patas => { const k = FB.claveBk(patas), a = D && D.bk && D.bk[k], b = BK2[k]; return a || (b && b.u ? b : null) };
// Pedido a demanda: el robot arma el ticket en Betano en ~1 minuto (workflow futbol-betano.yml)
const PEND = {};
async function cargarBK2() {
  if (!CFG.gist) return;
  try { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/bk.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) { BK2 = await r.json(); lsw("fb_bk2", BK2) } } catch (e) { COMUN.anota("cargarBK2", e) }
}
async function armarBetano(id, b) {
  const o0 = OBJ[id]; if (!o0) return;
  const o = b.dataset.parcial ? { ...o0, patas: o0.patas.filter(e => e.betano) } : o0; /* solo las patas que tienen código de Betano */
  const tok = ls("ghTok", "");
  if (!tok) { b.outerHTML = '<span class="sub">Para armar links a demanda pegá el token de GitHub con el botón 🤖 de arriba (una sola vez).</span>'; return }
  const k = FB.claveBk(o.patas), patas = o.patas.map(e => [e.p.id, e.j.id, e.s, e.L].join("|")).join(",");
  b.disabled = true; b.textContent = "⏳ Armando en Betano…";
  try {
    const r = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol-betano.yml/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { patas } }) });
    if (!r.ok) throw new Error(r.status == 401 || r.status == 403 ? "GitHub rechazó el token" : "error " + r.status);
    PEND[k] = Date.now();
    const t = setInterval(async () => {
      await cargarBK2(); const x = BK2[k];
      if (x && x.ts > PEND[k] - 5000) { clearInterval(t); delete PEND[k]; rerender(); }
      else if (Date.now() - PEND[k] > 5 * 60000) { clearInterval(t); delete PEND[k]; BK2[k] = { err: "El robot tardó demasiado: probá de nuevo.", ts: Date.now() }; rerender(); }
    }, 15000);
  } catch (e) { b.disabled = false; b.textContent = "🔗 Armar en Betano"; b.insertAdjacentHTML("afterend", `<span class="sub"> No pude: ${esc(e.message)}</span>`) }
}
function textoPatas(patas) {
  const p = patas[0].p, N = { remates: "Remates", al_arco: "Remates al arco", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas", tarjetas: "Tarjeta", atajadas: "Atajadas" };
  const multi = new Set(patas.map(e => e.p.id)).size > 1;
  const L = multi ? ["Combinada (patas de distintos partidos):"] : [`${partidoTxt(p)} · ${hora(p.hora)} (${p.liga})`, patas.length > 1 ? "Crear Apuesta en bet365:" : "Simple en bet365:"];
  patas.forEach(e => L.push(`• ${e.j.n} (${eqDe(e).n}) — ${N[e.s]}${e.s === "tarjetas" ? "" : ": " + (e.L + 0.5) + " o más"}${e.cuota ? " @" + fmtC(e.cuota) : ""}${multi ? " · " + partidoTxt(e.p) + " " + hora(e.p.hora) : ""}`));
  if (patas.length > 1 && patas.every(e => e.cuota)) L.push(`Cuotas sueltas multiplicadas: ${fmtC(patas.reduce((a, e) => a * e.cuota, 1))}`);
  return L.join("\n");
}
const CASAS = ["Betano", "bet365", "Stake", "Otra"];
// Cuota sugerida según la casa: Betano = cuota de su Crear Apuesta; bet365 = la del Crear Apuesta que cargaste o las sueltas multiplicadas
function cuotaCasa(id, casa) {
  const o = OBJ[id]; if (!o) return "";
  if (casa === "Betano") { const bk = bkDe(o.patas); return bk && bk.c ? fmtC(bk.c) : "" }
  if (casa === "bet365") { const ca = o.t ? CA[o.patas.map(e => e.j.id + "|" + e.s + "|" + e.L).join(",")] : null; return ca ? fmtC(ca) : o.cuota ? fmtC(o.cuota) : "" }
  return "";
}
// Gráfico del jugador al estilo StatsHub: últimos 10 partidos, línea, minutos y lo que sumó su reemplazo (Suplente+)
function graficoJug(e) {
  const t = e.j._s && e.j._s[e.s]; if (!t) return "";
  const v = e.j._v && e.j._v[e.s], mi = e.j._min || [], ti = e.j._ti || [], loc = (e.p.eq[e.j.eq] || {})._loc || "", L = e.L;
  const idx = t.map((x, i) => x == null ? -1 : i).filter(i => i >= 0), u = idx.slice(0, 10); if (!u.length) return "";
  const W = 336, H = 132, top = 18, base = 104, bw = W / 10 - 6, mx = Math.max(L + 1.5, ...u.map(i => t[i]), 1), y = x => base - (x / mx) * (base - top);
  const barras = u.map((i, k) => { const x = 3 + k * (W / 10), val = t[i], sub = v && v[i] != null && val > v[i] ? val - v[i] : 0, ok = val > L, h = Math.max(base - y(val), 3);
    return `<rect x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="4" fill="${ok ? "var(--g)" : "#e5484d"}" opacity="${val ? 1 : .35}"/>
      <text x="${x + bw / 2}" y="${val ? base - 4 : base - 6}" text-anchor="middle" class="gv" ${val ? "" : 'style="fill:var(--mu)"'}>${val}</text>
      ${sub ? `<rect x="${x + bw / 2 - 11}" y="${base - h - 16}" width="22" height="13" rx="4" fill="#2bb5a5"/><text x="${x + bw / 2}" y="${base - h - 6}" text-anchor="middle" class="gs">+${sub}</text>` : ""}
      <text x="${x + bw / 2}" y="${base + 13}" text-anchor="middle" class="gl">${ti[i] === false ? "SUP" : "TIT"}</text><text x="${x + bw / 2}" y="${base + 25}" text-anchor="middle" class="gl">${loc[i] === "1" ? "L" : loc[i] === "0" ? "V" : ""}${mi[i] != null ? " " + mi[i] + "'" : ""}</text>` }).join("");
  const pts = u.map((i, k) => mi[i] != null ? `${3 + k * (W / 10) + bw / 2},${base - (Math.min(mi[i], 90) / 90) * (base - top)}` : null).filter(Boolean).join(" ");
  const ven = n => { const w = idx.slice(0, n), h = w.filter(i => t[i] > L).length; return [h, w.length] };
  const chip = (n, lab) => { const [h, m] = ven(n); if (!m) return ""; const p = h / m; return `<span class="gc ${p >= .5 ? "pos" : "neg"}"><i>${lab}</i><b>${h}/${m}</b><em>${Math.round(p * 100)}%</em></span>` };
  const sm = u.reduce((a, i) => a + t[i], 0), smin = u.reduce((a, i) => a + (mi[i] || 0), 0);
  return `<div class="graf"><div class="g-st"><span>Prom. <b>${r1(sm / u.length)}</b></span><span>P90 <b>${smin ? r1(sm / smin * 90) : "–"}</b></span><span>Min. <b>${smin ? Math.round(smin / u.length) : "–"}'</b></span><span class="sub">más nuevo a la izquierda</span></div>
    <svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Últimos ${u.length} partidos de ${esc(e.j.n)} en ${esc(FB.CORTO[e.s])}">
      ${barras}<line x1="0" x2="${W}" y1="${y(L)}" y2="${y(L)}" stroke="#f5a623" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - 2}" y="${y(L) - 3}" text-anchor="end" class="gl" style="fill:#f5a623">${L}</text>
      ${pts.includes(" ") ? `<polyline points="${pts}" fill="none" stroke="#3b82f6" stroke-width="1.6" opacity=".8"/>` : ""}</svg>
    <div class="g-ch">${chip(5, "L5")}${chip(10, "L10")}${chip(20, "L20")}${chip(40, "L40")}</div>
    <div class="sub g-ley"><i style="background:#f5a623"></i>línea <i style="background:#3b82f6"></i>minutos <i style="background:#2bb5a5"></i>de ese total, lo que hizo su reemplazo</div></div>`;
}
const grafDet = e => `<details class="g-d"><summary>📊 Gráfico</summary>${graficoJug(e)}</details>`;
// Lo ya registrado va abajo y contenido; tocás y se abre entero
// Grupos por horario (Valor, Combis, Techo): cada grupo se contrae; por defecto abierto solo el próximo horario
let GRP = {};
function porHorario(items, patasDe, fn, sec) {
  const t0 = x => Math.min(...patasDe(x).map(e => new Date(e.p.hora).getTime())), gs = new Map();
  for (const x of [...items].sort((a, b) => t0(a) - t0(b))) { const h = hora(new Date(t0(x)).toISOString()); if (!gs.has(h)) gs.set(h, []); gs.get(h).push(x) }
  /* dentro de cada horario queda el orden de la app (los mejores primero) */
  for (const [h, xs] of gs) xs.sort((a, b) => items.indexOf(a) - items.indexOf(b));
  if (!gs.size) return "";
  let i = 0;
  return [...gs].map(([h, xs]) => { const k = sec + "|" + h, ab = GRP[k] ?? i++ === 0;
    return `<button class="grp ${ab ? "on" : ""}" data-act="grp" data-k="${esc(k)}" aria-expanded="${ab}"><b>${esc(h)}</b><span class="sub">${xs.length} ${xs.length === 1 ? "ticket" : "tickets"} · ${esc([...new Set(xs.flatMap(x => patasDe(x).map(e => partidoTxt(e.p))))].slice(0, 2).join(" · "))}${new Set(xs.flatMap(x => patasDe(x).map(e => e.p.id))).size > 2 ? "…" : ""}</span><i aria-hidden="true">⌄</i></button>${ab ? '<div class="grid">' + xs.map(fn).join("") + "</div>" : ""}` }).join("");
}
function listaReg(items, patasDe, fn0, tit, sec) {
  const fn = x => fn0(x).replace(/(<article[^>]*>)/, "$1" + estadoXI(patasDe(x))); // XI y "Nuevo" arriba de todo
  const yaReg = x => { const r = regDe(patasDe(x)); return r && (r.r || r.n === r.de) ? r : null };
  const no = items.filter(x => !yaReg(x)), si = items.filter(x => yaReg(x));
  const comp = x => { const ps = patasDe(x), k = "R|" + ps.map(e => clavePata(e.j.id, e.p.id, e.s, e.L)).join(","), r = yaReg(x);
    if (ABIERTO.has(k)) return fn(x).replace("</article>", `${tog(k)}</article>`);
    return `<article class="glass card reg-c"><button data-act="tog" data-k="${esc(k)}"><span class="rc-i">✅</span><span class="rc-t"><b>${esc(tit(x))}</b><span class="sub">${esc(ps.map(e => e.j.n.split(" ").slice(-1)[0] + " " + (e.s === "tarjetas" ? "tarjeta" : e.L + 0.5 + "+")).join(", "))}</span></span><span class="sub">${r.r ? `${r.r.stake ? plata(r.r.stake) : ""}${r.r.cuota ? " @" + fmtC(r.r.cuota) : ""}` : "en tus apuestas"} ⌄</span></button></article>` };
  return (sec ? porHorario(no, patasDe, fn, sec) : '<div class="grid">' + no.map(fn).join("") + "</div>") + (si.length ? `<div class="reg-sep">Ya registradas · ${si.length}</div><div class="grid">${si.map(comp).join("")}</div>` : "");
}
// ¿Esto ya lo apostaste? Compara patas (jugador, partido, mercado y línea) con el registro
const clavePata = (pid, mid, s, L) => pid + "|" + mid + "|" + s + "|" + L;
function regDe(patas) {
  const ks = patas.map(e => clavePata(e.j.id, e.p.id, e.s, e.L)), rs = REG.filter(r => r.ts > Date.now() - 4 * 864e5);
  const igual = rs.find(r => r.patas.length === ks.length && ks.every(k => r.patas.some(p => clavePata(p.pid, p.mid, p.s, p.L) === k)));
  if (igual) return { r: igual, n: ks.length };
  const usadas = ks.filter(k => rs.some(r => r.patas.some(p => clavePata(p.pid, p.mid, p.s, p.L) === k)));
  return usadas.length ? { n: usadas.length, de: ks.length } : null;
}
// Estado del XI de los partidos del ticket y si el ticket es nuevo (apareció en los últimos 40 min,
// por ejemplo porque salió una formación y la app lo rearmó). La primera vez que abrís la app no marca nada como nuevo.
let VISTOS = ls("fb2_vistos", null);
function estadoXI(patas) {
  const ps = [...new Map(patas.map(e => [e.p.id, e.p])).values()], ok = ps.filter(p => p.xi === "confirmed").length;
  const k = patas.map(e => clavePata(e.j.id, e.p.id, e.s, e.L)).sort().join(","), ahora = Date.now();
  let nuevo = false;
  if (VISTOS) { if (!VISTOS[k]) { VISTOS[k] = ahora; GUARDAR_VISTOS = 1 } nuevo = ahora - VISTOS[k] < 40 * 60000 } else { VISTOS_SEMBRAR.push(k) }
  const xi = ok === ps.length ? `<span class="xi-b ok">✅ XI oficial${ps.length > 1 ? ` en los ${ps.length}` : ""}</span>` : ok ? `<span class="xi-b mix">✅ XI oficial en ${ok} de ${ps.length} · ⏳ falta el resto</span>` : `<span class="xi-b">⏳ XI probable · puede cambiar</span>`;
  return `<div class="xi-r">${nuevo ? '<span class="xi-b nuevo">Nuevo</span>' : ""}${xi}</div>`;
}
let GUARDAR_VISTOS = 0, VISTOS_SEMBRAR = [];
function cerrarVistos() {
  if (!VISTOS) { VISTOS = {}; const t = Date.now() - 864e5; VISTOS_SEMBRAR.forEach(k => VISTOS[k] = t); VISTOS_SEMBRAR = []; GUARDAR_VISTOS = 1 }
  if (GUARDAR_VISTOS) { const lim = Date.now() - 3 * 864e5; for (const k in VISTOS) if (VISTOS[k] < lim) delete VISTOS[k]; lsw("fb2_vistos", VISTOS); GUARDAR_VISTOS = 0 }
}
function marcaReg(patas) {
  const x = regDe(patas); if (!x) return "";
  if (x.r) return `<div class="ya-reg">✅ <b>Ya lo registraste</b><span class="sub">${x.r.stake ? plata(x.r.stake) : ""}${x.r.cuota ? " @" + fmtC(x.r.cuota) : ""}${x.r.casa ? " · " + esc(x.r.casa) : ""}</span></div>`;
  return `<div class="ya-reg parcial">🔁 <b>${x.n === 1 && x.de === 1 ? "Ya la tenés" : `${x.n} de ${x.de} patas ya las tenés`}</b><span class="sub">en otra apuesta</span></div>`;
}
// Pie de cada tarjeta: abrir en Betano (ticket armado), bet365, copiar patas, calculadora y registrar
function acciones(id, patas) {
  const p = patas[0].p, bk = bkDe(patas), b365 = p.casas && p.casas.b365 && p.casas.b365.e === "ok" && p.casas.b365.u;
  return `${marcaReg(patas)}${casasHtml(patas)}<div class="acciones">
   ${btnBetano(patas, id)}
   ${b365 ? `<a class="btn s" href="${esc(b365)}" target="_blank" rel="noopener">bet365 ↗</a>` : ""}
   <button class="btn s" data-act="copiar" data-id="${id}">📋 Copiar patas</button>
   <button class="btn s" data-act="calc" data-id="${id}" aria-label="Mandar a la calculadora de cash out">🧮</button></div>
   <div class="registrar"><input inputmode="decimal" placeholder="Monto $" id="st-${id}" data-pot="${id}" aria-label="Monto apostado">
    <input class="rc" inputmode="decimal" placeholder="Cuota" id="cu-${id}" data-pot="${id}" value="${cuotaCasa(id, bk ? "Betano" : "bet365")}" aria-label="Cuota real">
    <select id="cs-${id}" data-casa="${id}" aria-label="Casa">${CASAS.map(c => `<option ${c === (bk ? "Betano" : "bet365") ? "selected" : ""}>${c}</option>`).join("")}</select>
    <button class="btn s" data-act="reg" data-id="${id}">📝 Registrar</button><span class="pot" id="pot-${id}">Cargá el monto y la cuota que te dio la casa. Después la podés corregir en Mis tickets.</span></div>`;
}
const fila = (ico, tit, txt) => `<div class="fila-i"><span class="ico" aria-hidden="true">${ico}</span><div><b>${tit}</b> ${txt}</div></div>`;
const alertasHtml = (lista) => lista.length ? `<ul class="alertas">${lista.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : "";
const sinXI = a => !/^XI probable|todavía no hay XI probable|no está en el XI previsto/.test(a); // el estado del XI ya va en el chip
const OBJ = {}; // objetos de la vista actual, para registrar, copiar o mandar a la calculadora

function tarjetaSimple(e) {
  const id = "s" + Object.keys(OBJ).length; OBJ[id] = { tipo: "Simple", patas: [e], cuota: e.cuota };
  const bk = bkDe([e]);
  return `<article class="glass card">
  <div class="cab"><div class="tit"><div class="quien">${esc(e.j.n)}</div><div class="club">${escudo(eqDe(e))}${esc(eqDe(e).n)} <span class="sub">· ${esc(POS[e.j.pos] || e.j.pos)}</span></div><div class="donde">vs ${escudo(rivDe(e), "m")}${esc(rivDe(e).n)} (${eqDe(e).local ? "local" : "visitante"}) · ${hora(e.p.hora)} · ${esc(e.p.liga)}</div><div class="chips-c">${xiChip(e.p, e.j)}${e.vale ? "" : claseB(e.clase)}</div></div>${e.vale ? anillo(Math.round(100 * e.vale.pr), porQue(e), "chance") : anillo(e.pj && e.pj.v, porQue(e))}</div>
  ${(k => ABIERTO.has(k) ? "" : `<div class="res-l"><span><b>${selI(e.s, e.L)}</b> <span class="sub"><i class="pto">· </i>${e.vale ? `conviene desde @${fmtC(1 / e.vale.pr)}` : `${pct(e.hit)} · edge ${edgeTxt(e)}`}</span></span><span class="q">${fmtC(e.cuota)}</span></div>${realCard("sv", "Simples así")}${grafDet(e)}${miniAcc(id, [e])}${tog(k)}</article>`)(FB.clave(e.p, e.j, e.s, e.L)) || `
  ${realCard("sv", "Simples así")}${graficoJug(e)}
  <div class="blq"><h3><em>1</em>Mercado y selección</h3>
  <div class="pick lente"><div><div class="sel">${selI(e.s, e.L)}</div><div class="sub">Simple · break-even ${e.be ? pct(e.be) : "–"} · edge ${edgeTxt(e)}</div></div>${cuotaInput(e)}</div>
  ${escalera(e)}</div>
  <div class="blq"><h3><em>2</em>Lectura</h3>
   ${ventanas(e)}
   ${serieHtml(e)}
   <div class="dato"><span>Promedio <b>${r1(e.avg)}</b></span><span>Piso <b>${e.piso}</b> · Techo <b>${e.techo}</b></span><span>Minutos <b>~${Math.round(e.j.minp || 0)}'</b></span></div>
   ${fila("🎯", "Cruce:", esc(e.cr.txt) + ` <span class="sub">(${esc(e.cr.lado)})</span>`)}
   ${tagsLec(A.lecturas[e.p.id], e)}
   ${alertasHtml(e.alertas.filter(sinXI))}
   ${e.vale || e.pj ? `<div class="sub porque">${esc(porQue(e))}</div>` : ""}</div>
  <div class="blq"><h3><em>3</em>Suplente+ y cashout</h3>
   ${fila("💵", "Stake", `${e.st.u}u · riesgo ${esc(e.st.r)}`)}
   ${fila("🔁", "Suplente+", esc(e.sup.txt))}
   ${fila("💸", "Cash out", esc(e.co))}</div>
  ${acciones(id, [e])}${tog(FB.clave(e.p, e.j, e.s, e.L))}</article>`}`;
}
function tarjetaTicket(t) {
  const id = "t" + Object.keys(OBJ).length; OBJ[id] = { tipo: "Ticket", patas: t.patas, cuota: t.cuota, p: t.p, t };
  const kca = t.patas.map(e => e.j.id + "|" + e.s + "|" + e.L).join(",");
  const caV = CA[kca], cmp = FB.compararCA(t, caV), bk = bkDe(t.patas);
  const pjCA = caV ? FB.puntajeTicket(t, caV) : null, pj = pjCA || t.pj;
  return `<article class="glass card">
  <div class="cab"><div class="tit"><div class="quien">${vsHtml(t.p)}</div><div class="donde">${hora(t.p.hora)} · ${esc(t.p.liga)} · Crear Apuesta de 3 patas</div><div class="chips-c">${t.alin ? `<span class="tag">${t.alin}/3 a favor de la lectura</span>` : ""}</div></div>${anillo(pj.v, `Kelly con piso de acierto ${pct(pj.pl)} a cuota ${fmtC(caV || t.cuota)} · confianza media ×${r2(pj.conf)}`)}</div>
  ${realCard("tickets", "Tickets así")}
  ${ABIERTO.has(kca) ? "" : `<div class="res-l"><span><b>Crear Apuesta · 3 patas</b> <span class="sub">· salen ${pct(t.prob)} · edge <b class="${(cmp ? cmp.edge : t.edge) > 0 ? "pos" : "neg"}">${pts(cmp ? cmp.edge : t.edge)}</b></span></span><span class="q">${fmtC(bk && bk.c ? bk.c : caV || t.cuota)}</span></div>
  <div class="res-p">${t.patas.map(e => `${esc(e.j.n)} ${selI(e.s, e.L)}`).join(", ")}</div>${miniAcc(id, t.patas)}${tog(kca)}</article>`}${!ABIERTO.has(kca) ? "" : `
  <div class="kpis k3"><div class="kpi lente"><b>${fmtC(caV || t.cuota)}</b><span>${caV ? "Crear Apuesta bet365" : "estimada: la casa paga menos que las sueltas"}</span></div><div class="kpi lente"><b>${pct(t.prob)}</b><span>salen las 3 (break-even ${pct(1 / (caV || t.cuota))})</span></div><div class="kpi lente"><b class="${(cmp ? cmp.edge : t.edge) > 0 ? "pos" : "neg"}">${pts(cmp ? cmp.edge : t.edge)}</b><span>edge del ticket</span></div></div>
  ${bk && bk.c ? `<div class="sub" style="margin-top:8px">Betano PBA paga <b>${fmtC(bk.c)}</b> por este Crear Apuesta · edge ${pts(t.prob - 1 / bk.c)}${bk.c > (caV || t.cuota) ? " · <b class=\"pos\">paga más que bet365</b>" : ""}</div>` : ""}
  <div class="blq"><h3><em>1</em>Patas</h3>
   ${t.patas.map(e => `<div class="pata lente"><div class="pata-cab"><b>${escudo(eqDe(e))}${esc(e.j.n)} ${posP(e.j.pos)}</b><span>${selI(e.s, e.L)} <b>@${fmtC(e.cuota)}</b>${e.fuente === "tuya" ? " (tuya)" : ""}</span></div>
     <div class="sub">${esc(eqDe(e).n)} · últ. 10 ${e.W[10].h}/${e.W[10].n} · ${acT(e)} · break-even ${pct(e.be)} · edge ${pts(e.edge)}</div>
     <div class="chips-c">${xiChip(e.p, e.j)}${e === t.debil ? '<span class="badge c-floja">más débil</span>' : ""}${e.alineada ? '<span class="tag">a favor de la lectura</span>' : ""}</div>
     ${alertasHtml(e.alertas.filter(sinXI))}</div>`).join("")}
   <div class="sub">Sin la más débil: cuota ${fmtC(t.sin.cuota)} · prob. ${pct(t.sin.prob)} · edge ${pts(t.sin.edge)}.</div>
   <div class="acc"><label for="ca-${id}">Cuota real del Crear Apuesta en bet365</label><input class="caI" id="ca-${id}" data-k="${esc(kca)}" inputmode="decimal" placeholder="ej. ${fmtC(t.cuota)}" value="${caV || ""}"></div>
   ${cmp ? `<div class="sub">${esc(cmp.txt)}.</div>` : ""}</div>
  <div class="blq"><h3><em>2</em>Lectura del partido</h3>${tagsLec(t.lec) || '<div class="sub">Sin sesgo claro de asedio ni de partido abierto.</div>'}</div>
  <div class="blq"><h3><em>3</em>Suplente+ y cashout</h3>
   ${fila("💵", "Stake", `0.25u · riesgo alto (cuota ${fmtC(caV || t.cuota)})`)}
   ${fila("🔁", "Suplente+", t.patas.map(e => `<br>· <b>${esc(e.j.n)}</b>: ${esc(e.sup.corto || e.sup.txt)}`).join(""))}
   ${fila("💸", "Cash out", "cuando a cada pata le falte uno (entre el 60' y el 77'), mandalo a la calculadora y cerrá si la oferta supera el valor justo. Cerrá antes si los remates caen a la mitad, hay una expulsión en contra o una pata depende del suplente.")}</div>
  ${acciones(id, t.patas)}${tog(kca)}</article>`}`;
}

/* ---------- Vistas ---------- */
// Qué cambió con los XI oficiales: partidos confirmados, jugadores con valor que quedaron afuera y los que entraron
function xiAviso() {
  const ps = D.partidos.filter(p => okP(p) && p.xi === "confirmed"); if (!ps.length) return "";
  const conValor = new Set(A.todos.filter(e => e.clase === "valor").map(e => e.p.id + "|" + e.j.id));
  const sale = [], entra = [];
  ps.forEach(p => p.j.forEach(j => { const k = p.id + "|" + j.id; if (!conValor.has(k)) return; if (j.xiCambio === "sale") sale.push(j.n); if (j.xiCambio === "entra") entra.push(j.n) }));
  return `<details class="glass aviso-xi"><summary>✅ <b>XI oficial en ${ps.length} partido${ps.length > 1 ? "s" : ""}</b>${sale.length ? ` · <span class="neg">${sale.length} con valor afuera</span>` : ""}${entra.length ? ` · ${entra.length} entran` : ""}</summary>
   <div class="sub">Las listas ya usan esas alineaciones.${sale.length ? `<br>❌ Afuera: <b>${esc(sale.join(", "))}</b>` : ""}${entra.length ? `<br>⬆ Titulares: <b>${esc(entra.join(", "))}</b>` : ""}</div></details>`;
}
function vPicks() {
  const ps = ordenar(A.picks.filter(e => okP(e.p)), "picks");
  return exigPortada() + xiAviso() + ayuda("Remates que valen su cuota, de mayor a menor.", "Una por jugador, titular, con cuota de bet365 entre 1,30 y 5. Entran solo si <b>chance × cuota</b> da 1 o más; arriba, las que más pagan de más.<br><br>La <b>chance</b> sale del ritmo del jugador cuando es titular, de cuánto deja rematar el rival y de la propia cuota.<br><br><b>Qué dio la prueba:</b> en 1.971 partidos volvieron $109 de cada $100, y $111 (margen ±14) en los que la cuenta no había visto. Con las cuotas que mostró esta app del 8 al 21/12, $99 (±25), contra $77 de la lista anterior. <b>Mejora mucho, pero todavía no está probado que gane.</b><br><br>Al arco, faltas y barridas quedaron afuera porque ahí la cuenta no se sostuvo. Los ves en Explorar.") +
    (ps.length ? barra("picks", "Simples", Math.min(LIM.picks, ps.length), ps.length) + listaReg(ps.slice(0, LIM.picks), e => [e], tarjetaSimple, e => e.j.n + " (" + eqDe(e).n + ")") + (ps.length > LIM.picks ? `<button class="btn s mas-btn" data-act="mas" data-v="picks">Ver ${Math.min(20, ps.length - LIM.picks)} más</button>` : "") : `<div class="glass vacio">Hoy ningún remate vale su cuota en los partidos que quedan. Es mejor no jugar que forzar: el resto está en Explorar.</div>`);
}
let MODO_TK = ls("fb2_tk", "fmt"); if (!ls("fb2_cob", 0)) { MODO_TK = "fmt"; lsw("fb2_cob", 1) }
// Qué debería ofrecer la casa por cada $10.000 si al 60' a cada pata le falta una acción
function planCobrar(t) {
  const st = 10000, c = t.patas.map(e => { const m = FB.ritmoDe(t.pr[t.patas.indexOf(e)], e.L + 0.5); return m ? FB.chanceVivo(e.s, m, e.L - 0.5, 1, 60) : null }); if (c.some(x => x == null)) return "";
  const of = st * t.cuota * FB.valorVivo(t.patas.map((e, i) => ({ s: e.s, c: c[i], mid: e.p.id }))).casa, una = st * t.cuota * FB.valorVivo([{ s: t.patas[0].s, c: 1, mid: 0 }, { s: t.patas[1].s, c: c[1], mid: 1 }]).casa;
  return `<div class="dato" style="display:block;margin-top:8px">🕐 <b>Plan:</b> mirá la oferta cerca del 60'. Con $10.000, si a los dos les falta un remate deberían ofrecerte <b>~${plata(of)}</b>; si uno ya cumplió y al otro le falta uno, <b>~${plata(una)}</b>. Cargá el ticket en Registro y te digo si cerrar.</div>` }
function tarjetaTecho(t) {
  const id = "h" + Object.keys(OBJ).length; OBJ[id] = { tipo: "Techo", patas: t.patas, cuota: t.cuota };
  const k = "h|" + t.patas.map(e => e.j.id + e.s + e.L).join(","), bk = bkDe(t.patas), cuota = bk && bk.c ? bk.c : t.cuota, justa = 1 / t.prob;
  const unoEn = Math.round(1 / t.prob), multi = t.ps.length > 1;
  return `<article class="glass card">
  <div class="cab"><div class="tit"><div class="quien">${t.emoji} ${esc(t.titulo)}</div><div class="donde">${multi ? t.ps.map(p => esc(partidoTxt(p))).join(" · ") : `${vsHtml(t.p)}`}</div><div class="donde">${hora(t.p.hora)} · ${t.patas.length} patas · ${t.tipo === "cashout" ? `${t.bloques.length} Crear Apuesta del mismo horario · entera ${pct(t.prob)} · ${t.bloques.length - 1} de ${t.bloques.length} bloques (cash out) ${pct(t.tres)}${t.est ? " · cuota estimada, poné la real" : ""}` : t.bloques ? "2 Crear Apuesta combinados (" + t.bloques.map(b => "@" + fmtC(b.cuota)).join(" × ") + " sueltas" + (() => { const fc = factorCA("Betano", 3); return fc ? ` · en Betano ~@${fmtC(t.bloques.reduce((a, b) => a * b.cuota * fc.f, 1))}` : "" })() + ")" : multi ? "combinada" : "Crear Apuesta"}</div></div>
   <div class="q-techo"><b>${fmtC(cuota)}</b><span>${bk && bk.c ? "Betano" : t.mult && t.mult > t.cuota * 1.01 ? "estimada" : "sueltas"}</span>${(() => { if (bk && bk.c || multi) return ""; const fc = factorCA("Betano", t.patas.length), su = t.patas.every(e => e.betano) ? t.patas.reduce((a, e) => a * e.betano, 1) : null;
     return fc && su ? `<span class="sub" title="Aprendido de ${fc.n} tickets cargados">en Betano ~@${fmtC(su * fc.f)}</span>` : "" })()}</div></div>
  <div class="res-l"><span><b>1 en ${unoEn}</b> <span class="sub"><i class="pto">· </i>${t.tipo === "formato" ? `armada paga ~${fmtC(r1(cuota))}, justa ~${fmtC(r1(justa))}` : `cuota justa ~${Math.round(justa)}`}</span></span><span class="sub">${t.tipo === "formato" ? (cuota >= justa ? "parejo, sin comprobar" : '<b class="neg">no paga lo que vale</b>') : cuota > justa ? "según el historial paga, sin comprobar" : "paga menos de lo justo"}</span></div>
  ${t.tipo === "formato" ? cobroCard(t.fk, "Esta forma") : t.tipo === "cobrar" ? cobroCard("cobrar", "Dobles así") : realCard(SEC_REAL[t.tipo] || "techo", t.tipo === "techito" ? "Techitos así" : t.tipo === "cashout" ? "Enteros, sin cerrar" : "Techos así")}${t.tipo === "cobrar" ? planCobrar(t) : ""}
  ${PV(4) ? `<div class="corte" aria-hidden="true"></div>` : ""}<ol class="vl tk">${t.patas.map((e, i) => `<li><div class="vl-t"><b>${e.s === "tarjetas" ? "Tarjeta" : e.L + 0.5 + "+"}</b> <span class="sub">${ico(e.s)}${esc(FB.CORTO[e.s])}</span></div>
    <div class="vl-f"><div class="vl-n">${escudo(eqDe(e), "m")}<b style="color:var(--tx)">${esc(e.j.n)}</b> ${posP(e.j.pos)}<span class="sub">(${esc(eqDe(e).n)})</span>${t.tipo === "formato" && !e.j.tit ? ' <span class="badge c-floja">⚠️ no titular probable</span>' : ""}<br><span class="sub">últ. 10 ${e.W[10].h}/${e.W[10].n} · ${acT(e)} · estimo ${pct(t.pr[i])}</span></div><div class="vl-c"><span><b>${fmtC(t.cs[i])}</b></span></div></div>${grafDet(e)}</li>`).join("")}</ol>
  ${ABIERTO.has(k) ? `<div class="blq"><h3>Por qué este ticket</h3>
   ${fila("🎯", "Guion", t.titulo === "Partido con roce" ? "Faltas, barridas y tarjetas de un mismo partido: si se juega cortado, suben todas juntas." : t.titulo === "Arqueros con trabajo" ? "Arqueros de partidos distintos que van a recibir muchos remates al arco: no hay correlación entre ellos, es pura acumulación." : t.titulo === "Cash out" ? "Un Crear Apuesta de 3 patas muy seguras por partido, en partidos que empiezan a la misma hora. Se juega pensando en el cash out: cuando 2 o 3 bloques ya están cumplidos, el cobro anticipado suele ser grande." : t.titulo === "Techito doble" ? "Un Crear Apuesta de 3 atacantes en cada partido, de partidos que empiezan a la misma hora: los dos bloques avanzan juntos y podés seguir el cash out minuto a minuto. EXPERIMENTAL: lo mide la auditoría; jugalo chico." : t.titulo === "Partido abierto" ? "Los dos equipos proyectan muchos remates: si el partido se abre, las patas suben juntas." : "Un equipo que va a atacar: sus jugadores rematan y el arquero rival ataja. Si el guion se da, salen juntas.")}
   ${fila("📈", "Patas en alza", "Cada pata rinde en sus últimos 10 igual o mejor que en sus últimos 40, y el rival no la frena. La estimación pesa más lo reciente.")}
   ${fila("🎲", "Probabilidad", `Multiplicadas dan ${pct(t.ind)}${t.mismo ? `; con la correlación del mismo partido estimo ~${pct(t.prob)}` : ""}. Es <b>1 en ${unoEn}</b>: vas a perder la gran mayoría de las veces.`)}
   ${fila("💵", "Stake", "Fijo y chico: 0.1u (lo que estés dispuesto a perder entero). Nunca subir para recuperar.")}
   ${fila("💸", "Cash out", "Si a los 70' te faltan 1 o 2 patas y Betano ofrece cashout, mandalo a la calculadora: con cuotas así, cobrar 10–20 veces lo apostado suele ser buena salida.")}</div>${acciones(id, t.patas)}` : miniAcc(id, t.patas)}${tog(k, "Por qué, registrar y más")}</article>`;
}
function tarjetaComb(t) {
  const id = "c" + Object.keys(OBJ).length; OBJ[id] = { tipo: "Combinada", patas: t.patas, cuota: t.cuota };
  const k = "c|" + t.patas.map(e => e.p.id + e.j.id + e.s + e.L).join(","), bk = bkDe(t.patas), cuota = bk && bk.c ? bk.c : t.cuota;
  return `<article class="glass card">
  <div class="cab"><div class="tit"><div class="quien">🧩 Combinada de ${t.patas.length}</div><div class="donde">${t.ps.length} partidos distintos · desde ${hora(t.patas[0].p.hora)}</div></div>
   <div class="q-techo"><b>${fmtC(cuota)}</b><span>${bk && bk.c ? "Betano" : "bet365"}</span></div></div>
  <div class="res-l"><span><b>${pct(t.prob)}</b> <span class="sub">salen todas · necesita ${pct(1 / cuota)}</span></span><span class="sub">valor ${pts(t.prob - 1 / cuota)}</span></div>
  ${realCard("comb", "Combinadas así")}
  <ol class="vl tk">${t.patas.map(e => `<li><div class="vl-t"><b>${e.s === "tarjetas" ? "Tarjeta" : e.L + 0.5 + "+"}</b> <span class="sub">${ico(e.s)}${esc(FB.CORTO[e.s])}</span></div>
    <div class="vl-f"><div class="vl-n">${escudo(eqDe(e), "m")}<b style="color:var(--tx)">${esc(e.j.n)}</b> ${posP(e.j.pos)}<span class="sub">(${esc(eqDe(e).n)})</span><br><span class="sub">vs ${esc(rivDe(e).n)} · ${hora(e.p.hora)} · últ. 10 ${e.W[10].h}/${e.W[10].n} · ${acT(e)}</span></div><div class="vl-c"><span><b>${fmtC(e.cuota)}</b></span></div></div>${grafDet(e)}</li>`).join("")}</ol>
  ${ABIERTO.has(k) ? `<div class="blq">${fila("🧩", "Por qué", "Simples fuertes (probabilidad ≥55%, con valor y titulares) de partidos distintos, solo de los mercados que vienen funcionando: remates, al arco, barridas y faltas cometidas.")}
   ${fila("⚖️", "Ojo", "Combinar no agrega ventaja: multiplica la de cada pata y también el riesgo. Si una falla, se cae todo. La auditoría compara cada día estas combinadas contra jugar las mismas patas sueltas.")}
   ${fila("💸", "Cash out", "Si las primeras patas ya salieron y la última está atrasada, mandala a la calculadora: suele convenir cerrar con ganancia.")}</div>${acciones(id, t.patas)}` : miniAcc(id, t.patas)}${tog(k, "Por qué, registrar y más")}</article>`;
}
// ---------- Armados: tickets listos para copiar y cobrar ----------
let ARM_N = FIL.lee().arm || "";
const ARM_T = { remates: ["Remates", "remates"], al_arco: ["Al arco", "al arco"], atajadas: ["Arqueros", "atajadas"], mixto: ["Mixtos", "al arco"], sonadora: ["Soñadoras", "remates"], dosydos: ["Dos y dos", "al arco"] };
// Formas que se miden solas en la auditoría antes de recomendarlas con plata: van aparte y al final
const EN_PRUEBA = { sonadora: "tres a 4+ del mismo partido", dosydos: "dos a 2+ al arco en cada partido" };
// Cuánto paga el mismo ticket en cada casa: bet365 y Betano con sus cuotas sueltas (y el descuento por ir en el mismo partido) o la real si Betano ya lo armó
function casasArm(t) { const f = t.cuota / t.cs.reduce((a, c) => a * c, 1), bk = bkDe(t.patas), ap = e => esc(e.j.n.split(" ").slice(-1)[0]), arq = t.k === "atajadas";
  const cas = ["bet365", "Betano"].map(c => { const k = c === "Betano" ? "betano" : "b365", sin = t.patas.filter(e => !e[k]), real = c === "Betano" && bk && bk.c, q = real ? bk.c : sin.length ? null : f * t.patas.reduce((a, e) => a * e[k], 1), ss = arq ? [] : t.ps.map(p => FB.conSS(p, c)); return { c, q, real, sin, ss: arq ? 1 : ss.every(x => x === 1) ? 1 : ss.some(x => x === 0) ? 0 : null } });
  const ok = cas.filter(x => x.q && x.ss === 1).sort((a, b) => b.q - a.q), mj = ok[0] && ok[0].c;
  return `<div class="hy-ca">${cas.map(x => `<div class="${x.c === mj ? "mj" : x.ss === 0 ? "np" : ""}"><span>${casaTag(x.c)}${x.q ? ` <b>${x.real ? "" : "~"}${fmtC(x.q)}</b>` : ""}</span><span class="sub">${x.q ? `$10.000 → ${plata(10000 * x.q)}` : `No tiene a ${x.sin.map(ap).join(", ")}`}</span>${x.q && !arq ? `<span class="hy-s ${x.ss === 1 ? "si" : x.ss === 0 ? "no" : ""}">${x.ss === 1 ? "✓ con suplente" : x.ss === 0 ? "✗ sin suplente" : "? mirá si tiene flecha"}</span>` : ""}</div>`).join("")}</div>` }
function cardArm(t) { const id = "y" + Object.keys(OBJ).length, ms = new Set(t.ps.map(p => p.id)).size, p0 = t.patas[0].p, u = t.casa !== "Betano" && ms === 1 && p0.casas && p0.casas.b365 && p0.casas.b365.e === "ok" && p0.casas.b365.u; OBJ[id] = { tipo: ms > 1 ? "Combinada" : "Crear Apuesta", patas: t.patas, cuota: t.cuota };
  return `<article class="glass card hy"><div class="hy-c"><span>${t.casa === "Betano" ? `${casaTag("Betano")} ` : ""}${ms > 1 ? `${ms} partidos a la misma hora` : esc(partidoTxt(p0))}</span><span class="sub">🕐 ${hora(p0.hora)}</span></div>${marcaReg(t.patas)}
   <ul class="hy-l">${t.patas.map((e, i) => { const q = e.p.eq[1 - e.j.eq], mx = t.k === "mixto", r = t.k !== "atajadas" && q.res && (mx ? q.res.al_arco : q.res.remates) && (mx ? q.res.al_arco : q.res.remates)[1], x = FB.xiEstado(e.p, e.j); return `<li>${escudo(eqDe(e), "m")}<span class="hy-j"><b>${esc(e.j.n)} ${posP(e.j.pos)}${x.k === "banco" ? ` <span class="hy-no">${e.p.xi === "confirmed" ? "suplente" : "puede ser suplente"}</span>` : x.k === "ded" ? ` <span class="hy-no">sin formación</span>` : x.k === "ok" || x.k === "entra" ? ` <span class="hy-ok">titular ✓</span>` : ""}</b><span class="sub">${esc(eqDe(e).n)}${ms > 1 ? ` vs ${esc(q.n)} · ${hora(e.p.hora)}<br>Salió` : mx ? " · de titular" : " · salió"} ${mx ? t.hs[i].join("/") : e.W[10].h + "/" + e.W[10].n}${r ? ` · rival recibe ${Math.round(r)}${mx ? " al arco" : ""}` : ""}</span></span><span class="hy-q"><b>${e.L + 0.5}+ ${ARM_T[t.k][1]}</b><span class="sub">${e.b365 || t.casa !== "Betano" ? `<i class="c3">${fmtC(e.b365 || t.cs[i])}</i>` : ""}${e.betano ? ` <i class="cb">${fmtC(e.betano)}</i>` : ""}</span></span>${grafDet(e)}</li>` }).join("")}</ul>${t.k === "atajadas" ? `<div class="hy-r1">Más riesgoso: poné menos</div>` : t.k === "mixto" ? `<div class="hy-r1">🧪 Mixto: uno a 2+ y tres a 1+${t.abre ? " · los dos equipos reciben mucho al arco" : ""}</div>` : EN_PRUEBA[t.k] ? `<div class="hy-r1">🧪 En prueba: ${EN_PRUEBA[t.k]}. Todavía no le pongas plata, la estoy midiendo.</div>` : ""}
   ${casasArm(t)}
   <div class="hy-bt">${t.patas.every(e => e.betano) || bkDe(t.patas) ? btnBetano(t.patas, id) : ""}${u ? `<a class="btn s" href="${esc(u)}" target="_blank" rel="noopener">bet365 ↗</a>` : ""}<button class="btn s" data-act="copiar" data-id="${id}">Copiar</button></div>
   ${(regDe(t.patas) || {}).r ? tog(claveArm(t)) : `<details class="hy-ya"><summary>Ya lo jugué: seguirlo</summary><div class="registrar"><input inputmode="decimal" placeholder="Monto $" id="st-${id}" data-pot="${id}" aria-label="Monto apostado"><input class="rc" inputmode="decimal" placeholder="Cuota" id="cu-${id}" data-pot="${id}" value="${fmtC((t.casa === "Betano" && (bkDe(t.patas) || {}).c) || t.cuota)}" aria-label="Cuota real"><select id="cs-${id}" data-casa="${id}" aria-label="Casa">${["bet365", "Betano", "Stake", "Otra"].map(c => `<option ${c === t.casa ? "selected" : ""}>${c}</option>`).join("")}</select><button class="btn s" data-act="reg" data-id="${id}">Guardar en Mis tickets</button><span class="pot" id="pot-${id}">Poné la cuota que te dio la casa. Te aviso cuando a cada uno le falte 1.</span></div></details>`}</article>` }
// El armado que ya está en Mis tickets queda en una tarjeta chica al final; tocándola se abre entera
const claveArm = t => "A|" + t.patas.map(e => clavePata(e.j.id, e.p.id, e.s, e.L)).join(",");
function armChico(t) { const k = claveArm(t), r = regDe(t.patas).r; if (ABIERTO.has(k)) return cardArm(t);
  return `<article class="glass card reg-c arm-c"><button data-act="tog" data-k="${esc(k)}" aria-expanded="false"><span class="rc-i">✅</span><span class="rc-t"><b>Ya lo seguís${r.casa ? " · " + esc(r.casa) : ""}</b><span class="sub">${t.patas.map(e => `${esc(e.j.n.split(" ").slice(-1)[0])} ${e.L + 0.5}+`).join(", ")} ${ARM_T[t.k][1]} · ${hora(t.patas[0].p.hora)}</span></span><span class="sub">${r.stake ? plata(r.stake) : ""}${r.cuota ? " @" + fmtC(r.cuota) : ""} ⌄</span></button></article>` }
// Ligas del día sin Suplente+ confirmado: el usuario mira el cartelito en bet365 y contesta
globalThis.FB_SS = ls("fb2_ssl", {});
function ligasSS() { const M = new Map(); for (const p of (D && D.partidos) || []) { if (!okP(p)) continue; const q = p.q && (p.q["remates|2.5"] || p.q["remates|3.5"]); if (!q) continue;
    [["bet365", 0, ""], ["Betano", 1, "b"]].forEach(([c, i, pre]) => { const k = pre + p.ligaId; if (FB_SS[k] == null && FB.conSS(p, c) != null || c === "Betano" && FB.conSS(p) === 1) return; if (Object.values(q).some(v => v[i] > 1)) M.set(k, [p.liga, c]) }) }
  if (!M.size) return ""; const pend = [...M].filter(([k]) => FB_SS[k] == null).length;
  return `<details class="glass card hy-ss" ${pend ? "open" : ""}><summary><b>${pend ? "¿Estas ligas tienen suplente?" : "Ligas que confirmaste"}</b></summary><p class="sub">En bet365 mirá si dice SUPLENTE+; en Betano, si aparece la flecha dorada. Si no lo sabés, dejala así: no entra en los armados.</p>${[...M].sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([k, [n, c]]) => `<div class="hy-sl"><span>${esc(n)} ${casaTag(c)}</span><button class="chip ${FB_SS[k] === 1 ? "on" : ""}" data-act="ssl" data-l="${k}" data-n="1">Sí</button><button class="chip ${FB_SS[k] === 0 ? "on" : ""}" data-act="ssl" data-l="${k}" data-n="0">No</button></div>`).join("")}</details>` }
// Por qué no hay armados: casi siempre son pocos partidos con suplente confirmado y cuotas de bet365
function armPorQue() {
  const ps = D.partidos.filter(p => okP(p) && Date.parse(p.hora) > Date.now()), n = ps.length; if (!n) return "No quedan partidos por empezar.";
  const con = (casa, i) => { const ss = ps.filter(p => FB.conSS(p, casa) === 1); return [ss.length, ss.filter(p => Object.entries(p.q || {}).some(([k, f]) => /^(remates|al_arco)/.test(k) && Object.values(f).some(v => v[i] > 1))).length] };
  const de = n === 1 ? "Queda 1 partido" : `Quedan ${n} partidos`, t = ([ss, c], casa) => !ss ? `${casa}: ninguno con suplente confirmado` : !c ? `${casa}: ${ss === 1 ? "1 con suplente, pero no me llegaron sus cuotas" : ss + " con suplente, pero no me llegaron las cuotas"}` : `${casa}: miré ${c} y no paga lo que vale`;
  return `${de}.<br>${t(con("bet365", 0), "bet365")}.<br>${t(con("Betano", 1), "Betano")}.`;
}
function vHoy() {
  const T = (A.armados || []).filter(t => t.ps.every(okP)), L = ARM_N ? T.filter(t => t.k === ARM_N) : T, si = L.filter(t => (regDe(t.patas) || {}).r), no = L.filter(t => !si.includes(t));
  return `<div class="hy-t"><div><p class="sub">La casa en verde es la que conviene. Cobrá cuando a cada uno le falte 1 y te ofrezcan 3 veces o más.</p></div></div><div class="chips" style="margin:0 0 10px">${[["", "Todos"], ...Object.entries(ARM_T).filter(([k]) => ARM_N === k || T.some(t => t.k === k)).map(([k, v]) => [k, v[0]])].map(([k, x]) => `<button class="chip ${ARM_N === k ? "on" : ""}" data-act="armN" data-n="${k}">${x} ${k ? T.filter(t => t.k === k).length : T.length}</button>`).join("")}</div>` + (no.length ? no.map((t, i) => (!ARM_N && EN_PRUEBA[t.k] && !(i && EN_PRUEBA[no[i - 1].k]) ? `<div class="reg-sep">En prueba · todavía sin plata</div>` : "") + cardArm(t)).join("") : `<div class="glass vacio">${si.length ? "Ya seguís todos los de hoy." : `<b>${D.futuro ? "Para este día" : "Hoy"} no hay ninguno que valga la pena</b><span class="sub" style="display:block;margin-top:6px">${armPorQue()}</span>`}</div>`) + (si.length ? `<div class="reg-sep">Ya los seguís · ${si.length}</div>` + si.map(armChico).join("") : "") + (ARM_N ? cobroCard("arm_" + ARM_N, "Estos tickets", EN_PRUEBA[ARM_N] ? "al triplicar o al 60'" : "") : "") + ligasSS();
}
function vMas() { const f = (v, t, d) => `<button class="hy-r" data-act="irMas" data-v="${v}"><span><b>${t}</b><span class="sub">${d}</span></span><i>›</i></button>`;
  return `<div class="hy-t"><div><p class="sub">Todas las secciones que usás menos</p></div></div><div class="glass hy-ls">` + f("picks", "Simples", "Jugadas de a una") + f("arqueros", "Arqueros", "Atajadas") + f("tickets|techo", "Techo y Techitos", "Cuotas altas") + f("tickets|fmt", "Cobrar", "Dobles, formas de siempre y campeos") + f("tickets|valor", "Tickets de valor", "Cuota 8 a 30") + f("tickets|comb", "Combinadas", "Cuota 2,5 a 8") + f("explorar", "Buscar un jugador", "Historial y cuotas") + f("previa", "Previa", "Formaciones") + f("app", "Cómo viene la app", "Lo que recomendó contra lo que pasó") + f("cashout", "Calculadora de cash out", "Cuánto vale tu ticket ahora") + `<button class="hy-r" data-act="claude"><span><b>Copiar para Claude</b><span class="sub">Los datos de hoy, listos para pegar</span></span><i>›</i></button></div>`; }
// Sub-pestañas: Tickets (Valor · Combis · Techo · Arqueros) y Partidos (Partidos · Previa)
function segTk() { const on = v => vista === "tickets" && MODO_TK === v ? "on" : "";
  return `<div class="seg glass seg4 seg5" role="tablist"><button class="${on("fmt")}" data-act="modoTk" data-v="fmt">💸 Cobrar <span class="sub">cash out</span></button><button class="${vista === "arqueros" ? "on" : ""}" data-act="irVista" data-v="arqueros">🧤 Arqueros <span class="sub">atajadas</span></button><button class="${on("valor")}" data-act="modoTk" data-v="valor">🎯 Valor <span class="sub">8–30</span></button><button class="${on("comb")}" data-act="modoTk" data-v="comb">🧩 Combis <span class="sub">2.5–8</span></button><button class="${on("techo")}" data-act="modoTk" data-v="techo">🚀 Techo <span class="sub">25–600</span></button></div>` }
function segPa() { return `<div class="seg glass" role="tablist"><button class="${vista === "partidos" ? "on" : ""}" data-act="irVista" data-v="partidos">🏟 Partidos</button><button class="${vista === "previa" ? "on" : ""}" data-act="irVista" data-v="previa">🔭 Previa</button></div>` }
function vTickets() {
  const seg = segTk();
  if (MODO_TK === "comb") {
    const cs = (A.comb || []).filter(t => t.ps.every(okP));
    return seg + ayuda("2 o 3 simples fuertes de partidos distintos, cuota 2,5–8.", "Solo patas de remates, remates al arco, barridas y faltas cometidas (los mercados que vienen funcionando en la auditoría), con probabilidad ≥55% en los últimos 40, con valor y titulares. Una sola pata por partido en cada combinada, así no dependen del mismo resultado.<br><br>No agregan ventaja sobre jugarlas sueltas: la multiplican, igual que el riesgo. En <b>Más → Cómo viene la app</b> vas a ver cada día cómo rinden contra las mismas patas como simples.") +
      (cs.length ? barra("comb", "Combinadas", cs.length, cs.length) + listaReg(cs, t => t.patas, tarjetaComb, t => "Combinada de " + t.patas.length, "comb") : `<div class="glass vacio">Hoy no hay simples fuertes en suficientes partidos para armar combinadas de cuota 2,5–8.</div>`);
  }
  if (MODO_TK === "fmt") {
    const X = A.cobrar || { dobles: [], sueltas: [] }, ds = X.dobles.filter(t => t.ps.every(okP)), sl = X.sueltas.filter(x => okP(x.e.p)), fs = (A.formatos || []).filter(t => t.ps.every(okP)), G = [...new Set(fs.map(t => t.fk))];
    return seg + ayuda("Tickets armados para cerrar con cash out, no para esperar el final.", "Dobles de remates (2+ a 4+) de <b>partidos distintos que arrancan juntos</b>. Entran solo jugadores cuya chance (ritmo de titular, lo que deja rematar el rival y la cuota) vale al menos lo que paga bet365.<br><br>Prueba con 1.971 partidos del 14/8 al 21/12, cerrando al 60'. En los partidos que la regla no había visto, de cada $100 volvieron <b>$147</b>, o <b>$125</b> si la casa ofrece un 15% menos. <b>Son pocos tickets y el cash out está calculado, no son ofertas reales</b>: puede cambiar mucho. Sin cerrar, esas mismas dobles perdieron.<br><br>Las triples y los de un mismo equipo no llegaron a $100.") +
      barra("cobrar", "💸 Dobles para cobrar", ds.length, ds.length) + (ds.length ? listaReg(ds, t => t.patas, tarjetaTecho, t => t.patas.map(e => e.j.n.split(" ").slice(-1)[0]).join(" + "), "cobrar") : `<div class="glass vacio">Ahora no hay dos jugadores que valgan su cuota en partidos que arranquen juntos. Es normal: salen unas 14 por semana, sobre todo los fines de semana.</div>`) +
      (sl.length ? `<article class="glass card"><div class="quien">🎯 Jugadores que valen su cuota</div><div class="sub" style="margin:4px 0 8px">Para armar otra vos: uno por partido, de partidos que arranquen juntos.</div>${sl.slice(0, 12).map(x => `<div class="exq"><div><b>${esc(x.e.j.n)}</b> <span class="sub">(${esc(eqDe(x.e).n)}) vs ${esc(rivDe(x.e).n)} · ${hora(x.e.p.hora)}</span></div><div class="sub"><b>${x.e.L + 0.5}+ remates</b> · bet365 @${fmtC(x.c)} · chance ${pct(x.pr)} · vale desde @${fmtC(1 / x.pr)}</div></div>`).join("")}</article>` : "") + ofertasHtml() +
      (fs.length ? `<details class="glass card" style="margin-top:10px"><summary><b>🎟️ Las formas de siempre</b> <span class="sub">del mismo partido · pierden más</span></summary><div class="sub" style="margin:8px 0">3 remates del mismo equipo: de cada $100 volvieron $45 sin cerrar y $59 cerrando al 60', con jugadores al azar. Eligiendo mejor, unos $86. Todavía no llega.</div>${G.map(k => { const l = fs.filter(t => t.fk === k), x = l[0]; return barra("fmt" + k, x.emoji + " " + x.titulo, l.length, l.length) + listaReg(l, t => t.patas, tarjetaTecho, t => t.emoji + " " + t.titulo, "fmt" + k) }).join("")}</details>` : "");
  }
  if (MODO_TK === "techo") {
    const hs = (A.techo || []).filter(t => t.ps.every(okP));
    return seg + ayuda("Tickets de cuota alta armados con un guion de partido. Son loterías con lógica: stake chico y fijo.", "Cada ticket junta 3 o 4 patas que <b>vienen en alza</b> (últimos 10 ≥ últimos 40), que el rival <b>no frena</b> y que dependen del <b>mismo guion</b>: un equipo que ataca (sus remates + atajadas del arquero rival), un partido abierto, un partido con roce (faltas, barridas, tarjetas) o arqueros que van a trabajar. Por eso tienden a salir juntas, y las casas a veces pagan más de lo que valen.<br><br><b>1 en N</b> es mi estimación de la probabilidad: no es una promesa. Los tickets ganadores que circulan son los que salieron; por cada uno hay muchos que no.") +
      (hs.length ? barra("techo", "Techo", hs.length, hs.length) + listaReg(hs, t => t.patas, tarjetaTecho, t => t.emoji + " " + t.titulo, "techo") : `<div class="glass vacio">Hoy ningún guion junta patas en alza con cuotas que den 25–200.</div>`) + cashoutHtml() + techitosHtml() + arqAltaHtml();
  }
  const ts = ordenar(A.tickets.filter(t => okP(t.p)), "tickets");
  return seg + xiAviso() + ayuda("3 patas de remates o atajadas del mismo partido, todas con edge, cuota entre 8 y 30.", "La probabilidad multiplica el acierto de las 3 patas y no ajusta la correlación (si el partido se abre, las patas de remates suben juntas). Sacar la pata más débil siempre sube la probabilidad; sumar una pata justa solo sube la cuota y baja la probabilidad en la misma proporción.<br><br><b>Abrir en Betano</b> trae el ticket ya armado en Betano PBA con la cuota real de su Crear Apuesta. En bet365 no se puede armar desde afuera: usá 📋 Copiar patas y cargalas en el partido.<br><br>Las atajadas entran cuando cargás su cuota en Arqueros.") +
    (ts.length ? barra("tickets", "Tickets", ts.length, ts.length) + listaReg(ts, t => t.patas, tarjetaTicket, t => partidoTxt(t.p), "valor") : `<div class="glass vacio">Ningún partido junta 3 patas con edge que den cuota 8–30. Cargá cuotas de atajadas en Arqueros para sumar patas.</div>`);
}
/* Arqueros para cuota alta: sin cuotas de atajadas en LudoProps, digo el escalón y desde qué cuota conviene.
   El usuario compara con bet365 ("Atajadas alternativas") a ojo. */
// Cuánto rindió de verdad cada sección en la auditoría del robot (todas las propuestas, no solo las que salieron)
function realDe(k) { const g = { n: 0, h: 0, u: 0 }; for (const d of Object.values((AUD && AUD.dias) || {})) { const x = d[k]; if (x && x.n) { g.n += x.n; g.h += x.h; g.u += x.u || 0 } } return g }
// En cada tarjeta: cómo salieron de verdad las jugadas de ese tipo que propuso la app (por $100 apostados, todas igual)
const SEC_REAL = { cobrar: "cobrar", techo: "techo", techito: "techitos", cashout: "cashout", comb: "comb" };
// Secciones pensadas para cerrar: lo que cuenta es la oferta estimada al 60', no si se cumplió entera
function cobroCard(k, nom, regla) { regla = regla || "al 60'"; const g = { n: 0, v: 0, g: 0 }; for (const d of Object.values((AUD && AUD.dias) || {})) { const c = d[k] && d[k].co; if (c) { g.n += c.n; g.v += c.v; g.g += c.g } }
  if (!g.n) return `<div class="real-c"><span>💸 ${nom}, cerrando ${regla}</span><span class="sub">todavía sin medir</span></div>`;
  const v = Math.round(100 * g.v / g.n); return `<div class="real-c"><span>💸 ${nom}, cerrando ${regla}: quedaron arriba <b>${g.g} de ${g.n}</b></span><span>de $100 volvieron <b class="${v >= 100 ? "pos" : "neg"}">$${v}</b> <span class="sub">· estimado${g.n < 30 ? ", pocos casos" : ""}</span></span></div>` }
function realCard(k, nom, merc) { const g = { n: 0, h: 0, u: 0 }; for (const d of Object.values((AUD && AUD.dias) || {})) { const x = merc ? d.st && d.st[merc] : d[k]; if (x && x.n) { g.n += x.n; g.h += x.h; g.u += x.u || 0 } }
  if (!g.n) return `<div class="real-c"><span>📊 ${nom}</span><span class="sub">todavía sin resultados</span></div>`;
  const v = Math.round(100 + 100 * g.u / g.n), poco = g.n < 30 || g.h < 5;
  return `<div class="real-c"><span>📊 ${nom}: salieron <b>${g.h} de ${g.n}</b></span><span>de $100 volvieron <b class="${v >= 100 ? "pos" : "neg"}">$${v}</b>${poco ? ' <span class="sub">· pocos casos</span>' : ""}</span></div>` }
const realHtml = k => { const g = realDe(k); return g.n ? `<div class="glass nota-l real ${g.u < 0 ? "mal" : ""}"><span>Resultado real: salieron <b>${g.h} de ${g.n}</b> · <b class="${g.u >= 0 ? "pos" : "neg"}">${g.u >= 0 ? "+" : "−"}${Math.abs(Math.round(g.u))} unidades</b>${g.h < 5 ? ' <span class="sub">· muy pocos aciertos para confiar en el número</span>' : ""}</span></div>` : "" };
// Arqueros exigidos: en prueba, con el resultado de los que ya jugaron (arq-prueba.json, lo lleva el robot)
let ARQP = null;
async function cargarArqP() { const x = await gistRaw("arq-prueba.json"); if (x && JSON.stringify(x) !== JSON.stringify(ARQP)) { ARQP = x; if (["arqueros", "picks"].includes(vista)) rerender() } const h = await gistRaw("arq-historia.json"); if (h && JSON.stringify(h) !== JSON.stringify(ARQH)) { ARQH = h; if (["arqueros", "picks"].includes(vista)) rerender() } }
let ARQH = null;
// Prueba con cuotas de cierre de bet365: lo de ago–dic quedó fijo; lo nuevo lo suma el robot cada lunes con la regla ya cerrada
const roiH = c => { const r = Math.round(100 * c[2] / c[0]); return `<b class="${r >= 0 ? "pos" : "neg"}">${r >= 0 ? "+" : "−"}${Math.abs(r)}%</b>` };
function pruebaHtml() { const H = ARQH; if (!H || !H.antes) return ""; const a = H.antes.c, n = (H.nuevo && H.nuevo.c) || {}, f = (k, t) => a[k] ? `<tr><td>${t}</td><td class="n">${roiH(a[k])}<div class="sub">${a[k][1]} de ${a[k][0].toLocaleString("es-AR")}</div></td><td class="n">${n[k] ? roiH(n[k]) + `<div class="sub">${n[k][1]} de ${n[k][0]}</div>` : '<span class="sub">—</span>'}</td></tr>` : "";
  return `<details class="glass card"><summary><b>📊 ¿Paga de verdad?</b> <span class="sub">prueba con ${(H.antes.partidos + ((H.nuevo && H.nuevo.partidos) || 0)).toLocaleString("es-AR")} partidos</span></summary>
    <div class="sub" style="margin:8px 0">Jugando <b>todas</b> las líneas a la cuota de cierre de bet365, siempre la misma plata. Se actualiza sola cada lunes${H.hasta ? ` (hasta el ${H.hasta.slice(8, 10)}/${H.hasta.slice(5, 7)})` : ""}.${H.falla ? ` <b class="neg">⚠ La última no pudo sumar: ${esc(H.falla)}.</b>` : ""}</div>
    <div class="scroll"><table><thead><tr><th></th><th class="n">14/8 al 21/12</th><th class="n">Desde el 22/12</th></tr></thead><tbody>${f("alcanza", "🧤 Exigido 5+/6+, cuota alcanza")}${f("noAlcanza", "🧤 Exigido 5+/6+, no alcanza")}${f("arqTodos", "Cualquier arquero 4+ a 6+")}${f("rem3", "Remates 3+")}${f("rem4", "Remates 4+")}${f("arco2", "Al arco 2+")}${f("faltas2", "Faltas 2+")}</tbody></table></div>
    <div class="sub" style="margin-top:8px">La columna que vale es la de la derecha: la regla se armó mirando los datos de la izquierda. Control aparte, con la regla armada solo con datos hasta el 5/11: las cuotas que alcanzan dieron −2% hasta ahí y +51% (margen ±37) después. Cambia mucho según el período.</div></details>` }
const alcanza = x => x.lin.filter(q => (q.n === 5 || q.n === 6) && q.c && q.c >= q.min);
// Portada: los arqueros exigidos de hoy, primero los que ya tienen cuota que alcanza
function exigPortada() { const l = ((A.exig && A.exig.lista) || []).filter(x => okP(x.p)); if (!l.length) return ""; const o = l.slice().sort((a, b) => (alcanza(b).length > 0) - (alcanza(a).length > 0) || b.esp - a.esp);
  return `<article class="glass card arq-alta"><div class="cab"><div class="quien">🧤 Arqueros exigidos</div><button class="lnk" data-act="irVista" data-v="arqueros">Ver ${l.length > 1 ? "los " + l.length : "más"} ›</button></div>
    ${o.slice(0, 3).map(x => { const q = alcanza(x), z = x.lin.find(q => q.n === 5); return `<div class="exq"><div><b>${esc(x.j.n)}</b> <span class="sub">(${esc(x.p.eq[x.j.eq].n)}) vs ${esc(x.p.eq[1 - x.j.eq].n)} · ${hora(x.p.hora)}</span></div><div class="sub">${q.length ? q.map(q => `<b class="pos">✅ ${q.n}+ @${fmtC(q.c)} alcanza</b> (mínimo @${fmtC(q.min)})`).join(" · ") : `5+ desde <b>@${fmtC(z.min)}</b>${z.c ? ` · bet365 paga @${fmtC(z.c)}: no alcanza` : " · todavía sin cuota"}`}</div></div>` }).join("")}</article>` }
let ARQ_IR = null; // arqueros ("partido|jugador") que anunciaba el aviso que tocaste: van primeros y marcados
const esIr = x => !!ARQ_IR && ARQ_IR.includes(x.p.id + "|" + x.j.id);
function exigidosHtml() {
  const X = A.exig || { lista: [], combos: [] }, l = X.lista.filter(x => okP(x.p)).sort((a, b) => esIr(b) - esIr(a)), cs = X.combos.filter(c => c.xs.every(x => okP(x.p)));
  const T = ARQP && ARQP.t, res = T && T.n ? `Desde el 22/12: ${T.n} arqueros · 5+ salió en <b>${T.h5}</b> (${pct(T.h5 / T.n)}; la app esperaba ${pct(T.e5 / T.n)})${T.cn ? ` · con cuota: ${T.ch} de ${T.cn} líneas, <b class="${T.cu >= 0 ? "pos" : "neg"}">${T.cu >= 0 ? "+" : "−"}${Math.abs(Math.round(T.cu * 10) / 10)} unidades</b>` : ""}` : "Todavía sin resultados: arranca hoy.";
  const faltan = ARQ_IR && A.exig ? ARQ_IR.filter(k => !l.some(x => x.p.id + "|" + x.j.id === k)).map(k => { const [m, i] = k.split("|"), p = D.partidos.find(p => String(p.id) === m), j = p && (p.j || []).find(j => String(j.id) === i); return j ? j.n : "" }) : [];
  return `<article class="glass card arq-alta"><div class="quien">🧤 Arqueros exigidos</div>${faltan.length ? `<div class="dato" id="arq-no" style="display:block;margin-top:8px"><b>${esc(faltan.filter(Boolean).join(" y ") || "El arquero del aviso")}</b> ya no está en la lista: empezó el partido o cambió la formación.</div>` : ""}
    <div class="sub" style="margin:4px 0 8px">Los que más van a tener que atajar. El porcentaje es lo que hicieron 3.053 arqueros en la misma situación.${(c => c ? `<br>Con cuota mínima, 5+ y 6+ dieron ${roiH(c)} en ${c[0]} líneas: <b>prometedor, no confirmado</b>. Montos chicos y siempre iguales.` : "")(ARQH && ARQH.antes && ARQH.antes.c.alcanza)}<br>Solo valen las que dicen <b class="pos">alcanza</b>; te aviso al celular cuando aparece una.<br>${res}</div>
    ${l.length ? l.slice(0, 8).map(x => `<div class="exq${esIr(x) ? " del-aviso" : ""}"${esIr(x) ? ` id="arq-ir-${esc(x.p.id)}"` : ""}>${esIr(x) ? `<span class="da-t">Lo que te avisé</span>` : ""}<div><b>${esc(x.j.n)}</b> <span class="sub">(${esc(x.p.eq[x.j.eq].n)}) vs ${esc(x.p.eq[1 - x.j.eq].n)} · ${hora(x.p.hora)}</span></div><div class="sub">espero <b>${r1(x.esp)}</b> atajadas${x.p.xi === "confirmed" ? " · titular confirmado" : " · XI sin confirmar"}</div>
      <div class="exl">${x.lin.filter(q => q.n >= 4 && q.n <= 7).map(q => `<div><b>${q.n}+</b><span>${pct(q.pr)}</span>${q.c ? `<span class="${q.c >= q.min ? "pos" : "neg"}">@${fmtC(q.c)} ${q.c >= q.min ? "alcanza" : `mín. @${fmtC(q.min)}`}</span>` : `<span class="sub">desde @${fmtC(q.min)}</span>`}</div>`).join("")}</div></div>`).join("") : `<div class="sub">Hoy no quedan arqueros con 3,3 atajadas esperadas o más.</div>`}
    ${cs.map(c => `<div class="dato" style="margin-top:8px;display:block">⏱️ Mismo horario, ${hora(c.xs[0].p.hora)}: ${c.xs.map(x => `<b>${esc(x.j.n)}</b> <span class="sub">(${esc(x.p.eq[x.j.eq].n)})</span> 5+`).join(" + ")}<br><span class="sub">Sale 1 de cada ${Math.round(1 / c.pr)} · ${c.c ? `paga @${fmtC(c.c)}: ${c.c >= c.min ? '<b class="pos">alcanza</b>' : '<b class="neg">no alcanza</b>'}` : `tendría sentido desde <b>@${fmtC(c.min)}</b>`}</span></div>`).join("")}</article>`;
}
function cashoutHtml() {
  const ts = (A.cashout || []).filter(t => t.ps.every(okP));
  if (!ts.length) return "";
  return barra("cashout", "🧲 Cash out · en prueba", ts.length, ts.length) + ayuda("Bloques de 3 patas muy seguras (faltas, recibidas, barridas, al arco, remates 1+/2+) en 3–4 partidos del mismo horario.", "Copia la forma de tus tickets que más cobraron: no apunta a ganarlo entero sino a que los bloques se cumplan temprano y el cash out suba.<br><br>Backtest con los últimos ~40 partidos de 24.445 jugadores: cada bloque de 3 sale 59%. Con 4 bloques: <b>13% sale entera</b> y <b>33% queda 3 de 4</b> (zona de cash out). Con 3 bloques: 21% entera, 43% 2 de 3.<br><br><b>En prueba:</b> con las cuotas que suelen pagar estas patas (del 8 al 21/12), los bloques de 3 patas fáciles perdieron 29%.<br><br>Las cuotas de estas patas casi nunca están en los datos: la cuota es estimada. Cuando lo armes, cargá el ticket con la cuota real y la app aprende cuánto paga cada casa.") + listaReg(ts, t => t.patas, tarjetaTecho, t => "🧲 Cash out", "cashout");
}
function techitosHtml() {
  const ts = (A.techitos || []).filter(t => t.ps.every(okP));
  if (!ts.length) return "";
  return barra("techito", "🎯 Techitos dobles · experimental", ts.length, ts.length) + ayuda("3 atacantes de cada partido, combinando dos partidos que arrancan a la misma hora.", "Cada bloque es un Crear Apuesta de 3 atacantes (de cualquiera de los dos equipos) con los mismos filtros del Techo, de @6 a @60 sueltas. Se combinan dos partidos del mismo horario (±20 min) para que avancen juntos y puedas seguir el cash out.<br><br>Es una prueba: en Registro → 🤖 La app vas a ver cuántos salieron y cuánto estaban cumplidos al 60' y al 75'. Stake chico.") + listaReg(ts, t => t.patas, tarjetaTecho, t => "🎯 Techito doble", "techito");
}
function arqAltaHtml() {
  const X = A.arqAlta; if (!X) return "";
  const ex = new Set(((A.exig && A.exig.lista) || []).map(x => x.p.id + "|" + x.j.id)), va = x => okP(x.e.p) && !ex.has(x.e.p.id + "|" + x.e.j.id); // los exigidos ya tienen su propia cuota mínima: no mostrar dos distintas
  const l = X.lista.filter(va), cs = X.combos.filter(c => c.patas.every(va));
  if (!l.length) return "";
  const nom = x => `🧤 <b>${esc(x.e.j.n)}</b> <span class="sub">(${esc(x.e.p.eq[x.e.j.eq].n)})</span> ${x.e.L + 0.5}+${x.c ? ` @${fmtC(x.c)}` : ""}`;
  const val = v => v == null ? "" : `<span class="val ${v >= 1.05 ? "si" : v >= 0.95 ? "mas" : "no"}">${v >= 1.05 ? "✅ valor" : v >= 0.95 ? "➖ justa" : "❌ no paga"} ${v.toFixed(2).replace(".", ",")}</span>`;
  const conC = l.some(x => x.c);
  return `<article class="glass card arq-alta"><div class="quien">🧤 Arqueros para la alta</div>
    <div class="sub" style="margin:4px 0 8px">Atajadas alternativas de bet365 (3+, 4+, 5+). ${conC ? "Con la <b>cuota real de bet365</b> cuando ya la publicó: <b>valor</b> = chance × cuota (más de 1 = paga más de lo que debería)." : "Todavía sin cuotas de bet365: te digo <b>desde qué cuota conviene</b>."}</div>
    <div class="scroll"><table><thead><tr><th>Arquero</th><th class="n">Línea</th><th class="n">Chance</th><th class="n hm">Últ. 10</th><th class="n">bet365</th></tr></thead><tbody>
    ${l.slice(0, 10).map(x => `<tr><td>${esc(x.e.j.n)}<div class="sub">${esc(x.e.p.eq[x.e.j.eq].n)} vs ${esc(x.e.p.eq[1 - x.e.j.eq].n)} · ${hora(x.e.p.hora)}${x.e.j.tit ? "" : " · XI sin confirmar"}</div></td><td class="n"><b>${x.e.L + 0.5}+</b></td><td class="n">${pct(x.pr)}</td><td class="n hm">${x.e.W[10].h}/${x.e.W[10].n}</td><td class="n">${x.c ? `<b>@${fmtC(x.c)}</b><div>${val(x.valor)}</div>` : `<span class="sub">desde</span> <b>@${fmtC(x.minC)}</b>`}</td></tr>`).join("")}
    </tbody></table></div>
    ${cs.map(c => `<div class="dato" style="margin-top:8px;display:block">${c.segura === 2 ? "💵 Con cuota " : c.segura ? "🛡️ Segura " : "🚀 "}${c.patas.length === 2 ? "doble" : "triple"}${c.hora ? ` <span class="sub">· todos a las ${hora(new Date(c.hora).toISOString())}</span>` : ""}: ${c.patas.map(nom).join(" + ")}<br><span class="sub">Sale ~1 en ${Math.round(1 / c.prob)} · ${c.cuota ? `bet365 paga <b>@${fmtC(c.cuota)}</b> ${val(c.valor)}` : `conviene si bet365 paga <b>@${fmtC(c.minC)}</b> o más`}</span></div>`).join("")}
  </article>`;
}
function vArqueros() {
  const gs = A.arq.filter(g => okP(g.p));
  if (!gs.length) return exigidosHtml() + pruebaHtml() + `<div class="glass vacio">Sin arqueros titulares en los partidos que quedan.</div>`;
  return exigidosHtml() + pruebaHtml() + arqAltaHtml() + realHtml("arqS") + ayuda("La cuota de bet365 llega sola cuando la casa la publica (Odds-API). Si no está, cargala vos y se calcula el edge.", "<b>Valor ≥</b> es la cuota mínima para tener +3 pts de edge. Un gol no cuenta como atajada: el partido ideal es el que el rival ataca mucho y no la mete.") + `<div class="grid">` + gs.map(g => {
    const T = g.p.eq[g.j.eq], R = g.p.eq[1 - g.j.eq], e0 = g.evs[0];
    const filas = g.evs.map(x => { const k = FB.clave(x.p, x.j, x.s, x.L); return `<tr class="${x.mejorEscalon ? "mejor" : ""}"><td><b>${x.L + 0.5}+</b>${x.mejorEscalon ? " ★" : ""}</td><td class="n hm">${x.W[10].h}/${x.W[10].n}</td><td class="n">${x.W[40].h}/${x.W[40].n} <span class="sub">${pct(x.hit)}</span></td><td class="n hm">${x.sede.h}/${x.sede.n}</td><td class="n">${x.desde ? fmtC(x.desde) : "–"}</td><td class="n"><input class="miC" data-k="${esc(k)}" inputmode="decimal" placeholder="cuota" value="${x.fuente === "tuya" ? x.cuota : ""}" aria-label="Cuota ${x.L + 0.5}+ atajadas"></td><td class="n">${x.cuota ? edgeTxt(x) : ""}</td></tr>` }).join("");
    return `<article class="glass card"><div class="cab"><div class="tit"><div class="quien">🧤 ${esc(g.j.n)}</div><div class="club">${escudo(T)}${esc(T.n)} <span class="sub">· Arquero</span></div><div class="donde">vs ${escudo(R, "m")}${esc(R.n)} (${T.local ? "local" : "visitante"}) · ${hora(g.p.hora)} · ${esc(g.p.liga)}</div><div class="chips-c">${xiChip(g.p, g.j)}${g.mejor ? claseB(g.mejor.clase) : '<span class="badge c-sin">Cargá cuotas</span>'}</div></div>${anillo(g.mejor && g.mejor.pj ? g.mejor.pj.v : null, g.mejor ? porQue(g.mejor) : "")}</div>
    ${serieHtml(e0)}
    <div class="dato"><span>Promedio últ. 40 <b>${r1(e0.avg)}</b></span><span>Últ. 20 <b>${r1(e0.avg20)}</b></span><span>${e0.n} partidos</span></div>
    ${fila("🎯", "Cruce:", esc(g.cr.txt) + ` <span class="sub">(${esc(g.cr.lado)})</span>`)}${tagsLec(A.lecturas[g.p.id], e0)}
    ${alertasHtml(e0.alertas.filter(a => sinXI(a) && !/racha|bajón|cambia/.test(a)))}
    <div class="scroll" style="margin-top:8px"><table><thead><tr><th>Línea</th><th class="n hm">Últ. 10</th><th class="n">Últ. 40</th><th class="n hm">${e0.sedeTxt === "de local" ? "Local" : "Visit."}</th><th class="n">Valor ≥</th><th class="n">Cuota</th><th class="n">Edge</th></tr></thead><tbody>${filas}</tbody></table></div>
    ${g.mejor ? `<div class="sub" style="margin-top:8px">Mejor escalón con tus cuotas: <b>${g.mejor.L + 0.5}+ atajadas</b> @${fmtC(g.mejor.cuota)} · edge ${pts(g.mejor.edge)}</div>` : ""}
    ${fila("🔁", "Suplente+", esc(g.sup.txt))}</article>`;
  }).join("") + "</div>";
}
/* ---------- Campeo de cuotas: el robot mira un partido y avisa cuando bet365 abre los mercados de jugadores ---------- */
let CAMP = { q: "", act: [], ts: 0 };
const campTok = t => FB.normT(String(t || "").replace(/https?:\/\/\S*?cuotas-de-partido\//, "").replace(/\/\d+\/?.*$/, "").replace(/[-\/]/g, " ")).split(/\s+/).filter(w => w.length >= 3 && !/^(fc|cf|club|sc|ac|eredivisie|premier|league|liga|serie|bundesliga|ligue|copa|cup|vs|https|www|betano|bet|cuotas|partido)$/.test(w));
function campCands() {
  const tk = campTok(CAMP.q); if (!tk.length) return [];
  const todos = [...(D ? D.partidos : []), ...Object.values(FUT || {}).flatMap(x => (x && x.partidos) || [])].filter(p => Date.parse(p.hora) > Date.now() - 5 * 60e3);
  const vistos = new Set(), out = [];
  for (const p of todos) { if (vistos.has(p.id)) continue; vistos.add(p.id);
    const igual = (w, v) => v === w || (w.length >= 5 && v.length >= 5 && (v.startsWith(w) || w.startsWith(v)));
    const eqs = p.eq.filter(e => FB.normT(e.n).split(/\s+/).some(v => tk.some(w => igual(w, v)))).length; // cuántos de los dos equipos nombra
    if (eqs) out.push([eqs, p]) }
  out.sort((a, b) => b[0] - a[0] || Date.parse(a[1].hora) - Date.parse(b[1].hora));
  const r = out.slice(0, 6).map(x => x[1]); r.ambos = out.length && out[0][0] === 2; return r;
}
async function campActivos(forzar) {
  const tok = ls("ghTok", ""); if (!tok || (!forzar && Date.now() - CAMP.ts < 60e3)) return; CAMP.ts = Date.now();
  try { const j = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol-campeo.yml/runs?per_page=30", { headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" } }).then(r => r.json());
    const vis = new Set(), oc = ls("fb2_campOc", []); CAMP.act = [];
    for (const r of j.workflow_runs || []) { const m = (r.display_title || "").match(/^Campeo (\d+) · (.*)$/); if (!m || vis.has(m[1])) continue; vis.add(m[1]);
      if (r.status !== "completed") CAMP.act.push({ mid: m[1], txt: m[2], run: r.id });
      else if (m[1] !== "0" && r.conclusion === "success" && Date.now() - Date.parse(r.created_at) < 36 * 3600e3 && !oc.includes(String(r.id))) CAMP.act.push({ mid: m[1], txt: m[2], run: r.id, listo: 1 }) } // ya avisó: queda con sus links hasta que lo quites
    const c = $("campAct"); if (c) c.innerHTML = campActHtml() } catch (e) { COMUN.anota("campActivos", e) }
}
// Links del partido en cada casa: el que pegaste de Betano y los que trae la app (LudoProps)
const campLinks = (mid, txt) => { const g = ls("fb2_campL", {})[mid === "0" ? "t:" + txt : mid] || {}, p = [...(D ? D.partidos : []), ...Object.values(FUT || {}).flatMap(x => (x && x.partidos) || [])].find(x => String(x.id) === String(mid)), c = (p && p.casas) || {};
  return { betano: g.betano || (c.betano && c.betano.u) || "", b365: g.b365 || (c.b365 && c.b365.u) || "" } };
const linksHtml = (mid, txt) => { const L = campLinks(mid, txt); return [L.betano ? `<a class="btn s" href="${esc(L.betano)}" target="_blank" rel="noopener">Betano ↗</a>` : "", L.b365 ? `<a class="btn s" href="${esc(L.b365)}" target="_blank" rel="noopener">bet365 ↗</a>` : ""].join("") };
const campActHtml = () => CAMP.act.length ? CAMP.act.map(a => `<div class="dato" style="margin-top:6px"><div style="display:flex;justify-content:space-between;align-items:center"><span>🔔 ${esc(a.txt)} <span class="sub">· ${a.listo ? "✅ ya te avisé" : a.mid === "0" ? "esperando que LudoProps cargue el partido" : "mirando remates"}</span></span><button class="lnk" data-act="${a.listo ? "campOc" : "campStop"}" data-run="${a.run}">${a.listo ? "Quitar" : "Dejar de mirar"}</button></div><div class="acciones" style="margin-top:6px">${a.mid !== "0" ? `<button class="btn s" data-act="prevAbrir" data-mid="${a.mid}">🔭 Previa</button>` : ""}${linksHtml(a.mid, a.txt)}</div></div>`).join("") : "";
// Título legible desde el link de Betano: "feyenoord-rotterdam-fc-twente-enschede-eredivisie" → "Feyenoord Rotterdam Fc Twente Enschede"
const campTitulo = q => String(q).replace(/^.*cuotas-de-partido\//, "").replace(/\/.*$/, "").replace(/-(eredivisie|premier-league|laliga|serie-a|bundesliga|ligue-1|liga-profesional|copa|champions-league|europa-league|conference-league)$/, "").split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const campIgual = () => /betano\.bet\.ar\/cuotas-de-partido\//.test(CAMP.q) ? `<div class="dato" style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;gap:8px"><span>${esc(campTitulo(CAMP.q))}<br><span class="sub">El robot lo busca en LudoProps cada hora y, cuando aparece, lo mira igual</span></span>${CAMP.act.some(a => a.mid === "0" && a.txt === campTitulo(CAMP.q)) ? `<span class="sub">🔔 ya lo espero</span>` : `<button class="btn s" data-act="campeo" data-mid="0" data-txt="${esc(campTitulo(CAMP.q))}" data-hora="">🔔 Avisame igual</button>`}</div>` : "";
const campResHtml = () => { const cs = campCands(), link = /betano\.bet\.ar\//.test(CAMP.q); return CAMP.q.trim() ? (link && !cs.ambos ? `<div class="sub" style="margin-top:6px">⚠️ Ese partido todavía no está cargado en la app (trae hoy y los próximos días).</div>` + campIgual() + (cs.length ? `<div class="sub" style="margin-top:8px">Otros partidos de esos equipos (no los elijas si no es el que querés):</div>` : "") : "") + (cs.length ? cs.map(p => `<div class="dato" style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;gap:8px"><span>${esc(p.eq[0].n)} vs ${esc(p.eq[1].n)}<br><span class="sub">${new Date(p.hora).toLocaleString("es-AR", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} · ${esc(p.liga || "")}</span></span>${CAMP.act.some(a => a.mid === String(p.id)) ? `<span class="sub">🔔 ya lo miro</span>` : `<button class="btn s" data-act="campeo" data-mid="${p.id}" data-txt="${esc(p.eq[0].n + " vs " + p.eq[1].n)}" data-hora="${esc(p.hora)}">🔔 Avisame</button>`}</div>`).join("") : link ? "" : `<div class="sub" style="margin-top:6px">No encuentro ese partido entre los de hoy y los próximos días que tiene la app.</div>`) : "" };
function campeoHtml() {
  campActivos();
  return `<div class="glass" style="padding:12px 14px;margin-bottom:10px"><b>🔔 Avisame cuando abran los mercados</b>
    <div class="sub" style="margin:2px 0 8px">Pegá el link de Betano o escribí un equipo. El robot mira el partido cada minuto y te avisa al celu cuando bet365 abre <b>remates</b> o <b>remates al arco</b> (con unos minutos de demora respecto de la casa). Tocando el aviso vas directo al partido en la casa.</div>
    <input id="campQ" value="${esc(CAMP.q)}" placeholder="Link de Betano o equipo" autocomplete="off" style="width:100%">
    <div id="campRes">${campResHtml()}</div><div id="campAct">${campActHtml()}</div></div>`;
}
/* ---------- Previa (vista extendida de un partido): tus patas, formación probable u oficial, gráficos y lo mejor ---------- */
const sigueReg = r => r.estado === "cashout" && !r.sinCO && r.patas.some(p => p.res == null && !p.nulo);
let PREV = { mid: ls("fb2_prev", null), grupo: ls("fb2_prevG", null) }, PREV_A = {};
function prevDatos(mid) {
  for (const Dx of [D, ...Object.values(FUT || {})]) { const p = Dx && (Dx.partidos || []).find(x => String(x.id) === String(mid)); if (!p) continue;
    const Ax = Dx === D ? A : (PREV_A[Dx.fecha] = PREV_A[Dx.fecha] || (() => { try { return FB.analizar(Dx, MIS, calK().f) } catch (e) { return null } })());
    return { Dx, Ax, p } }
  return null;
}
function misPatasEn(mid) { const out = []; REG.filter(r => r.estado === "pendiente" || sigueReg(r)).forEach(r => r.patas.forEach(pt => { if (String(pt.mid) === String(mid)) out.push({ r, pt }) })); return out }
function formacionHtml(p, mios) {
  const conf = p.xi === "confirmed", POS = ["POR", "DEF", "MED", "DEL"];
  const eqHtml = k => {
    let js = (p.j || []).filter(j => j.eq === k && j.tit && !j.baja);
    if (js.length < 9) js = (p.j || []).filter(j => j.eq === k && !j.baja).map(j => [j, ((j.ti || "").slice(0, 5).match(/1/g) || []).length]).sort((a, b) => b[1] - a[1]).slice(0, 11).map(x => x[0]); // sin XI: los que más arrancaron últimamente
    const filas = POS.map(pos => js.filter(j => (j.pos || "MED") === pos)).filter(f => f.length);
    const chip = j => `<span class="fj${mios.has(String(j.id)) ? " mio" : ""}">${esc(j.n.split(" ").slice(-1)[0])}</span>`;
    return `<div class="cancha-eq"><div class="sub" style="margin-bottom:4px">${escudo(p.eq[k], "m")}<b>${esc(p.eq[k].n)}</b></div>${(k ? filas.slice().reverse() : filas).map(f => `<div class="fila">${f.map(chip).join("")}</div>`).join("")}</div>`;
  };
  const fuera = conf ? [...mios].filter(id => { const j = (p.j || []).find(x => String(x.id) === id); return !j || !j.tit }) : [];
  return `<div class="glass card"><div class="quien">${conf ? "✅ Formación oficial" : "🟡 Formación probable"}</div><div class="sub" style="margin:2px 0 8px">${conf ? "Confirmada por el robot." : "Según los últimos partidos (se actualiza sola cuando salen los titulares)."} Tus jugadores van resaltados.</div>
    <div class="cancha">${eqHtml(0)}<div class="medio"></div>${eqHtml(1)}</div>
    ${fuera.length ? alertasHtml(fuera.map(id => { const x = misPatasEn(p.id).find(m => String(m.pt.pid) === id); return `${x ? x.pt.jug : "Un jugador tuyo"} no está en el XI oficial` })) : ""}</div>`;
}
function vPrevia() {
  if (!PREV.mid) {
    // Tus partidos por día (hoy abierto, los demás contraídos), cada día por horario
    const mids = {}; REG.filter(r => r.estado === "pendiente" || sigueReg(r)).forEach(r => r.patas.forEach(pt => { const k = pt.mid || (pt.cal && "c" + pt.cal); if (k && pt.hora && pt.res == null) (mids[k] = mids[k] || { n: 0, hora: pt.hora, txt: (pt.eqn || []).join(" vs "), mid: pt.mid }).n++ }));
    const tuyos = Object.entries(mids).filter(([, x]) => Date.parse(x.hora) > Date.now() - 3 * 3600e3).sort((a, b) => Date.parse(a[1].hora) - Date.parse(b[1].hora));
    const hoyF = fArt(new Date(Date.now()).toISOString()), dias = {}; tuyos.forEach(([k, x]) => (dias[fArt(x.hora)] = dias[fArt(x.hora)] || []).push([k, x]));
    const nomDia = f => f === hoyF ? "Hoy" : f === fArt(new Date(Date.now() + 864e5).toISOString()) ? "Mañana" : new Date(f + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "short" });
    const fila = ([k, x]) => `<button class="dato prev-it" data-act="prevAbrir" data-mid="${esc(x.mid || k)}"><span>${esc(x.txt || "Partido")}</span><span class="sub">${new Date(x.hora).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} · ${x.n} pata${x.n > 1 ? "s" : ""}</span></button>`;
    const hoy = (D ? D.partidos : []).filter(p => Date.parse(p.hora) > Date.now() - 2 * 3600e3 && !mids[p.id]).slice(0, 30);
    return `<div class="glass card"><div class="quien">🔭 Tus partidos</div><div class="sub" style="margin:2px 0 6px">Los de tus tickets abiertos, por día y horario. Tocá uno para ver la previa: tus patas, la formación, los gráficos y lo mejor del partido.</div>
      ${tuyos.length ? Object.entries(dias).map(([f, l], i) => `<details class="dia-g"${f === hoyF || (i === 0 && !dias[hoyF]) ? " open" : ""}><summary><b>${esc(nomDia(f))}</b><span class="sub">${l.length} partido${l.length > 1 ? "s" : ""} · ${l.reduce((a, [, x]) => a + x.n, 0)} patas</span></summary>${l.map(fila).join("")}</details>`).join("") : `<div class="sub">No tenés tickets abiertos con partidos por jugar.</div>`}</div>
      ${hoy.length ? `<div class="glass card"><div class="quien">Partidos de hoy</div>${hoy.map(p => `<button class="dato prev-it" data-act="prevAbrir" data-mid="${p.id}"><span>${esc(partidoTxt(p))}</span><span class="sub">${hora(p.hora)} · ${esc(p.liga)}</span></button>`).join("")}</div>` : ""}`;
  }
  // Ticket con varios partidos: una pestaña por partido, para pasar de uno a otro sin volver
  const corto = n => String(n).split(/\s+/).find(w => w.length > 2 && !/^(fc|cf|ad|sc|ac|afc|ssc|cd|ud|rc|sv|fk|vfb|vfl|rcd|club|real|1\.)$/i.test(w)) || n; // "AD Ceuta FC" → "Ceuta"
  const nomM = m => { const X1 = prevDatos(m); if (X1) return X1.p.eq.map(e => corto(e.n)).join(" – "); const pt = REG.flatMap(r => r.patas).find(p => String(p.mid || (p.cal && "c" + p.cal)) === m); return pt && pt.eqn ? pt.eqn.map(corto).join(" – ") : "Partido" };
  const grupo = PREV.grupo && PREV.grupo.length > 1 ? `<div class="fil prev-g">${PREV.grupo.map(m => `<button class="${m === String(PREV.mid) ? "on" : ""}" data-act="prevAbrir" data-mid="${esc(m)}" data-mids="${esc(PREV.grupo.join(","))}">${esc(nomM(m))}</button>`).join("")}</div>` : "";
  const X = prevDatos(PREV.mid), volver = `<button class="lnk" data-act="prevVolver" style="margin:0 0 8px">← Todos los partidos</button>` + grupo;
  if (!X) return volver + `<div class="glass vacio">Ese partido todavía no está cargado en la app (trae hoy y los próximos días). Cuando el robot lo lea, aparece acá.</div>`;
  const { Ax, p } = X, mias = misPatasEn(p.id), mios = new Set(mias.map(m => String(m.pt.pid)).filter(x => x !== "undefined"));
  const L = campLinks(String(p.id), partidoTxt(p)), xi = p.xi === "confirmed" ? '<span class="xi xi-ok" style="margin:0">✅ XI confirmado</span>' : p.xiL ? '<span class="xi xi-ok" style="margin:0">✅ Salió ' + esc([0, 1].filter(k => p.xiL[k]).map(k => p.eq[k].n).join(" y ")) + "</span>" : p.xi === "predicted" ? '<span class="xi xi-prob" style="margin:0">🟡 XI probable</span>' : '<span class="xi xi-ult" style="margin:0">XI sin confirmar</span>';
  const camp = CAMP.act.find(a => a.mid === String(p.id));
  const cab = `<div class="glass card"><div class="quien">${vsHtml(p)}</div><div class="donde">${hora(p.hora)} · ${esc(p.liga)}${p.arb ? " · Árbitro " + esc(p.arb.n) : ""}</div><div class="chips-c">${xi}</div>
    <div class="acciones" style="margin-top:8px">${L.betano ? `<a class="btn s" href="${esc(L.betano)}" target="_blank" rel="noopener">Betano ↗</a>` : ""}${L.b365 ? `<a class="btn s" href="${esc(L.b365)}" target="_blank" rel="noopener">bet365 ↗</a>` : ""}${camp ? `<span class="sub">🔔 ${camp.listo ? "ya te avisé" : "mirando remates"}</span>` : Date.parse(p.hora) > Date.now() ? `<button class="btn s" data-act="campeo" data-mid="${p.id}" data-txt="${esc(partidoTxt(p))}" data-hora="${esc(p.hora)}">🔔 Avisame cuando abran</button>` : ""}</div></div>`;
  const tus = mias.length ? `<div class="glass card"><div class="quien">🎟️ Tus patas en este partido</div>${[...new Set(mias.map(m => m.r))].map(r => `<div class="dato" style="display:block;margin-top:6px"><b>${plata(r.stake)}</b> ${esc(r.tipo || "")} ${casaTag(r.casa || "Otra")} <span class="sub">@${fmtC(r.cuota)}</span><br>${mias.filter(m => m.r === r).map(m => `${esc(m.pt.jug)} <b>${esc(m.pt.sel)}</b>`).join(" · ")}</div>`).join("")}</div>` : "";
  // Gráfico de cada jugador tuyo en su mercado y línea
  const graf = Ax ? mias.map(m => { const es = Ax.todos.filter(e => String(e.j.id) === String(m.pt.pid) && e.p.id === p.id && e.s === m.pt.s); const e = es.find(x => x.L === m.pt.L) || es[0]; return e ? `<div class="glass card"><div class="quien">${escudo(eqDe(e), "m")}${esc(e.j.n)} <span class="sub">${posP(e.j.pos)} ${esc(m.pt.sel)} · acierta ${pct(e.hit)}</span></div>${graficoJug(e)}</div>` : "" }).join("") : "";
  // Lo mejor del partido
  const top = Ax ? Ax.picks.filter(e => e.p.id === p.id).slice(0, 6) : [], arq = Ax && Ax.arqAlta ? Ax.arqAlta.lista.filter(x => x.e.p.id === p.id) : [];
  const mejor = top.length || arq.length ? `<div class="glass card"><div class="quien">⭐ Lo mejor de este partido</div>
    ${top.map(e => `<div class="pata lente"><div class="pata-cab"><b>${escudo(eqDe(e), "m")}${esc(e.j.n)}</b><span>${selI(e.s, e.L)} <b>@${fmtC(e.cuota)}</b></span></div><div class="sub">${posP(e.j.pos)} ${esc(eqDe(e).n)} · ${pct(e.hit)} en los últ. 40 · edge ${pts(e.edge)}</div></div>`).join("")}
    ${arq.map(x => `<div class="pata lente"><div class="pata-cab"><b>🧤 ${esc(x.e.j.n)}</b><span>${x.e.L + 0.5}+ atajadas</span></div><div class="sub">${esc(eqDe(x.e).n)} · chance ${pct(x.pr)} · ${x.c ? `bet365 <b>@${fmtC(x.c)}</b> · valor ${x.valor.toFixed(2).replace(".", ",")}${x.valor >= 1.05 ? " ✅" : x.valor < 0.95 ? " ❌" : ""}` : `conviene desde <b>@${fmtC(x.minC)}</b>`}</div></div>`).join("")}</div>` : "";
  return volver + cab + tus + formacionHtml(p, mios) + graf + mejor;
}
function vPartidos() {
  const ps = A.equipos.filter(q => okP(q.p));
  if (!ps.length) return campeoHtml() + `<div class="glass vacio">No quedan partidos con datos.</div>`;
  const N = { remates: "Remates", al_arco: "Al arco", corners: "Córners", faltas: "Faltas", tarjetas: "Tarjetas" };
  const xiTxt = p => p.xi === "confirmed" ? '<span class="xi xi-ok" style="margin:0">✅ XI confirmado' + (p.xiTs ? " " + new Date(p.xiTs).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : "") + (p.xiSrc === "espn" ? " · ESPN" : p.xiSrc === "club" ? " · foto del club" : "") + "</span>" : p.xiL ? '<span class="xi xi-ok" style="margin:0">✅ Salió ' + esc([0, 1].filter(k => p.xiL[k]).map(k => p.eq[k].n).join(" y ")) + "</span>" : p.xi === "predicted" ? '<span class="xi xi-prob" style="margin:0">🟡 XI probable</span>' : '<span class="xi xi-ult" style="margin:0">⚪ Sin XI probable</span>';
  return campeoHtml() + ayuda("Proyección por equipo, lectura del partido y patas con edge.", "Proyección = promedio de lo que genera cada equipo y lo que concede el rival (últimos 10 mezclados con su condición de local o visitante). Comparala con la línea de bet365.") + '<div class="grid">' + ps.map(q => {
    const p = q.p, top = A.picks.filter(e => e.p.id === p.id).slice(0, 4);
    const bajas = p.eq.flatMap(e => (e.bajas || []).map(b => e.n + ": " + b.n + (b.v ? " (" + b.v + ")" : "")));
    const b365 = p.casas && p.casas.b365 && p.casas.b365.e === "ok" && p.casas.b365.u;
    return `<article class="glass card partido"><div class="cab"><div class="tit"><div class="quien">${vsHtml(p)}</div><div class="donde">${hora(p.hora)} · ${esc(p.liga)}${p.arb ? " · Árbitro " + esc(p.arb.n) + " (" + r1(p.arb.am) + " amarillas)" : ""}</div><div class="chips-c">${xiTxt(p)}<span class="tag">${esc(q.A.forma.join(""))} · ${esc(q.B.forma.join(""))}</span></div></div></div>
    ${tagsLec(q.lec) || '<div class="lec"><span aria-hidden="true">🧭</span><span>Sin sesgo claro de asedio ni de partido abierto.</span></div>'}
    ${PV(5) ? `<div class="duelo" role="table" aria-label="Proyección">${q.filas.map(f => { const m = Math.max(+f.pa, +f.pb) || 1; return `<div class="dl" role="row"><b role="cell" class="${+f.pa > +f.pb ? "mas" : ""}">${f.pa}</b><span class="dl-a"><i style="--v:${+f.pa / m}"></i></span><span class="dl-n" role="rowheader">${N[f.s]}<small>${f.tot}</small></span><span class="dl-b"><i style="--v:${+f.pb / m}"></i></span><b role="cell" class="${+f.pb > +f.pa ? "mas" : ""}">${f.pb}</b></div>` }).join("")}</div>` : `<table class="proy" style="margin-top:10px"><thead><tr><th style="width:28%">Proyección</th><th class="n">${escudo(q.A, "m")}<span class="nom">${esc(q.A.n)}</span></th><th class="n">${escudo(q.B, "m")}<span class="nom">${esc(q.B.n)}</span></th><th class="n" style="width:17%">Total</th></tr></thead><tbody>${q.filas.map(f => `<tr><td>${N[f.s]}</td><td class="n">${f.pa}</td><td class="n">${f.pb}</td><td class="n"><b>${f.tot}</b></td></tr>`).join("")}</tbody></table>`}
    ${bajas.length ? alertasHtml(["Bajas: " + bajas.join(" · ")]) : ""}
    ${top.length ? `<div class="blq"><h3>Patas con edge</h3>${top.map(e => `<div class="pata lente"><div class="pata-cab"><b>${escudo(eqDe(e), "m")}${esc(e.j.n)}</b><span>${selI(e.s, e.L)} <b>@${fmtC(e.cuota)}</b></span></div><div class="sub">${pct(e.hit)} en los últ. 40 · edge ${pts(e.edge)}${e.pj ? " · puntaje " + e.pj.v : ""}</div></div>`).join("")}</div>` : `<div class="sub" style="margin-top:8px">${Object.keys(p.q || {}).length ? "Sin patas con edge." : "Sin cuotas de jugador en LudoProps para este partido."}</div>`}
    <div class="acciones"><button class="btn s" data-act="prevAbrir" data-mid="${p.id}">🔭 Previa</button>${b365 ? `<a class="btn s" href="${esc(b365)}" target="_blank" rel="noopener">Abrir en bet365 ↗</a>` : ""}</div></article>`;
  }).join("") + "</div>";
}
/* ---------- Buscador de jugadores: ficha con el gráfico de cada mercado y línea (hoy y próximos días) ---------- */
let JB = { q: "", k: null, s: null, L: null }, JB_TODOS = null, JB_CARGANDO = 0, JB_IDX = null, JB_PARTES = {}, JB_H = {};
// Historial de jugadores que juntó el robot (también los que hoy no tienen partido cargado)
const gistRaw = f => fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/" + f + "?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
const parteJug = pid => "0123456789abcdef"[Math.abs([...String(pid)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 16];
async function jbHist(pid) {
  const k = parteJug(pid); if (!JB_PARTES[k]) JB_PARTES[k] = (await gistRaw(`jug-${k}.json`)) || {};
  const x = JB_PARTES[k][pid]; if (!x) return null;
  const D = { partidos: [{ id: "h" + pid, hora: (x.prox && x.prox.hora) || new Date(x.ts).toISOString(), liga: x.liga, eq: [{ n: x.eq, id: x.eqId, loc: x.loc }, { n: (x.prox && x.prox.riv) || "—" }], j: [{ id: pid, n: x.n, pos: x.pos, eq: "0", tit: "1", min: x.min, ti: x.ti, s: x.s, v: x.v || {} }] }] };
  FB.prep(D); const p = D.partidos[0], j = p.j[0], es = [];
  for (const s of Object.keys(j._s)) for (const L of (FB.LINEAS[s] || [])) {
    const t = j._s[s].filter(v => v != null), W = n => { const w = t.slice(0, n); return { h: w.filter(v => v > L).length, n: w.length, pct: w.length ? w.filter(v => v > L).length / w.length : 0 } };
    es.push({ p, j, s, L, W: { 5: W(5), 10: W(10), 20: W(20), 40: W(40) }, hit: W(40).pct, n: t.length, hist: x.ts });
  }
  return JB_H[pid] = es;
}
async function jbTodos() {
  if (JB_TODOS || JB_CARGANDO) return; JB_CARGANDO = 1;
  try { if (!JB_IDX) JB_IDX = (await gistRaw("jug-idx.json")) || {}; await traerFuturos(); const t = [...A.todos]; for (const f in FUT) { try { const Af = FB.analizar(FUT[f], MIS, calK().f); if (Af) t.push(...Af.todos) } catch (e) { COMUN.anota("jbTodos", e) } } JB_TODOS = t } finally { JB_CARGANDO = 0 }
  const c = $("jbRes"); if (c) c.innerHTML = jbResultados();
}
function jbResultados() {
  const tk = FB.normT(JB.q).split(/\s+/).filter(t => t.length > 1); if (!tk.length) return "";
  const vis = new Set(), xs = [];
  for (const e of (JB_TODOS || A.todos)) { const k = e.p.id + "|" + e.j.id; if (vis.has(k)) continue; const n = FB.normT(e.j.n + " " + eqDe(e).n); if (!tk.every(t => n.includes(t))) continue; vis.add(k); xs.push(e) }
  xs.sort((a, b) => new Date(a.p.hora) - new Date(b.p.hora));
  const ya = new Set(xs.map(e => String(e.j.id))), hist = Object.entries(JB_IDX || {}).filter(([pid, v]) => !ya.has(pid) && tk.every(t => FB.normT(v[0] + " " + v[1]).includes(t))).slice(0, 10);
  const hHtml = hist.map(([pid, v]) => `<button class="imp-cand" data-act="jbVer" data-k="h|${pid}"><b>${posP(v[2])}${esc(v[0])}</b><span class="sub">${esc(v[1])} · sin partido cargado · datos al ${new Date(v[4]).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}</span></button>`).join("");
  return xs.slice(0, 10).map(e => `<button class="imp-cand" data-act="jbVer" data-k="${e.p.id}|${e.j.id}"><b>${posP(e.j.pos)}${esc(e.j.n)}</b><span class="sub">${esc(eqDe(e).n)} · ${esc(partidoTxt(e.p))} · ${new Date(e.p.hora).toDateString() === new Date().toDateString() ? hora(e.p.hora) : new Date(e.p.hora).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }) + " " + hora(e.p.hora)}</span></button>`).join("")
    + hHtml || `<span class="sub">${JB_TODOS ? "No lo encuentro. El historial se va llenando con cada lectura del robot: si nunca apareció en un partido leído, todavía no está." : "Buscando también en los próximos días y en el historial…"}</span>`;
}
function jbFicha() {
  if (!JB.k) return "";
  const [mid, pid] = JB.k.split("|"), es = mid === "h" ? (JB_H[pid] || []) : (JB_TODOS || A.todos).filter(e => String(e.p.id) === mid && String(e.j.id) === pid);
  if (!es.length) { if (mid === "h") { jbHist(pid).then(() => rerender()); return `<div class="glass" style="padding:14px 16px;margin-top:10px"><span class="sub">Cargando historial…</span></div>` } return "" }
  const e0 = es[0], sts = [...new Set(es.map(e => e.s))];
  if (!sts.includes(JB.s)) { JB.s = sts.includes("remates") ? "remates" : sts[0]; JB.L = null }
  const ls = es.filter(e => e.s === JB.s).sort((a, b) => a.L - b.L);
  if (!ls.some(e => e.L === JB.L)) JB.L = (ls.find(e => e.clase === "valor") || ls.find(e => e.hit < 0.8) || ls[0]).L;
  const e = ls.find(x => x.L === JB.L);
  return `<div class="glass" style="padding:14px 16px;margin-top:10px">
    <div style="display:flex;align-items:center;gap:10px">${escudo(eqDe(e0), "m")}<div style="flex:1;min-width:0"><b style="font-size:var(--fs5)">${esc(e0.j.n)}</b> ${posP(e0.j.pos)}<div class="sub">${e0.hist ? `${esc(eqDe(e0).n)} · ${esc(e0.p.liga || "")} · sin partido cargado · últimos datos del ${new Date(e0.hist).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}` : `${esc(eqDe(e0).n)} · vs ${esc(rivDe(e0).n)} · ${new Date(e0.p.hora).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" })} ${hora(e0.p.hora)}${e0.j.tit ? "" : " · no es titular habitual"}`}</div></div><button class="lnk" data-act="jbX">✕</button></div>
    <div class="jb-ch">${sts.map(s => `<button class="chip ${s === JB.s ? "on" : ""}" data-act="jbS" data-s="${s}">${NOMBRE[s] || s}</button>`).join("")}</div>
    <div class="jb-ch">${ls.map(x => `<button class="chip ${x.L === JB.L ? "on" : ""}" data-act="jbL" data-l="${x.L}">${x.s === "tarjetas" ? "Recibe" : x.L + 0.5 + "+"}</button>`).join("")}</div>
    ${graficoJug(e)}
    <table class="jb-t"><thead><tr><th>Línea</th><th class="n">Últ. 10</th><th class="n">Últ. 40</th><th class="n">Justa</th><th class="n">bet365</th><th class="n">Betano</th><th></th></tr></thead><tbody>
    ${ls.map(x => `<tr class="${x.L === JB.L ? "on" : ""}"><td>${x.s === "tarjetas" ? "Recibe" : x.L + 0.5 + "+"}</td><td class="n">${x.W[10].h}/${x.W[10].n}</td><td class="n">${pct(x.hit)}</td><td class="n">${x.hit > 0.01 ? "@" + fmtC(1 / x.hit) : "–"}</td><td class="n">${x.b365 ? fmtC(x.b365) : "–"}</td><td class="n">${x.betano ? fmtC(x.betano) : "–"}</td><td class="sub">${{ valor: "✅", justa: "➖", floja: "⚠", mala: "❌" }[x.clase] || ""}</td></tr>`).join("")}</tbody></table></div>`;
}
function vExplorar() { return `<div class="glass" style="padding:12px 14px;margin-bottom:10px"><b>🔎 Buscar jugador</b><input id="jbQ" value="${esc(JB.q)}" placeholder="Nombre o equipo (hoy y próximos días)" autocomplete="off" style="width:100%;margin-top:6px"><div id="jbRes" class="imp-cands">${JB.k ? "" : jbResultados()}</div></div>${jbFicha()}` + vExplorar0() }
function vExplorar0() {
  const stats = Object.keys(LINEAS), lineas = LINEAS[EX.s] || [0.5];
  if (!lineas.includes(+EX.L)) EX.L = lineas[0];
  const q = (EX.q || "").trim().toLowerCase();
  const filas = A.todos.filter(e => e.s === EX.s && e.L === +EX.L && okP(e.p) && (!EX.cl || e.clase === EX.cl) && (!q || e.j.n.toLowerCase().includes(q) || partidoTxt(e.p).toLowerCase().includes(q)))
    .sort((a, b) => (b.edge ?? -9) - (a.edge ?? -9) || b.hit - a.hit).slice(0, 200);
  return `<div class="glass fil xf">
   <div><label for="exS">Mercado</label><select id="exS">${stats.map(s => `<option value="${s}" ${s === EX.s ? "selected" : ""}>${NOMBRE[s]}</option>`).join("")}</select></div>
   <div><label for="exL">Línea</label><select id="exL">${lineas.map(L => `<option value="${L}" ${L === +EX.L ? "selected" : ""}>${EX.s === "tarjetas" ? "Recibe" : (L + 0.5) + "+"}</option>`).join("")}</select></div>
   <div><label for="exC">Clase</label><select id="exC">${[["", "Todas"], ["valor", "✅ Valor"], ["justa", "➖ Justa"], ["floja", "⚠ Floja"], ["mala", "❌ Mala"], ["sin", "Sin cuota"]].map(([v, n]) => `<option value="${v}" ${v === EX.cl ? "selected" : ""}>${n}</option>`).join("")}</select></div>
   <div><label for="exQ">Buscar</label><input id="exQ" value="${esc(EX.q)}" placeholder="jugador o equipo" class="xb"></div>
  </div>
  <div class="glass card scroll"><table class="xt"><thead><tr><th>Jugador</th><th>Partido</th><th class="n">Últ. 10</th><th class="n">Últ. 20</th><th class="n">De titular</th><th class="n">Últ. 40</th><th class="n">Total</th><th class="n">Sin S+ (40)</th><th class="n">Sede</th><th class="n">bet365</th><th class="n">Edge</th><th>Clase</th></tr></thead>
  <tbody>${filas.map(e => `<tr><td class="xj"><b>${esc(e.j.n)}</b>${e.j.xiCambio === "entra" ? " ⬆" : ""}${e.j.tit ? "" : ' <span class="sub">(banco)</span>'}${e.alertas.some(a => /racha|bajón/.test(a)) ? " 📈" : ""}</td><td class="sub xp">${escudo(eqDe(e), "m")}<b>${esc(eqDe(e).n)}</b> vs ${esc(rivDe(e).n)} ${hora(e.p.hora)}</td><td class="n" data-l="Últ. 10">${e.W[10].h}/${e.W[10].n}</td><td class="n" data-l="Últ. 20">${e.W[20].h}/${e.W[20].n}</td><td class="n" data-l="De titular">${e.WT ? `<b>${pct(e.WT.pct)}</b> <span class="sub">${e.WT.h}/${e.WT.n}</span>` : "–"}</td><td class="n" data-l="Últ. 40">${pct(e.W[40].pct)} <span class="sub">${e.W[40].h}/${e.W[40].n}</span></td><td class="n" data-l="Total">${e.W[0].h}/${e.W[0].n}</td><td class="n" data-l="Sin S+">${e.WV[40] ? pct(e.WV[40].pct) : "–"}</td><td class="n" data-l="Sede">${e.sede.h}/${e.sede.n}</td><td class="n xq" data-l="bet365">${fmtC(e.cuota)}</td><td class="n" data-l="Edge">${e.edge == null ? "–" : pts(e.edge)}</td><td class="xc">${claseB(e.clase)}</td></tr>`).join("") || `<tr><td colspan="12" class="vacio">Nada con esos filtros.</td></tr>`}</tbody></table></div>
  ${EX.s === "entradas" ? `<p class="sub" style="margin:4px 6px">⚠ Las barridas ${VIVO.sinVivo("entradas") === "no" ? "ahora no se pueden seguir en vivo" : "pueden quedar sin dato en vivo"} (solo las da Sofascore, que suele bloquear la app). Se cierran al terminar: tenelo en cuenta si pensás hacer cash out.</p>` : ""}
  <p class="sub" style="margin:4px 6px">📈 = racha o bajón reciente que no coincide con los últimos 40 · ⬆ = pasó a titular en el XI confirmado.</p>`;
}
function calcR() { return FB.cashoutVivo(CALC.patas.map(x => ({ necesita: num(x.necesita), lleva: num(x.lleva) || 0, ritmo: num(x.ritmo), factor: num(x.factor) || 1 })), num(CALC.minuto) || 0, num(CALC.adicion) || 0, num(CALC.potencial), num(CALC.oferta)) }
const pataTxt = d => d.falta <= 0 ? "✅ Ya está" : `Le falta${d.falta > 1 ? "n" : ""} ${d.falta} · esperado en lo que queda ${r1(d.lam)} · <b>${pct(d.pr)}</b>`;
function calcOut(r) {
  if (!CALC.patas.length) return `<div class="vacio lente" style="border-radius:var(--r3)">Mandá una simple o un ticket con 🧮 <b>A la calculadora</b>, o agregá las patas a mano.</div>`;
  return `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi lente"><b>~${r.resta}'</b><span>quedan</span></div><div class="kpi lente"><b>${pct(r.prob)}</b><span>salen todas</span></div><div class="kpi lente"><b style="font-size:clamp(17px,4.6vw,24px)">${plata(r.justo)}</b><span>valor justo</span></div></div>
   ${r.veredicto ? `<div class="veredicto ${r.cerrar ? "cerrar" : "aguantar"}">${r.cerrar ? "💸 " : "⏳ "}${esc(r.veredicto)}</div>` : '<div class="sub" style="margin-top:8px">Cargá la ganancia potencial y la oferta de bet365 para comparar.</div>'}`;
}
function actualizarCalc() { const r = calcR(); const o = $("calcOut"); if (o) o.innerHTML = calcOut(r); r.det.forEach((d, i) => { const x = $("cl-" + i); if (x) x.innerHTML = pataTxt(d) }) }
function vCashout() {
  const r = calcR();
  return `<button class="lnk" data-act="volverReg" style="margin:10px 2px 4px">← Tickets</button><article class="glass card calc">
   <div class="quien">🧮 Calculadora de cash out en vivo</div>
   <div class="sub">Cargá el minuto y cuánto lleva cada pata. Calcula la probabilidad de que salgan todas con el ritmo de cada jugador (últimos 20, con Suplente+) en el tiempo que queda, y la compara con lo que ofrece bet365.</div>
   <div class="fil" style="padding:8px 0"><div><label for="cMin">Minuto</label><input id="cMin" data-c="minuto" inputmode="numeric" value="${esc(CALC.minuto)}"></div><div><label for="cAd">Adición</label><input id="cAd" data-c="adicion" inputmode="numeric" value="${esc(CALC.adicion)}"></div>
    <div><label for="cPot">Ganancia potencial $</label><input id="cPot" data-c="potencial" inputmode="decimal" value="${esc(CALC.potencial)}" style="width:130px"></div><div><label for="cOf">Oferta de cash out $</label><input id="cOf" data-c="oferta" inputmode="decimal" value="${esc(CALC.oferta)}" style="width:130px"></div></div>
   ${CALC.patas.map((x, i) => { const d = r.det[i]; return `<div class="pata lente"><div class="fil" style="padding:0;margin:0">
     <div style="flex:1 1 180px"><label>Pata</label><input class="nom" data-p="${i}" data-f="nombre" value="${esc(x.nombre)}" placeholder="Jugador y mercado"></div>
     <div><label>Necesita</label><input data-p="${i}" data-f="necesita" inputmode="numeric" value="${esc(x.necesita)}"></div>
     <div><label>Lleva</label><input data-p="${i}" data-f="lleva" inputmode="numeric" value="${esc(x.lleva)}"></div>
     <div><label>Ritmo por partido</label><input data-p="${i}" data-f="ritmo" inputmode="decimal" value="${esc(x.ritmo)}"></div>
     <div><label>Situación</label><select data-p="${i}" data-f="factor">${SITUACION.map(([f, n]) => `<option value="${f}" ${+x.factor === f ? "selected" : ""}>${n}</option>`).join("")}</select></div>
     <button class="btn s" data-act="quitar" data-i="${i}" aria-label="Quitar pata">✕</button></div>
     <div class="sub" id="cl-${i}">${pataTxt(d)}</div></div>` }).join("")}
   <button class="btn s" data-act="agregar">+ Agregar pata</button>
   <div class="blq"><div id="calcOut">${calcOut(r)}</div>
   <div class="sub" style="margin-top:6px">Valor justo = probabilidad × ganancia potencial. No ajusta correlación entre patas del mismo partido (si el partido se abre, suben juntas). Señales para cerrar antes: remates que caen a la mitad en el segundo tiempo, expulsiones, o una pata que ya depende del suplente.</div>
   <button class="btn s" data-act="limpiar">Vaciar calculadora</button></div></article>`;
}
/* ---------- Cargar un ticket desde la captura ---------- */
let IMP = null; // { estado, prog, texto, r }
function cargarTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((ok, mal) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"; sc.integrity = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F"; sc.crossOrigin = "anonymous"; sc.onload = ok; sc.onerror = () => mal(new Error("No pude cargar el lector de texto")); document.head.appendChild(sc) });
}
// La casa también por el color de la captura: Betano naranja, bet365 verde sobre gris oscuro, Stake azul oscuro
async function casaColor(file) {
  try {
    const bmp = await createImageBitmap(file), w = 60, h = Math.max(1, Math.round(bmp.height * 60 / bmp.width));
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, n = px.length / 4; let nar = 0, ver = 0, osc = 0, azu = 0;
    for (let i = 0; i < px.length; i += 4) { const r = px[i], gg = px[i + 1], b = px[i + 2];
      if (r > 200 && gg > 40 && gg < 140 && b < 90) nar++;                     // naranja Betano
      if (gg > 90 && gg > r + 40 && gg > b + 10 && r < 120) ver++;              // verde bet365
      if (r < 70 && gg < 75 && b < 80 && Math.abs(r - gg) < 18) osc++;          // fondo gris oscuro bet365
      if (b > r + 12 && b >= gg && r < 45 && gg < 70 && b < 90) azu++ }         // azul petróleo Stake
    const f = x => x / n;
    if (f(nar) > 0.06) return "Betano";
    if (f(azu) > 0.35) return "Stake";
    if (f(ver) > 0.004 && f(osc) > 0.3) return "bet365";
    return null;
  } catch (e) { return null }
}
// Junta las lecturas de un ticket partido en varias capturas sin repetir los renglones que se superponen
function unirTextos(ts) {
  const nl = t => FB.normT(t).replace(/\s+/g, " ").trim();
  let out = (ts[0] || "").split("\n");
  for (const t of ts.slice(1)) {
    const b = t.split("\n"), cola = out.slice(-30).map(nl).filter(Boolean);
    let k = 0; while (k < b.length && k < 30 && (!nl(b[k]) || cola.includes(nl(b[k])))) k++; // lo de arriba que ya estaba
    out = out.concat(b.slice(k));
  }
  return out.join("\n");
}
// ¿Esta captura cierra un ticket? (tiene el monto apostado y la ganancia / pago)
const cierraTicket = t => /ganancias?|pago potencial|cash ?out|cerrar apuesta|retorno|ganador|perdedor/.test(FB.normT(t)) && /\$\s*\d/.test(t);
// ¿Esta captura empieza un ticket? (arriba tiene "$X Crear apuesta", "Simple $X", "GANADOR"...)
const abreTicket = t => FB.normT(t.split("\n").filter(l => l.trim()).slice(0, 4).join(" ")).match(/\$\s*[\d.,]+\s*(crear apuesta|simple|combinada|doble|triple|multiple)|(simple|combinada|doble|triple|multiple|crear apuesta)\s*\$\s*[\d.,]+|ganador|perdedor/);
let IMP_FOTO = "", CIERRE = null, CIERRE_T = 0; // la captura que se ve mientras se lee, y la tarjeta del final
const sueltaFoto = () => { if (IMP_FOTO) URL.revokeObjectURL(IMP_FOTO); IMP_FOTO = "" };
function cierra(tipo, r) { CIERRE = { tipo, r, ts: Date.now() }; clearTimeout(CIERRE_T); CIERRE_T = setTimeout(() => { CIERRE = null; if (vista === "registro") rerender() }, tipo === "ok" ? 9000 : 7000); setTimeout(() => { const e = $("rf"); if (e) e.scrollIntoView({ block: "center" }) }, 90) }
// Los segundos: cambio solo ese texto, no se redibuja nada
setInterval(() => { const e = IMP && IMP.estado === "leyendo" && IMP.t0 && $("impSeg"); if (e) e.textContent = " · " + segLec() }, 1000);
const segLec = () => { const s = Math.max(0, Math.round((Date.now() - IMP.t0) / 1000)); return s < 60 ? s + " s" : Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2) };
function vLeyendo() {
  const p = Math.round((IMP.prog || 0) * 100), robot = IMP.claude && ls("fb2_lec", null), foto = IMP.mini ? IMP.mini[0] : IMP_FOTO;
  const pasos = IMP.claude ? [...(IMP.video ? ["Sacar las pantallas del video"] : []), IMP.n > 1 ? `Mandar ${IMP.n} capturas` : "Mandar la captura", "Leer jugadores y cuotas", "Mostrártelo para guardar"] : ["Preparar el lector", IMP.n > 1 ? `Leer ${IMP.n} capturas` : "Leer la captura", "Mostrártelo para guardar"];
  const va = IMP.claude ? (IMP.video ? (robot ? 2 : IMP.mini ? 1 : 0) : robot ? 1 : 0) : IMP.prog ? 1 : 0;
  return `<div class="glass rl"><div class="rl-f${foto ? "" : " sin"}" aria-hidden="true">${foto ? `<img src="${foto}" alt="">` : "<s></s><s></s><s></s><s></s>"}<em style="animation-delay:-${(Date.now() - IMP.t0) % 2300}ms"></em>${IMP.n > 1 ? `<u>${IMP.n}</u>` : ""}</div>
    <div class="rl-p"><div class="rl-c"><b>Leyendo tu ticket</b><span id="impProg">${p}%</span></div><ul>${pasos.map((t, i) => `<li class="${i < va ? "ok" : i === va ? "on" : ""}"><i>${i < va ? EFE.I.tick : ""}</i><span>${t}${i === va ? `<span id="impSeg"> · ${segLec()}</span>` : ""}</span></li>`).join("")}</ul><span class="rl-b"><i id="impBar" style="width:${p}%"></i></span></div>
    <div class="rl-n"><span id="impPaso">${esc(IMP.paso || (IMP.claude ? "Preparando la captura…" : "La primera vez tarda un poco más."))}</span>${robot ? `<button class="lnk" data-act="impX">Cancelar</button>` : ""}</div>${IMP.mini ? `<div class="frames">${IMP.mini.map((u, k) => `<img src="${u}" alt="pantalla ${k + 1}">`).join("")}</div>` : ""}</div>`;
}
function vCierre() {
  const { tipo, r, ts } = CIERRE, res = r.estado !== "pendiente", ps = r.patas;
  const T = { ok: ["Guardado", res ? "Entró ya terminado" : "Ya está en tus tickets"], rep: ["Ese ya lo tenías", "No lo cargué de nuevo"], act: ["Ese ya lo tenías", "Le actualicé el resultado"] }[tipo];
  return `<div class="glass rf ${tipo === "ok" ? "" : "rep"}${Date.now() - ts < 1500 ? " nace" : ""}" id="rf" role="status"><div class="rf-h"><span class="rf-o">${tipo === "ok" ? EFE.I.tick : EFE.I.copia}</span><span><b>${T[0]}</b><small>${T[1]}</small></span></div><button class="rf-x" data-act="cierreX" aria-label="Cerrar">✕</button>
    <div class="rf-t"><div>${casaTag(r.casa)}${r.cuota ? `<span class="cu">@${fmtC(r.cuota)}</span>` : ""}${r.stake ? `<span class="pg">${plata(r.stake)}${r.cuota ? ` → <b>${plata(res ? cobrado(r) : paga(r, r.cuota))}</b>` : ""}${r.bono ? " · bono" : r.aseg ? " · asegurada" : ""}</span>` : ""}</div>${IMP ? "" : ps.slice(0, 8).map((p, i) => `<p style="--i:${i}"><b>${esc(p.jug)}</b>${p.eq ? ` (${esc(p.eq)})` : ""} ${esc(selTxt(p))}</p>`).join("") + (ps.length > 8 ? `<p>y ${ps.length - 8} más</p>` : "")}</div></div>`;
}
async function leerFotos(files, sumarA) {
  const prev = sumarA ? { textos: sumarA.textos || [sumarA.texto], casas: sumarA.casas || [] } : null;
  sueltaFoto(); IMP_FOTO = files[0] ? URL.createObjectURL(files[0]) : ""; IMP = { estado: "leyendo", prog: 0, n: files.length, t0: Date.now() }; CIERRE = null; rerender();
  try {
    await cargarTesseract();
    const PB = { b: 0, p: 1 / files.length };
    const w = await Tesseract.createWorker("spa", 1, { logger: m => { if (m.status === "recognizing text" && IMP) { IMP.prog = PB.b + m.progress * PB.p; const el = $("impProg"); if (el) el.textContent = Math.round(IMP.prog * 100) + "%"; { const br = $("impBar"); if (br) br.style.width = Math.round(IMP.prog * 100) + "%" } } } });
    await w.setParameters({ tessedit_pageseg_mode: "4", preserve_interword_spaces: "1" });
    const lect = [];
    for (let i = 0; i < files.length; i++) { PB.b = i / files.length; lect.push({ t: (await w.recognize(await prepImg(files[i], 0))).data.text, casa: await casaColor(files[i]), f: files[i] }) }
    // Agrupo: una captura sin pie (sin monto ni ganancia) sigue en la próxima; con pie, ahí termina ese ticket
    const grupos = []; let cur = prev ? { textos: [...prev.textos], casas: [...prev.casas], fs: [] } : null;
    for (const l of lect) { if (cur && cur.textos.length && abreTicket(l.t)) { grupos.push(cur); cur = null } if (!cur) cur = { textos: [], casas: [], fs: [] }; cur.textos.push(l.t); cur.casas.push(l.casa); cur.fs.push(l.f); if (cierraTicket(l.t)) { grupos.push(cur); cur = null } }
    if (cur) grupos.push(cur);
    const listos = [];
    for (const g of grupos) {
      const texto = unirTextos(g.textos), r = await lecturaDe(texto), col = g.casas.find(Boolean);
      if (col && (r.casa === "Otra" || !r.casa)) r.casa = col;
      // Una sola captura que leyó flojo: segunda pasada con otra preparación y cruzo las dos lecturas
      if (g.fs.length === 1 && g.textos.length === 1 && (r.patas.some(q => !q.e || q.N == null) || !r.cuota || !r.patas.length)) {
        await w.setParameters({ tessedit_pageseg_mode: "6" });
        const t2 = (await w.recognize(await prepImg(g.fs[0], 1))).data.text, r2_ = await lecturaDe(t2);
        await w.setParameters({ tessedit_pageseg_mode: "4" });
        const mejor = puntaje(r2_) > puntaje(r) ? r2_ : r; completarCon(mejor, mejor === r ? r2_ : r); if (col && mejor.casa === "Otra") mejor.casa = col;
        listos.push({ estado: "listo", texto: texto + "\n\n— segunda lectura —\n" + t2, textos: g.textos, casas: g.casas, r: mejor, todos: IMP_TODOS, partes: 1 });
      } else listos.push({ estado: "listo", texto: texto, textos: g.textos, casas: g.casas, r, todos: IMP_TODOS, partes: g.textos.length });
    }
    await w.terminate();
    (IMP.mini || []).forEach(u => URL.revokeObjectURL(u));
    IMP = { ...listos[0], cola: listos.slice(1), total: listos.length, num: 1 }; rerender();
  } catch (e) { (IMP && IMP.mini || []).forEach(u => URL.revokeObjectURL(u)); IMP = { estado: "error", msg: e.message || String(e) }; rerender() }
}
/* ---------- Leer con Claude: las capturas van al robot, Claude las lee y la app arma los tickets ---------- */
async function jpegChico(file) { // JPEG en gris que entre en un disparo de GitHub (≈ 58 mil caracteres en base64)
  const bmp = await createImageBitmap(file);
  for (const [W, q] of [[900, 0.6], [800, 0.58], [700, 0.55], [640, 0.5], [580, 0.45], [520, 0.4], [460, 0.36], [400, 0.32]]) {
    const w = Math.min(W, bmp.width), h = Math.round(bmp.height * w / bmp.width), c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h), px = d.data; for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; px[i] = px[i + 1] = px[i + 2] = l } g.putImageData(d, 0, 0);
    const b64 = c.toDataURL("image/jpeg", q).split(",")[1]; if (b64.length < 58000) return b64;
  }
  throw new Error("La captura es demasiado larga: cortala en dos y mandá las dos juntas.");
}
/* Video de pantalla → cuadros. Muestreo ~4 por segundo y me quedo con las pantallas quietas que muestran algo
   que todavía no tengo: comparo cada una contra las ya elegidas (con corrimiento vertical, fila por fila) y solo la
   sumo si al menos un 25% de la pantalla es nuevo. Así un ticket que abrís y cerrás, o una lista que subís y bajás,
   no se repite. Recorto la barra de estado y la barra de abajo. */
async function cuadrosDeVideo(file, alProg) {
  const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto";
  const url = URL.createObjectURL(file); v.src = url;
  try {
    await new Promise((ok, mal) => { v.onloadedmetadata = ok; v.onerror = () => mal(new Error("No pude abrir el video. Si estás en la PC, probá desde el iPhone (los videos del iPhone vienen en un formato que algunos navegadores no abren).")); setTimeout(() => mal(new Error("El video tardó demasiado en abrir.")), 20000) });
    try { await v.play(); v.pause() } catch (e) { COMUN.anota("cuadrosDeVideo", e) }
    const dur = v.duration; if (!isFinite(dur) || dur <= 0) throw new Error("No pude leer la duración del video.");
    if (dur > 300) throw new Error("El video es muy largo (más de 5 minutos). Partilo en dos.");
    const W = v.videoWidth, H = v.videoHeight, pw = 160, ph = Math.round(H * pw / W);
    const y0 = Math.round(ph * 0.07), y1 = Math.round(ph * 0.90), h = y1 - y0; // sin barra de estado ni barra de abajo
    const ini = dur > 4 ? 0.6 : 0, fin = dur > 4 ? dur - 0.5 : dur - 0.05, paso = Math.max(0.25, (fin - ini) / 400);
    const chico = document.createElement("canvas"); chico.width = pw; chico.height = ph; const gc = chico.getContext("2d", { willReadFrequently: true });
    const ir = t => new Promise(ok => { let listo = 0; const f = () => { if (listo) return; listo = 1; v.removeEventListener("seeked", f); ok() }; v.addEventListener("seeked", f); v.currentTime = Math.min(t, dur - 0.01); setTimeout(f, 1500) });
    const M = [];
    for (let t = ini; t <= fin + 1e-6; t += paso) {
      await ir(t); gc.drawImage(v, 0, 0, pw, ph); const px = gc.getImageData(0, y0, pw, h).data, g = new Float32Array(pw * h), pr = new Float32Array(h);
      for (let y = 0; y < h; y++) { let a = 0; for (let x = 0; x < pw; x++) { const i = (y * pw + x) * 4, l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; g[y * pw + x] = l; a += l } pr[y] = a / pw }
      M.push({ t, g, pr }); alProg && alProg(0.75 * (t - ini) / Math.max(0.01, fin - ini));
    }
    if (!M.length) throw new Error("El video está vacío.");
    // Quietud: diferencia con la muestra anterior
    for (let i = 0; i < M.length; i++) { if (!i) { M[i].d = 99; continue } let e = 0; const a = M[i].g, b = M[i - 1].g; for (let k = 0; k < a.length; k += 3) e += Math.abs(a[k] - b[k]); M[i].d = e / (a.length / 3) }
    const mov = i => Math.max(M[i].d, i + 1 < M.length ? M[i + 1].d : 0);
    const quietas = M.map((_, i) => i).filter(i => mov(i) < 1.5);
    const enMov = M.map((_, i) => i).filter(i => i > 0 && mov(i) >= 1.5 && (M[i].d < 4 || (mov(i) < 12 && [-3, -2, -1, 1, 2, 3].every(k => !M[i + k] || mov(i + k) >= mov(i))))); // el momento más quieto de un deslizamiento sin pausas // quietas o el momento más quieto de un tramo en movimiento
    // Filas de A que ya se ven en B (probando los corrimientos que mejor encajan)
    const cubre = (A, B, cov, tol) => {
      const L = []; for (let s = -Math.round(h * 0.85); s <= Math.round(h * 0.85); s++) { const a0 = Math.max(0, s), a1 = Math.min(h, h + s); if (a1 - a0 < h * 0.2) continue; let e = 0; for (let y = a0; y < a1; y++) e += Math.abs(A.pr[y] - B.pr[y - s]); L.push([e / (a1 - a0), s]) }
      L.sort((x, y) => x[0] - y[0]);
      for (const [, s] of L.slice(0, 6)) { const a0 = Math.max(0, s), a1 = Math.min(h, h + s);
        for (let y = a0; y < a1; y++) { if (cov[y]) continue; let mx = 0; const ra = y * pw, rb = (y - s) * pw;
          for (let x0 = 0; x0 < pw && mx < tol; x0 += 10) { let e = 0; for (let x = x0; x < x0 + 10; x++) e += Math.abs(A.g[ra + x] - B.g[rb + x]); mx = Math.max(mx, e / 10) } // por tramos: un "3+" contra un "4+" cuenta
          if (mx < tol) cov[y] = 1 } } };
    const el = [];
    // Solo cuentan las filas con contenido (texto): el fondo y los botones se parecen en todos los tickets
    const conTexto = A => { const f = new Uint8Array(h); let n = 0; for (let y = 0; y < h; y++) { let a = 0, b = 0; for (let x = 0; x < pw; x++) { const q = A.g[y * pw + x]; a += q; b += q * q } const m = a / pw; if (b / pw - m * m > 36) { f[y] = 1; n++ } } return [f, n] };
    const nuevo = (f, n, cov) => { let u = 0; for (let y = 0; y < h; y++) u += f[y] && !cov[y]; return n ? u / n : 0 };
    // Primero las pantallas quietas; después, solo si muestran bastante que no tengo, las de deslizamientos sin pausa
    const cand = [...quietas.map(i => [i, 8, 0.2]), ...enMov.map(i => [i, 10, 0.35])];
    for (let c = 0; c < cand.length; c++) { const [i, tol, umbral] = cand[c], cov = new Uint8Array(h), [f, n] = conTexto(M[i]);
      if (n < h * 0.05) continue; // pantalla vacía
      for (let k = el.length - 1; k >= 0; k--) { cubre(M[i], M[el[k]], cov, tol); if (nuevo(f, n, cov) <= umbral) break }
      if (nuevo(f, n, cov) > umbral) el.push(i);
      if (c % 10 === 0) { alProg && alProg(0.75 + 0.1 * c / cand.length); await new Promise(r => setTimeout(r)) } }
    // Si scrolleás sin parar casi no hay pantallas quietas y tickets parecidos se confunden entre sí:
    // además, en cada tramo de video sin ninguna pantalla elegida tomo la más nítida (la que menos se mueve).
    // El tramo se agranda si quedan demasiadas (Claude lee hasta ~36 por vez).
    const conTx = M.map(m => conTexto(m)[1] >= h * 0.05);
    let extra = [];
    for (const W of [1.5, 2, 2.5, 3.5, 5]) {
      extra = []; const usados = new Set(el);
      for (let a = ini; a < fin; a += W) {
        const idx = M.map((m, i) => i).filter(i => M[i].t >= a && M[i].t < a + W);
        if (!idx.length || idx.some(i => usados.has(i))) continue;
        const ok = idx.filter(i => conTx[i]); if (!ok.length) continue;
        const i = ok.reduce((x, y) => mov(y) < mov(x) ? y : x);
        // Si es casi igual a la anterior elegida (pausa larga en la misma pantalla), no la repito
        const prev = [...usados].filter(k => k < i).sort((x, y) => y - x)[0];
        if (prev != null) { const cov = new Uint8Array(h), [f, n] = conTexto(M[i]); cubre(M[i], M[prev], cov, 4); if (nuevo(f, n, cov) <= 0.08) continue }
        extra.push(i); usados.add(i);
      }
      if (el.length + extra.length <= 36) break;
    }
    el.push(...extra); el.sort((a, b) => a - b);
    const ts = el.map(i => M[i].t);
    if (ts.length > 40) throw new Error(`El video tiene demasiado contenido (${ts.length} pantallas). Partilo en dos videos más cortos.`);
    // Cuadros a buena resolución, recortados
    const out = [], cw = Math.min(1000, W), sy = Math.round(H * 0.07), sh = Math.round(H * 0.90) - sy, chh = Math.round(sh * cw / W);
    for (let k = 0; k < ts.length; k++) {
      await ir(ts[k]); const c = document.createElement("canvas"); c.width = cw; c.height = chh; c.getContext("2d").drawImage(v, 0, sy, W, sh, 0, 0, cw, chh);
      out.push(await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.9))); alProg && alProg(0.85 + 0.15 * (k + 1) / ts.length);
    }
    return out;
  } finally { URL.revokeObjectURL(url); v.removeAttribute("src"); try { v.load() } catch (e) { COMUN.anota("nuevo", e) } }
}
const esVideo = f => /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm)$/i.test(f.name || "");
async function leerConClaude(files) {
  const tok = ls("ghTok", ""); if (!tok) { IMP = { estado: "error", msg: "Para leer con Claude, conectá el robot: tocá la flecha de arriba y pegá tu token de GitHub." }; rerender(); return }
  const lote = Math.random().toString(36).slice(2, 12); sueltaFoto(); { const f1 = files.find(f => !esVideo(f)); IMP_FOTO = f1 ? URL.createObjectURL(f1) : "" } IMP = { estado: "leyendo", prog: 0.02, n: files.length, claude: 1, video: files.some(esVideo), t0: Date.now() }; CIERRE = null; rerender();
  try {
    if (IMP.video) { // los videos se convierten en cuadros
      const todos = [], nv = files.filter(esVideo).length; let kv = 0;
      for (const f of files) {
        if (!esVideo(f)) { todos.push(f); continue }
        const cs = await cuadrosDeVideo(f, x => { IMP.paso = "Sacando cuadros del video" + (nv > 1 ? ` ${kv + 1} de ${nv}` : "") + "…"; IMP.prog = 0.02 + 0.13 * (kv + x) / nv; const el = $("impProg"); if (el) el.textContent = Math.round(IMP.prog * 100) + "%"; { const br = $("impBar"); if (br) br.style.width = Math.round(IMP.prog * 100) + "%" }; const s2 = $("impPaso"); if (s2) s2.textContent = IMP.paso });
        todos.push(...cs); kv++;
      }
      if (todos.length > 40) throw new Error("Son demasiadas pantallas juntas (" + todos.length + "). Mandá menos videos o capturas por vez.");
      files = todos; IMP.n = files.length; IMP.mini = files.map(f => URL.createObjectURL(f)); IMP.paso = "Mandando " + files.length + " pantallas a Claude…"; rerender();
    }
    const casas = (await Promise.all(files.map(casaColor))).map((c, k) => `captura ${k + 1}: ${c || "?"}`).join(", ");
    for (let k = 0; k < files.length; k++) {
      const cif = await FBR.cifrarPara(CFG.vapid, FBR.de64(await jpegChico(files[k]))), img = "x1." + cif.e + "." + cif.iv + "." + cif.d; // la captura viaja cifrada
      const r = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol-leer.yml/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { lote, i: String(k), n: String(files.length), img, casas, video: IMP.video ? "1" : "", pub: (await miPar()).pub } }) });
      if (!r.ok && r.status === 422) { const m = await r.json().then(j => j.message || "").catch(() => ""); throw new Error("GitHub no aceptó la pantalla " + (k + 1) + (m ? ": " + m : "") + ". Probá de nuevo en un rato.") }
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "GitHub rechazó el token (le falta el permiso Actions: Read and write)." : "No pude mandar la captura (" + r.status + ").");
      IMP.prog = (IMP.video ? 0.15 : 0.05) + 0.1 * (k + 1) / files.length; IMP.paso = IMP.video ? `Mandando pantalla ${k + 1} de ${files.length}…` : IMP.paso; rerender();
    }
    // Ya está todo en el robot: desde acá la lectura sigue aunque salgas de la app (la retomo al volver)
    lsw("fb2_lec", { lote, n: files.length, t0: Date.now(), video: IMP.video ? 1 : 0 });
    IMP.paso = "Tarda cerca de 1 minuto. Podés salir de la app: te aviso."; rerender();
    if (document.visibilityState === "hidden") pedirAvisoLectura();
    await esperarLectura();
  } catch (e) { lsw("fb2_lec", null); (IMP && IMP.mini || []).forEach(u => URL.revokeObjectURL(u)); IMP = { estado: "error", msg: e.message || String(e) }; rerender() }
}
let ESPERANDO = 0;
// ¿Este ticket leído ya está en tu registro? Mismo monto (±1%), misma cuota (±3%) y las patas iguales (apellido + línea; con 4+ patas alcanza el 80%)
const apellido = n => FB.normT(n || "").split(/\s+/).filter(Boolean).slice(-1)[0] || "";
function yaRegistrado(r) {
  const st = num(r.stake); if (!st || !r.patas.length) return null;
  let mejor = null, mx = 0;
  for (const m of REG) {
    if (!m.stake || Math.abs(m.stake - st) > st * 0.01 || Math.abs(m.patas.length - r.patas.length) > 1) continue;
    if (r.casa && m.casa && r.casa !== "Otra" && m.casa !== "Otra" && r.casa !== m.casa) continue;
    if (r.cuota && m.cuota && Math.abs(m.cuota - r.cuota) > r.cuota * 0.03) continue; // otra cuota: otro ticket
    const igual = r.patas.filter(q => m.patas.some(p => apellido(p.jug) === apellido(q.txt || "") && (q.s === "tarjetas" || p.L + 0.5 === q.N))).length;
    if (igual >= (r.patas.length <= 3 ? r.patas.length : Math.ceil(r.patas.length * 0.8)) && igual > mx) { mx = igual; mejor = m }
  }
  return mejor;
}
async function esperarLectura() {
  const L = ls("fb2_lec", null); if (!L || ESPERANDO) return; ESPERANDO = 1;
  try {
    if (!IMP || IMP.estado !== "leyendo") { IMP = { estado: "leyendo", prog: 0.3, n: L.n, claude: 1, video: !!L.video, t0: L.t0, paso: "Sigue leyendo aunque salgas de la app" }; rerender() }
    if (!A) throw new Error("Todavía no hay datos de hoy para comparar.");
    const prepTodos = (async () => { if (!IMP_TODOS) { await traerFuturos(); IMP_TODOS = [...A.todos]; for (const f in FUT) { try { const Af = FB.analizar(FUT[f], MIS, calK().f); if (Af) IMP_TODOS.push(...Af.todos) } catch (e) { COMUN.anota("esperarLectura", e) } } } })();
    let lec = null;
    while (Date.now() - L.t0 < 30 * 60000) {
      lec = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/lec-" + L.lote + ".json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
      if (lec && lec.d) lec = await FBR.abrirMio((await miPar()).jwk, lec);
      if (lec || !ls("fb2_lec", null)) break;
      if (IMP && IMP.estado === "leyendo") { IMP.prog = Math.min(0.95, (L.video ? 0.25 : 0.15) + (Date.now() - L.t0) / (60000 + L.n * 6000)); const el = $("impProg"); if (el) el.textContent = Math.round(IMP.prog * 100) + "%"; { const br = $("impBar"); if (br) br.style.width = Math.round(IMP.prog * 100) + "%" } }
      await new Promise(ok => setTimeout(ok, 5000));
    }
    if (!ls("fb2_lec", null)) return; // la cancelaste
    if (!lec) throw new Error("Claude tardó demasiado. Probá de nuevo en un rato.");
    if (lec.error) throw new Error(lec.error);
    await prepTodos;
    const listos = [];
    for (const t of lec.tickets) { const r = FB.desdeClaude(t, { ...A, todos: IMP_TODOS }); await completarHist(r, ""); listos.push({ estado: "listo", texto: "Leído por Claude (" + (lec.modelo || "") + ")\n\n" + JSON.stringify(t, null, 1), r, todos: IMP_TODOS, partes: L.n }) }
    if (!listos.length) throw new Error("Claude no encontró ningún ticket en las capturas.");
    // Los que ya tenías registrados no se duplican: si vienen terminados o con cash out, actualizo el tuyo con el resultado
    let act = 0, co = 0, ya = 0, ofs = 0, ult = null; const nuevos = [];
    for (const x of listos) { const m = yaRegistrado(x.r); if (!m) { nuevos.push(x); continue } ult = m;
      if (x.r.estado && m.estado === "pendiente") { m.estado = x.r.estado; m.autoEst = 0; if (x.r.cobro) m.cobro = num(x.r.cobro) || x.r.cobro; if (x.r.estado === "cashout") { co++; m.coTs = m.coTs || Date.now() } act++ }
      else if (x.r.estado === "cashout" && m.estado === "cashout" && !num(m.cobro) && x.r.cobro) { m.cobro = num(x.r.cobro) || x.r.cobro; act++; co++ }
      else ya++;
      if (x.r.ofe && m.estado === "pendiente") { m.oferta = x.r.ofe.v; m.ofts = Date.now(); if (anotarOferta(m, x.r.ofe)) ofs++ } // la oferta de cash out que se ve en la captura queda anotada sola
      x.r.patas.forEach(q => { const pt = m.patas.find(p => p.res == null && !p.nulo && apellido(p.jug) === apellido(q.txt || "") && (p.s === "tarjetas" || p.L + 0.5 === q.N)); if (!pt) return; if (q.nulC) Object.assign(pt, { nulo: 1 }); else if (q.resC != null) Object.assign(pt, { res: q.resC, val: q.valC != null ? q.valC : pt.val, auto: 0, cap: 1 }) });
      guardarReg(m.id) }
    if (act || ya) { lsw("fb2_reg", REG); liquidar(); if (act + ya === 1 && !nuevos.length && !ofs) cierra(act ? "act" : "rep", ult); else NOTA_IMP = [act ? `Actualicé ${act} ticket${act > 1 ? "s" : ""} que ya tenías${co ? ` (${co} con cash out)` : ""}` : "", ya ? `${ya} ya estaba${ya > 1 ? "n" : ""} registrado${ya > 1 ? "s" : ""} y no los dupliqué` : "", ofs ? `Anoté ${ofs > 1 ? `${ofs} ofertas` : "la oferta"} de cash out` : ""].filter(Boolean).join(" · ") }
    (IMP && IMP.mini || []).forEach(u => URL.revokeObjectURL(u));
    if (!nuevos.length) { lsw("fb2_lec", null); IMP = null; if (vista !== "registro") { vista = "registro"; lsw("fb2_vista", vista) } rerender(); return }
    listos.length = 0; listos.push(...nuevos);
    lsw("fb2_lec", null); if (vista !== "registro") { vista = "registro"; lsw("fb2_vista", vista) }
    IMP = { ...listos[0], cola: listos.slice(1), total: listos.length, num: 1 }; rerender();
  } catch (e) { lsw("fb2_lec", null); (IMP && IMP.mini || []).forEach(u => URL.revokeObjectURL(u)); IMP = { estado: "error", msg: e.message || String(e) }; rerender() }
  finally { ESPERANDO = 0 }
}
/* Aviso al celu cuando la lectura está lista, solo si saliste de la app: al irte pido el aviso al robot,
   y si volvés antes de que termine lo cancelo (ya lo vas a ver acá). */
function pedirAvisoLectura() {
  const L = ls("fb2_lec", null), tok = ls("ghTok", ""); if (!L || L.aviso || !tok) return;
  L.aviso = 1; lsw("fb2_lec", L);
  try { fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol-leer-aviso.yml/dispatches", { method: "POST", keepalive: true, headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { lote: L.lote } }) }) } catch (e) { COMUN.anota("pedirAvisoLectura", e) }
}
async function cancelarAvisoLectura() {
  const L = ls("fb2_lec", null), tok = ls("ghTok", ""); if (!L || !L.aviso || !tok) return;
  L.aviso = 0; lsw("fb2_lec", L);
  try {
    const base = "https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions", h = { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" };
    const j = await fetch(base + "/workflows/futbol-leer-aviso.yml/runs?per_page=10", { headers: h }).then(r => r.json());
    for (const run of j.workflow_runs || []) if ((run.display_title || "").includes(L.lote) && run.status !== "completed") await fetch(base + "/runs/" + run.id + "/cancel", { method: "POST", headers: h });
  } catch (e) { COMUN.anota("cancelarAvisoLectura", e) }
}
document.addEventListener("visibilitychange", () => {
  if (!ls("fb2_lec", null)) return;
  if (document.visibilityState === "hidden") pedirAvisoLectura();
  else { cancelarAvisoLectura(); esperarLectura() }
});
// Después de registrar, guardar aparte o descartar: si quedan tickets en la cola, paso al siguiente
function siguienteImp() { const c = IMP && IMP.cola, n = IMP ? IMP.num : 0, tot = IMP ? IMP.total : 0; IMP = c && c.length ? { ...c[0], cola: c.slice(1), total: tot, num: n + 1 } : null }
const puntaje = r => r.patas.reduce((a, q) => a + (q.e ? 4 : q.x ? 2 : 0) + (q.N != null ? 1 : 0), 0) + (r.cuota ? 2 : 0) + (r.stake ? 1 : 0) - r.patas.filter(q => !q.x && !q.ctx).length;
function completarCon(r, o) {
  if (!o) return;
  if (!r.cuota && o.cuota) r.cuota = o.cuota; if (!r.stake && o.stake) r.stake = o.stake; if (o.bono) r.bono = 1; if (o.aseg) r.aseg = 1; if (!r.pot && o.pot) r.pot = o.pot;
  for (const q of r.patas) { if (q.e) continue; const z = o.patas.find(y => y.e && ((q.x && y.x && y.x.j.id === q.x.j.id) || FB.mismoJugador(q.nom || "", y.e.j.n)) && y.s === q.s); if (z) { q.e = z.e; q.x = z.x; q.N = z.N; q.ctx = z.ctx; q.deducida = z.deducida } }
  for (const z of o.patas) if (z.e && !r.patas.some(q => q.e === z.e || (q.x && z.x && q.x.j.id === z.x.j.id && q.s === z.s))) r.patas.push({ ...z, extra: 1 }); // pata que solo vio la otra lectura
  recalcImp(r);
}
function recalcImp(r) {
  const ok = r.patas.filter(z => z.e || z.hist); r.prob = ok.length ? ok.reduce((a, z) => a * (z.e || z.hist).hit, 1) : null;
  r.edge = r.prob != null && r.cuota ? r.prob - 1 / r.cuota : null;
  const mids = new Set(r.patas.map(q => (q.ctx || (q.x && q.x.p) || {}).id).filter(Boolean));
  if (!/combinada/i.test(r.tipo || "") || mids.size > 1) r.tipo = r.patas.length <= 1 ? "Simple" : mids.size > 1 ? "Combinada" : r.tipo === "Combinada" ? r.tipo : "Crear Apuesta";
}
// Capturas: las agrando, paso a gris y oscurezco el texto de color (el "3+" naranja de Betano). Modo oscuro (bet365): invierto.
async function prepImg(file, fuerte) {
  try {
    const bmp = await createImageBitmap(file), f = Math.min(3, Math.max(1, 1300 / bmp.width));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data; let suma = 0;
    for (let i = 0; i < px.length; i += 4) suma += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const oscuro = suma / (px.length / 4) < 110;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], gg = px[i + 1], b = px[i + 2]; let l = 0.299 * r + 0.587 * gg + 0.114 * b;
      if (oscuro) l = 255 - l;
      const sat = Math.max(r, gg, b) - Math.min(r, gg, b); if (sat > 60 && !oscuro) l = Math.min(l, 90); // texto de color → oscuro
      l = oscuro ? (fuerte ? (l > 150 ? 255 : 0) : l > 150 ? 255 : l * 0.8) : fuerte ? (l < 170 ? 0 : 255) : l < 215 ? Math.max(0, (l - 40) * 0.7) : 255;
      px[i] = px[i + 1] = px[i + 2] = l;
    }
    g.putImageData(d, 0, 0);
    return await new Promise(ok => c.toBlob(b => ok(b || file), "image/png"));
  } catch (e) { return file }
}
let IMP_TODOS = null, IMP_CLAUDE = 0;
async function lecturaDe(t) {
  if (!A) throw new Error("Todavía no hay datos de hoy para comparar.");
  if (!IMP_TODOS) { await traerFuturos(); IMP_TODOS = [...A.todos]; for (const f in FUT) { try { const Af = FB.analizar(FUT[f], MIS, calK().f); if (Af) IMP_TODOS.push(...Af.todos) } catch (e) { COMUN.anota("lecturaDe", e) } } }
  const r = FB.leerTicket(t, { ...A, todos: IMP_TODOS });
  await completarHist(r, t);
  return r;
}
async function completarHist(r, t) {
  if (r.patas.some(q => !q.x)) { // jugador sin partido cargado: lo busco en el historial para saber quién es y cuánto acierta
    if (!JB_IDX) JB_IDX = (await gistRaw("jug-idx.json")) || {};
    const T = FB.normT(t + " " + r.patas.map(q => q.eqTxt || "").join(" "));
    for (const q of r.patas) {
      if (q.x || !q.nom) continue;
      const dos = q.nom.trim().split(/\s+/).length >= 2;
      let c = Object.entries(JB_IDX).filter(([pid, v]) => FB.mismoJugador(q.nom, v[0]) && !(dos && !/\s/.test(v[0].trim()))); // "Michel Adopo" no es "Michael"
      if (c.length > 1) { const enT = c.filter(([pid, v]) => FB.normT(v[1]).split(/\s+/).some(w => w.length >= 4 && T.includes(w))); if (enT.length) c = enT }
      if (c.length > 1) { const ex = c.filter(([pid, v]) => FB.normT(v[0]) === q.nom); if (ex.length === 1) c = ex } // nombre exacto
      if (c.length !== 1) continue;
      const es = JB_H[c[0][0]] || await jbHist(c[0][0]); if (!es) continue;
      const L = q.N != null ? q.N - 0.5 : null, h = es.find(e => e.s === q.s && (q.s === "tarjetas" || e.L === L));
      q.x = { j: es[0].j, p: null, hist: 1 }; q.eqH = c[0][1][1]; q.hist = h || null;
    }
    recalcImp(r);
  }
}
async function analizarTexto(t) {
  try { IMP = { estado: "leyendo", prog: 1 }; rerender(); const r = await lecturaDe(t); IMP = { estado: "listo", texto: t, r, todos: IMP_TODOS }; rerender() }
  catch (e) { IMP = { estado: "error", msg: e.message || String(e) }; rerender() }
}
function deDonde(e) {
  if (A.tickets.some(t => t.patas.includes(e))) return '<span class="tag">🎟 estaba en un ticket de la app</span>';
  if (A.picks.includes(e)) return '<span class="tag">🎯 estaba en Simples</span>';
  if (e.clase === "valor") return '<span class="tag">🔎 con valor (en Explorar)</span>';
  return '<span class="tag">no la recomendaba la app</span>';
}
// Nombre y línea de una pata que la app no reconoció (sale del texto leído)
function pataManual(q) {
  if (q.nom) return { nom: q.nom.replace(/\b[a-z]/g, c => c.toUpperCase()), sel: q.N ? `${q.N}+ ${FB.CORTO[q.s] || q.s}` : (FB.CORTO[q.s] || q.s) };
  const nom = String(q.txt || "").replace(/^[^A-Za-zÀ-ÿ]+/, "").replace(/[:\-–]?\s*\d+\s*\+.*$/, "").replace(/\s+(remates?|tiros?|disparos?|faltas?|tackles?|entradas?|barridas?|atajadas?|paradas?|tarjetas?|le har[aá]n|jugador).*$/i, "").trim() || "Jugador";
  return { nom, sel: q.N ? `${q.N}+ ${FB.CORTO[q.s] || q.s}` : (FB.CORTO[q.s] || q.s) };
}
// Corregir o agregar una pata a mano: buscás el jugador (de hoy o de los próximos días), mercado y línea
function candidatos(q) {
  const todos = IMP.todos || IMP_TODOS || (A ? A.todos : []), vis = new Set(), xs = [];
  for (const e of todos) { const k = e.p.id + "|" + e.j.id; if (vis.has(k)) continue; vis.add(k); xs.push(e) }
  const tk = FB.normT(q.bus || "").split(/\s+/).filter(Boolean), pref = new Set(IMP.r.patas.map(z => (z.ctx || (z.x && z.x.p) || {}).id).filter(Boolean));
  const ok = xs.filter(e => { const n = FB.normT(e.j.n + " " + eqDe(e).n); return tk.length ? tk.every(t => n.includes(t)) : pref.has(e.p.id) });
  ok.sort((a, b) => (pref.has(b.p.id) - pref.has(a.p.id)) || a.j.n.localeCompare(b.j.n));
  return ok.slice(0, 8).map(e => `<button class="imp-cand ${q.j && q.j.id === e.j.id && q.p.id === e.p.id ? "on" : ""}" data-act="impJug" data-k="${e.p.id}|${e.j.id}"><b>${esc(e.j.n)}</b><span class="sub">${esc(eqDe(e).n)} · ${esc(partidoTxt(e.p))}</span></button>`).join("") || `<span class="sub">${tk.length ? "No lo encuentro en los partidos de la app. Probá con el apellido." : "Escribí el nombre del jugador."}</span>`;
}
function editorPata() {
  const q = IMP.edQ, Ls = FB.LINEAS[q.s] || [0.5];
  return `<li class="imp-ed"><div class="sub" style="margin-bottom:4px">${IMP.ed === "nuevo" ? "Agregar pata" : "Corregir pata"}</div>
    <input id="impBus" placeholder="Buscar jugador o equipo" value="${esc(q.bus || "")}" autocomplete="off">
    <div id="impCand" class="imp-cands">${candidatos(q)}</div>
    <div class="imp-ed-r"><select id="impEdS">${Object.keys(FB.CORTO).map(k => `<option value="${k}" ${k === q.s ? "selected" : ""}>${FB.CORTO[k]}</option>`).join("")}</select>
      ${q.s === "tarjetas" ? "" : `<select id="impEdL">${Ls.map(L => `<option value="${L}" ${L === q.L ? "selected" : ""}>${L + 0.5}+</option>`).join("")}</select>`}</div>
    <div class="acc"><button class="btn s" data-act="impEdOk" ${q.j ? "" : "disabled"}>Listo</button>${IMP.ed === "nuevo" ? "" : `<button class="lnk" data-act="impEdQuitar" style="color:#e5484d">Quitar pata</button>`}<button class="lnk" data-act="impEdX">Cancelar</button></div></li>`;
}
function vImport() {
  const pie = `<input type="file" id="impF" accept="${IMP_CLAUDE ? "image/*,video/*" : "image/*"}" multiple hidden>`;
  if (!IMP || IMP.estado === "nuevo") return `<div class="glass imp"><div class="imp-h"><b>📷 Cargar un ticket</b><button class="lnk" data-act="impX">Cancelar</button></div>
    <div class="sub">Captura de Betano o bet365: reconoce las patas, te dice si valía la pena y lo registra.</div>
    <div class="acc"><button class="btn" data-act="impClaude">🤖 Leer con Claude</button><button class="btn s" data-act="impFoto">Leer en el celu</button></div>
    <div class="sub" style="margin-top:6px"><b>Leer con Claude</b> es la más precisa (≈ 1 minuto, entiende modo oscuro, tachados y tickets largos) y acepta <b>videos</b>: grabá la pantalla deslizando el ticket despacio de arriba a abajo, y si querés pasá por varios tickets en el mismo video. <b>Leer en el celu</b> es al instante pero se equivoca más. Podés elegir varias a la vez: si son partes de un ticket largo (bet365) las junto en uno; si cada una es un ticket distinto, te las muestro de a una.</div>${pie}
    <details class="ayuda" style="margin-top:6px"><summary>o pegá el texto</summary><textarea id="impT" rows="4" style="width:100%;margin-top:6px"></textarea><button class="btn s" data-act="impTxt" style="margin-top:6px">Analizar</button></details></div>`;
  if (IMP.estado === "leyendo") return vLeyendo();
  if (IMP.estado === "error") return `<div class="glass rf err"><div class="rf-h"><span class="rf-o">${EFE.I.ojo || "!"}</span><span><b>No pude leerla</b><small>No se guardó nada</small></span></div><button class="rf-x" data-act="impX" aria-label="Cerrar">✕</button><div class="sub" style="margin-top:10px">${esc(IMP.msg)}${/video/i.test(IMP.msg || "") ? "<br><br>Tip: grabá la pantalla deslizando despacio, que cada parte del ticket quede quieta un instante." : ""}</div><div class="acc"><button class="btn s" data-act="impFoto">Probar otra</button></div>${pie}</div>`;
  const r = IMP.r, ok = r.patas.filter(q => q.e), nok = r.patas.filter(q => !q.e);
  // Las del historial cuentan como conocidas (tengo su %); las "sin datos" son solo las que no sé nada
  const sinC = nok.filter(q => !q.cuota && !q.hist), conoc = r.patas.filter(q => q.e || q.hist).length, cAj = r.cuota && !sinC.length ? nok.filter(q => !q.hist).reduce((c, q) => c / q.cuota, r.cuota) : null;
  const ev = r.prob != null && cAj ? r.prob * cAj - 1 : null, ver = ev == null ? null : ev > 0.1 ? ["ok", "Valía la pena"] : ev >= -0.1 ? ["", "Justa"] : ["mal", "No valía la pena"];
  const nMal = ok.filter(q => q.e.clase === "mala").length;
  const filaOk = q => { const e = q.e, cl = e.clase === "valor" ? "ok" : e.clase === "mala" ? "mal" : "pend";
    return `<li class="lg"><span class="lg-i">${ICO_EST.pend}</span><div class="lg-b">
      <div class="lg-t"><b>${esc(e.j.n)}: ${esc(FB.sel(e.s, e.L))}</b>${q.cuota ? `<span class="lg-c">@${fmtC(q.cuota)}</span>` : ""}<button class="lnk imp-e" data-act="impEd" data-i="${r.patas.indexOf(q)}">✏️</button></div>
      <div class="lg-s">${q.anulada ? '<b style="color:#e5484d">anulada · </b>' : ""}${posP(e.j.pos)}${esc(eqDe(e).n)} · acierta ${pct(e.hit)} (últ. 10 ${e.W[10].h}/${e.W[10].n})${e.cuota ? ` · bet365 @${fmtC(e.cuota)}` : ""} · <b class="${cl === "ok" ? "pos" : cl === "mal" ? "neg" : ""}">${{ valor: "bien pagada", justa: "pago justo", floja: "pago flojo", mala: "mal pagada", sin: "sin cuota de bet365" }[e.clase] || e.clase}</b>${A.picks.includes(e) || A.tickets.some(t => t.patas.includes(e)) ? " · estaba en la app" : ""}</div>${q.deducida ? `<div class="lg-s" style="color:#b45309">línea deducida por la cuota del Creador (el OCR no leyó el "3+") · revisala</div><div class="lg-a" style="justify-content:flex-start;margin-top:4px"><select data-impl="${r.patas.indexOf(q)}">${FB.LINEAS[q.s].map(L => `<option value="${L}" ${L === e.L ? "selected" : ""}>${L + 0.5}+</option>`).join("")}</select></div>` : ""}</div></li>` };
  const filaNo = q => { const m = pataManual(q), i = r.patas.indexOf(q);
    return `<li class="lg"><span class="lg-i">${ICO_EST.pend}</span><div class="lg-b"><div class="lg-t"><b>${esc(q.x ? q.x.j.n : m.nom)}: ${esc(m.sel)}</b><button class="lnk imp-e" data-act="impEd" data-i="${i}">✏️</button></div>
      <div class="lg-s">${q.x && q.x.hist ? `${posP(q.x.j.pos)}${esc(q.eqH || "")} · su partido todavía no está cargado${q.hist ? ` · acierta ${pct(q.hist.hit)} (últ. 10 ${q.hist.W[10].h}/${q.hist.W[10].n}) · justa @${q.hist.hit > 0.01 ? fmtC(1 / q.hist.hit) : "–"}` : ""} · se conecta sola cuando el robot cargue el partido` : q.x ? (q.N ? `sin datos de ${q.N}+` : "no pude leer la línea") : `${q.ctx ? `el partido ${esc(partidoTxt(q.ctx))} está cargado, pero ${esc(q.txt || "este jugador")} no figura en su lista (suele pasar con suplentes o recién llegados) · se conecta sola si aparece` : r.fechas && r.fechas.every(f => f > new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)) ? "su partido todavía no está cargado y no lo tengo en el historial" : "no está en la app (no es titular ni habitual)"}`}${q.cuota ? ` · @${fmtC(q.cuota)}` : ""}${q.x && q.x.hist ? "" : " · se registra igual y la marcás vos"}${!q.N && q.s !== "tarjetas" ? " · elegí la línea" : ""}</div>
      ${q.s !== "tarjetas" && !q.N ? `<div class="lg-a" style="justify-content:flex-start;margin-top:4px"><select data-impl="${i}"><option value="">¿qué línea?</option>${FB.LINEAS[q.s].map(L => `<option value="${L}">${L + 0.5}+</option>`).join("")}</select></div>` : ""}</div></li>` };
  return `<div class="glass imp">
   ${IMP.total > 1 ? `<div class="sub" style="margin-bottom:4px">Ticket <b>${IMP.num} de ${IMP.total}</b> · cuando lo registres paso al siguiente</div>` : ""}
   <div class="imp-h"><b>${casaTag(r.casa)} ${r.patas.length} pata${r.patas.length !== 1 ? "s" : ""}${IMP.partes > 1 ? ` · ${IMP.partes} capturas` : ""}</b><span class="rc-q">@${fmtC(r.cuota)}</span></div>${r.estado ? `<div class="sub" style="margin:-4px 0 6px">${r.estado === "ganada" ? `✅ Ticket ganado${r.cobro ? " · cobraste $" + esc(r.cobro) : ""}` : "❌ Ticket perdido"} · se registra ya liquidado</div>` : ""}${r.boost ? `<div class="sub" style="margin:-4px 0 6px">🚀 Con ${r.boost > 1 ? r.boost + "% de " : ""}aumento de ganancias: tomo la cuota que te pagan de verdad (ganancia ÷ monto)</div>` : ""}
   ${r.cuota && r.stake ? "" : `<div class="sub" style="margin:-2px 0 6px">¿Ticket largo? <button class="lnk" data-act="impMas">＋ Sumar otra captura de este mismo ticket</button></div>`}
   <ol class="lgs">${r.patas.map((q, i) => (IMP.ed === i ? editorPata() : q.e ? filaOk(q) : filaNo(q))).join("")}${IMP.ed === "nuevo" ? editorPata() : ""}</ol>
   ${IMP.ed == null ? `<button class="lnk" data-act="impAdd" style="margin:2px 0 6px">＋ Agregar una pata que no leyó</button>` : ""}
   ${!r.patas.length ? '<div class="sub">No reconocí ninguna pata. Probá con una captura más nítida o pegando el texto.</div>' : ""}
   ${!ver && r.prob != null && sinC.length ? (r.cuota && r.prob * r.cuota < 0.9
     ? `<div class="imp-v mal"><b>No valía la pena</b><span>Las ${conoc} que conozco salen juntas ~${r.prob < 0.01 ? (r.prob ? "1 de cada " + Math.round(1 / r.prob) : "casi nunca") : pct(r.prob)}${r.prob ? ` (cuota justa @${1 / r.prob > 100 ? Math.round(1 / r.prob) : fmtC(1 / r.prob)})` : ""}. Aunque ${sinC.map(q => esc(pataManual(q).nom)).join(", ")} saliera seguro, el @${fmtC(r.cuota)} no alcanza.</span></div>`
     : `<div class="imp-v"><b>Sin veredicto</b><span>Las ${conoc} que conozco salen juntas ~${pct(r.prob)}. Sin datos de ${sinC.map(q => esc(pataManual(q).nom)).join(", ")} no puedo decir si el @${fmtC(r.cuota)} alcanza.</span></div>`) : ""}${ver ? `<div class="imp-v ${ver[0]}"><b>${ver[1]}</b><span>${nok.length ? `Sin ${nok.map(q => esc(pataManual(q).nom)).join(", ")} (@${nok.map(q => fmtC(q.cuota)).join(", ")}), el resto te paga @${fmtC(cAj)}. ` : ""}Salen todas ~${r.prob < 0.01 ? "1 de cada " + Math.round(1 / r.prob) : pct(r.prob)} → la cuota justa sería @${1 / r.prob > 100 ? Math.round(1 / r.prob) : fmtC(1 / r.prob)}.${nMal ? ` ${nMal} de ${ok.length} patas están mal pagadas.` : ""}</span></div>` : ""}
   ${r.patas.length ? `<div class="reg-ed"><div><label>Monto $</label><input id="impS" inputmode="decimal" value="${esc(r.stake || "")}"></div><div><label>Cuota</label><input id="impC" inputmode="decimal" value="${r.cuota || ""}"></div>
     <div><label>Casa</label><select id="impK">${CASAS.map(c => `<option ${c === r.casa ? "selected" : ""}>${c}</option>`).join("")}</select></div><div><label>Apostado con</label><select id="impB">${optPag(r)}</select></div>${r.casa === "Betano" ? "" : `<div style="grid-column:1/-1"><label>Link de bet365 (opcional)</label><input id="impL" inputmode="url" autocomplete="off" placeholder="Pegá el de Compartir" value="${esc(linkB3(IMP.texto))}"></div>`}</div>
   <div class="acc"><button class="btn" data-act="impReg">Registrar</button><button class="btn s" data-act="impAje" title="No entra en tus números; sirve para aprender cuánto paga un Crear Apuesta">Es ajeno / ya terminó</button><button class="lnk" data-act="impX">Descartar</button><details class="ayuda" style="margin-left:auto"><summary>texto leído</summary><pre class="sub" style="white-space:pre-wrap;font-size:var(--fs1)">versión ${VER}\n\n${esc(IMP.texto || "")}</pre></details></div>` : `<div class="acc"><button class="btn s" data-act="impFoto">Probar con otra</button><button class="lnk" data-act="impX">Cerrar</button></div>`}${pie}</div>`;
}
/* ---------- Avisos propios de la app de fútbol (ícono y nombre de Props Fútbol) ---------- */
function avisosCard() {
  if (ls("fb_subOk", 0)) return "";
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? `<div class="glass card" style="padding:10px 14px"><span class="sub">🔔 Para recibir avisos de tus apuestas: Compartir → <b>Agregar a inicio</b> y abrí Props Fútbol desde ese ícono.</span></div>` : "";
  return `<div class="glass nota-l"><span>🔔 <b>Avisos de tus apuestas</b><span class="sub" id="subFutOut"> banco, te falta una, ganada o perdida</span></span><button class="btn s" data-act="subFut">Activar</button></div>`;
}
function b64u(s) { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...b].map(c => c.charCodeAt(0))) }
async function activarAvisos() {
  const o = $("subFutOut"), tok = ls("ghTok", "");
  try {
    if (!CFG.vapid) throw new Error("falta la clave de avisos (el robot todavía no corrió)");
    if (!tok) throw new Error("primero cargá el token de GitHub con el botón 🤖 (en Simples)");
    if ((await Notification.requestPermission()) !== "granted") throw new Error("no diste permiso de notificaciones");
    const reg = await navigator.serviceWorker.register("sw.js", { scope: "./" }); await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription(); if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapid) });
    await mandarReg(tok, { sub: sub.toJSON() });
    lsw("fb_subOk", 1); o.textContent = "✅ Listo: en un minuto los avisos de fútbol salen con este ícono.";
    setTimeout(rerender, 4000);
  } catch (e) { o.textContent = "No se pudo: " + e.message }
}
let REG_TAB = ls("fb2_regtab", "abiertas"), AB_SUB = "", AB_IR = ""; if (REG_TAB === "app") REG_TAB = "abiertas"; // AB_SUB: "vivo" o "prox"; AB_IR: el ticket que hay que mostrar
const ESTADOS = [["pendiente", "Pendiente"], ["ganada", "Ganada"], ["perdida", "Perdida"], ["cashout", "Cash out"], ["anulada", "Anulada"]];
// Patas anuladas: la casa recalcula la cuota sin ellas. La estimo con la cuota suelta de las que quedan
// (nunca más que la original); si me falta alguna, no la invento. El cobro real lo cargás en Editar.
function cuotaEf(r, sts) {
  return COMUN.cuotaSin(r.cuota, r.patas, { anul: (pt, k) => pt.nulo || (sts && sts[k] && (sts[k].k === "banco" || sts[k].k === "nula")) });
}
// Ganada con una pata anulada y sin saber cuánto pagaba cada una: falta el monto real. Hasta que lo cargues cuenta como lo apostado, nunca con la cuota completa
const sinCerrarPaga = r => num(r.pagaba) || paga(r, cuotaEf(r).c ?? 1); // r.pagaba: lo que mostraba la casa al cerrar, ya sin las anuladas. Si no: lo que hubiera pagado un ticket cerrado antes, sin las anuladas
const faltaCobro = r => r.estado === "ganada" && !num(r.cobro) && r.cuota > 0 && r.stake > 0 && cuotaEf(r).c == null;
const cobrado = r => r.estado === "ganada" ? (num(r.cobro) || paga(r, r.cuota ? cuotaEf(r).c ?? 1 : 0)) : r.estado === "cashout" ? (num(r.cobro) || 0) : r.estado === "anulada" ? mio(r) : r.aseg ? num(r.dev) || 0 : 0;
const resPata = p => p.res === 1 ? "✅" : p.res === 0 ? "❌" : p.nulo ? "⚪" : "";
// Estado corto de una apuesta abierta: en vivo (minuto), por empezar (hora) o esperando el resultado
function estadoAb(r) {
  const is = r.patas.map(infoP).filter(Boolean);
  const vivo = is.find(i => enJuego(i) && VIV[i.mid] && VIV[i.mid].est === "in");
  if (vivo) return `<span class="pill vivo"><span class="punto"></span>${esc(VIV[vivo.mid].reloj)}</span>`;
  const fut = is.filter(i => new Date(i.hora) > Date.now()).sort((a, b) => new Date(a.hora) - new Date(b.hora))[0];
  if (fut) return `<span class="pill">${hora(fut.hora)}</span>`;
  return `<span class="pill">esperando resultado</span>`;
}
// Link de "Compartir" de bet365: reabre el mismo ticket en su app, con la cuota del momento. Se acepta solo ese formato, aunque venga con texto alrededor
const linkB3 = t => { const m = String(t || "").match(/https:\/\/www\.bet365\.(?:bet\.ar|com|[a-z]{2,3}(?:\.[a-z]{2})?)\/s\/r\/[\w-]{3,40}(?![\w./-])/i); return m ? m[0] : "" };
const botB3 = (r, corto) => { const l = linkB3(r.link); return l ? `<a class="lnk" href="${esc(l)}" target="_blank" rel="noopener" title="Abre este mismo ticket en bet365 con la cuota de ahora">${corto ? "bet365 ↗" : "🔗 Abrir en bet365"}</a>` : "" };
// Con qué se apostó: plata, bono, o plata con el seguro de la casa (si se pierde, la devuelve en bonos de apuesta)
const optPag = r => [["", "Plata", !r.bono && !r.aseg], ["1", "Bono", r.bono], ["a", "Asegurada", r.aseg && !r.bono]].map(([v, n, on]) => `<option value="${v}" ${on ? "selected" : ""}>${n}</option>`).join("");
const ponePag = (r, v) => { r.bono = v === "1" ? 1 : 0; r.aseg = v === "a" ? 1 : 0 };
function editar(r) {
  return `<div class="reg-ed"><div><label>Monto $</label><input data-r="${r.id}" data-f="stake" inputmode="decimal" value="${r.stake || ""}"></div><div><label>Cuota</label><input data-r="${r.id}" data-f="cuota" inputmode="decimal" value="${r.cuota ? fmtC(r.cuota) : ""}"></div>
   <div><label>Casa</label><select data-r="${r.id}" data-f="casa">${CASAS.map(c => `<option ${c === (r.casa || "bet365") ? "selected" : ""}>${c}</option>`).join("")}</select></div>
   <div><label>Estado</label><select data-r="${r.id}" data-f="estado">${ESTADOS.map(([v, n]) => `<option value="${v}" ${r.estado === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
   <div><label>Apostado con</label><select data-r="${r.id}" data-f="bono">${optPag(r)}</select></div>
   <div><label>Suplente+</label><select data-r="${r.id}" data-f="ss"><option value="" ${r.patas.some(p => p.ss) ? "" : "selected"}>Sí</option><option value="1" ${r.patas.length && r.patas.every(p => p.ss) ? "selected" : ""}>No</option></select></div>${(r.casa || "bet365") === "bet365" ? `<div style="grid-column:1/-1"><label>Link de bet365 (Compartir)</label><input data-r="${r.id}" data-f="link" inputmode="url" autocomplete="off" placeholder="Pegá el link para volver a abrirlo" value="${esc(linkB3(r.link))}"></div>` : ""}</div>
   ${r.estado === "cashout" || r.estado === "ganada" ? `<div class="acc"><label>${r.estado === "ganada" ? "Cobré $ (si la casa recalculó)" : "Cobrado $"}</label><input data-r="${r.id}" data-f="cobro" inputmode="decimal" value="${esc(r.cobro || "")}"></div>` : r.estado === "perdida" && r.aseg ? `<div class="acc"><label>Me devolvieron $ (en plata)</label><input data-r="${r.id}" data-f="dev" inputmode="decimal" placeholder="Vacío si fue en bono" value="${esc(r.dev || "")}"></div>` : ""}`;
}
// Lista de patas del desplegado: antes del partido (datos), o con su resultado y la corrección a mano
function patasDet(r) {
  const empezo = r.patas.some(pt => { const i = infoP(pt); return i && new Date(i.hora) <= Date.now() });
  if (!empezo) return `<ul class="pl">${r.patas.map(p => { const ub = ubicar(p), x = ub ? FB.xiEstado(ub.p, ub.j) : null;
    return `<li><span class="pl-n">${escudoId(p.eqId, "m")}<b>${esc(p.jug)}</b> <span class="mk sub">${ico(p.s)}${esc(selTxt(p))}</span></span><span class="sub">${p.p40 != null ? pct(p.p40) : ""}${x ? " · " + esc(x.txt) : ""}</span></li>` }).join("")}</ul>`;
  return `<ul class="pl">${r.patas.map((p, i) => `<li><span class="pl-n"><span class="pl-r">${resPata(p) || "⏳"}</span><b>${esc(p.jug)}</b> <span class="mk sub">${ico(p.s)}${esc(selTxt(p))}</span></span>
    <span class="pl-a"><span class="sub">${p.val != null ? "hizo " + p.val : p.nulo ? "no jugó" : ""}</span><button class="mini-b ${p.res === 1 ? "on" : ""}" data-act="res" data-r="${r.id}" data-i="${i}" data-v="1" aria-label="Salió">✓</button><button class="mini-b ${p.res === 0 ? "on" : ""}" data-act="res" data-r="${r.id}" data-i="${i}" data-v="0" aria-label="No salió">✕</button></span></li>`).join("")}</ul>
   <div class="sub" style="margin-top:6px">Se marcan solas al terminar (con Suplente+). Si tu casa liquidó distinto, tocá ✓ o ✕.</div>`;
}
/* ---------- Apuestas: lista al estilo de las casas (bet365 / Betano), más limpia ---------- */
let SEC_CERR = ls("fb2_secCerr", {}); // secciones de Abiertas contraídas (se recuerdan)
let REG_FIL = FIL.lee().fil || "todas", REG_CASA = FIL.lee().casa || "todas";
const corto3 = n => String(n || "").replace(/^(FC|CF|SSC|SK|AFC|RB|CA|AS|SC)\s+/i, "").slice(0, 3).toUpperCase();
const MERC_C = { remates: "Remates", al_arco: "Remates al arco", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas", atajadas: "Atajadas", tarjetas: "Tarjeta" };
// Estado de una pata ahora: en vivo (ESPN), terminada (resultado) o por jugarse
function xiPata(pt) {
  const x = pt.mid && XIS && XIS[pt.mid]; if (!x || x.xi !== "confirmed" || !x.tit || x.tit.length < 20) return null;
  // "Al banco" solo con los 22: si al XI le falta un nombre, el que falta puede ser justo este (pasó con Hinshelwood, 2/1/2027)
  const no = x.tit.length >= 22 ? "banco" : null;
  if (pt.pid && x.tit.map(String).includes(String(pt.pid))) return "tit";
  if ((x.extra || []).some(n => FB.puedeSer(pt.jug, n))) return "tit"; // leído en la foto del club, pero no estaba en el plantel de LudoProps
  const ns = Object.values(x.nom || {}).map(v => v[0]); if (pt.pid) return no; if (ns.length < 20) return null;
  return ns.some(n => FB.puedeSer(pt.jug, n)) ? "tit" : no;
}
const NOSEJUEGA = { postergado: "postergado", suspendido: "suspendido" };
function estPata(pt) {
  const i = infoP(pt), x = i && VIV[i.mid], PO = i && RES[i.mid] && NOSEJUEGA[RES[i.mid].e];
  if (PO && pt.res == null && !pt.nulo) return { k: "pend", po: 1, nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5, nota: `partido ${PO}: fijate cómo la cerró la casa y marcala` };
  if (pt.res === 1 || pt.res === 0 || pt.nulo) return { ...(x && !x.sin && x.jug && !pt.nulo ? (v => v && v.rep && v.propio < v.nec ? { rep: v.rep, propio: v.propio } : {})(VIVO.pata(x, pt)) : {}), k: pt.nulo ? "nula" : pt.res ? "ok" : "mal", val: pt.val, nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5 };
  if (i && enJuego(i) && x && !x.sin && x.est !== "pre") { const v = VIVO.pata(x, pt);
    if (v.perdida && !v.noJuega) return { k: "mal", val: v.val, nec: v.nec, nota: "lo cambiaron · sin Suplente+: pata perdida" };
    if (v.noJuega) return x.est === "post" ? { k: "nula", nota: v.fuera ? "no estuvo en el partido" : "no fue titular", nec: v.nec } : { k: "banco", nota: v.fuera ? "no está en la lista del partido · se anula" : v.val ? `entró desde el banco (${v.val}) · no cuenta, se anula` : "no es titular · se anula", nec: v.nec };
    // Ritmo: cuánto lleva contra lo que necesita a esta altura (para el cash out: 3/4 al 38' no es lo mismo que 2/4 al 65')
    const mR = x.est === "in" ? minutoDe(x) : 0, espR = v.nec && mR ? v.nec * Math.min(mR, 90) / 90 : null;
    const ritmo = espR != null && !v.ok && !v.sin && v.val != null ? (v.val >= espR + 0.5 ? "adelantado" : v.val < espR - 0.5 ? "atrasado" : "al día") : "";
    return { k: v.ok ? "ok" : "vivo", val: v.val, nec: v.nec, rep: v.rep && v.propio < v.nec ? v.rep : null, propio: v.propio, nota: [(v.sin && !v.man ? "sin dato en vivo" : v.sale && !v.rep && !v.ok ? "lo cambiaron · todavía no sé quién entró" : v.man ? "cargado a mano" : "")].filter(Boolean).join(" · "), rit: ritmo, c: chanceViva(pt, x, v), man: v.sin || v.man } }
  if (empezo(i) && (!x || x.sin || x.error)) return { k: "pend", nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5, nota: "en juego · esta liga no tiene datos en vivo, se liquida al terminar" };
  if (i && !empezo(i) && new Date(i.hora).getTime() > Date.now() - 5 * 60000) { const xp = xiPata(pt);
    if (xp === "banco") return { k: "banco", pre: 1, nota: "no es titular (XI oficial) · se va a anular", nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5 };
    if (xp === "tit") return { k: "pend", nota: "titular confirmado", nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5 } }
  if (pt.s === "otro") return { k: "pend", nec: null }; // mercado de equipo (goles, córners, resultado): no tiene datos en vivo, se marca al terminar
  if (!i && !pt.mid) return { k: "pend", nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5, nota: "no encuentro el partido todavía" };
  if (VIVO.sinVivo(pt.s)) return { k: "pend", nec: pt.L + 0.5, nota: "barridas: puede no haber dato en vivo, se cierra al terminar" };
  return { k: "pend", nec: pt.s === "tarjetas" ? 1 : pt.L + 0.5 };
}
const ICO_EST = { ok: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="var(--g)"/><path d="M6 10.3l2.6 2.6L14 7.6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mal: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#e5484d"/><path d="M7 7l6 6M13 7l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  banco: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="var(--mu)" opacity=".35"/><path d="M6 10h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  nula: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="var(--mu)" opacity=".5"/><path d="M6 10h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  vivo: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="var(--pc,#ff5a1f)" stroke-width="2.5"/></svg>',
  pend: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="var(--mu)" stroke-width="2" opacity=".7"/></svg>' };
// Barra como la de bet365: avance, marca de la línea (1.5) y el valor en una burbuja
function barra365(st, nk) {
  if (st.val == null) return "";
  const nec = Math.ceil(st.nec), f = Math.min(1, st.val / nec);
  return `<span class="b3 ${st.k}"><i class="b3-f" style="width:${(f * 100).toFixed(1)}%"></i></span><b class="b3-v ${st.k}"><span${nk ? ` data-nk="${nk}"` : ""}>${st.val}</span>/${nec}</b>`;
}
// Posición del jugador, chiquita al lado del nombre: DEL delantero, MED mediocampista, DEF defensor, ARQ arquero
const POS_N = { DEL: ["DEL", "Delantero"], MED: ["MED", "Mediocampista"], DEF: ["DEF", "Defensor"], POR: ["ARQ", "Arquero"] };
const posP = pos => POS_N[pos] ? `<span class="posj p-${pos}" title="${POS_N[pos][1]}">${POS_N[pos][0]}</span>` : "";
// Patas de partidos lejanos (todavía sin cargar): posición y cuánto acierta, sacado del historial del jugador que junta el robot
const HP = {}; let HP_TIMER = 0, HP_CARGANDO = 0;
function histPata(pt) {
  if (pt.s === "tarjetas") return null;
  const key = FB.normT(pt.jug) + "|" + FB.normT(pt.eq || "") + "|" + pt.s + "|" + pt.L;
  if (key in HP) return HP[key];
  HP[key] = null; HP_CARGANDO++;
  (async () => {
    try {
      if (!JB_IDX) JB_IDX = (await gistRaw("jug-idx.json")) || {};
      let c = pt.pid && JB_IDX[pt.pid] ? [[String(pt.pid), JB_IDX[pt.pid]]] : Object.entries(JB_IDX).filter(([, v]) => FB.mismoJugador(pt.jug, v[0]));
      if (c.length > 1 && pt.eq) { const e = c.filter(([, v]) => FB.normT(v[1]).split(" ").some(w => w.length >= 4 && FB.normT(pt.eq).includes(w))); if (e.length) c = e; }
      if (c.length > 1) { const ex = c.filter(([, v]) => FB.normT(v[0]) === FB.normT(pt.jug)); if (ex.length) c = ex; }
      if (!c.length) return;
      c.sort((a, b) => (b[1][4] || 0) - (a[1][4] || 0)); // el más reciente
      const es = JB_H[c[0][0]] || await jbHist(c[0][0]); if (!es) return;
      const h = es.find(e => e.s === pt.s && e.L === pt.L);
      HP[key] = { pos: c[0][1][2], eq: c[0][1][1], h };
    } catch (e) { COMUN.anota("histPata", e) } finally { HP_CARGANDO--; clearTimeout(HP_TIMER); HP_TIMER = setTimeout(() => { if (!HP_CARGANDO) rerender(); }, 150); }
  })();
  return null;
}
// La pata siempre dice de qué es: "3+ faltas cometidas", aunque se haya guardado solo "3+"
const selTxt = pt => /^\d+\+?$/.test(String(pt.sel || "").trim()) || !pt.sel ? FB.sel(pt.s, pt.L) : pt.sel;
const MERC_T = { remates: "remates", al_arco: "al arco", recibidas: "faltas recibidas", faltas: "faltas", entradas: "barridas", atajadas: "atajadas" };
// Un solo color por pata: verde bien (cumplió o va adelantado), amarillo justo, rojo mal (atrasado o no llegó)
const colPata = st => st.k === "ok" ? "g" : st.k === "mal" ? "r" : st.k === "vivo" && st.val != null ? (st.rit === "adelantado" ? "g" : st.rit === "atrasado" ? "r" : "a") : "";
const casiPata = st => st.k === "vivo" && st.val > 0 && Math.ceil(st.nec) - st.val === 1;
// Nombre y club entran juntos en el renglón: si no dan, el nombre de pila va con la inicial, y si sigue largo queda el apellido
const nomPata = (n, eq) => { n = String(n || ""); const w = n.split(" "), e = eq ? eqCorto(eq).length : 0; if (!e || w.length < 2 || n.length + e < 28) return n; const ap = w.slice(1).join(" "); return ap.length + e < 23 ? w[0][0] + ". " + ap : ap };
function filaPata(r, pt, k, comun) {
  const st = estPata(pt); if (comun && comun.has(st.nota)) st.nota = ""; const ub = ubicar(pt), H = st.k === "pend" && pt.p40 == null && r.estado === "pendiente" ? histPata(pt) : null;
  const eq = pt.eq || (ub ? eqDe({ p: ub.p, j: ub.j }).n : "") || (H && H.eq) || "";
  const paso = st.man && r.estado === "pendiente" ? `<span class="paso"><button class="mini-b" data-act="man" data-r="${r.id}" data-i="${k}" data-d="-1" aria-label="Restar">−</button><button class="mini-b" data-act="man" data-r="${r.id}" data-i="${k}" data-d="1" aria-label="Sumar">+</button></span>` : "";
  const corr = r.estado !== "pendiente" || pt.s === "otro" || st.k === "ok" || st.k === "mal" ? `<span class="corr"><button class="mini-b ${pt.res === 1 ? "on" : ""}" data-act="res" data-r="${r.id}" data-i="${k}" data-v="1" aria-label="Marcar que salió">✓</button><button class="mini-b ${pt.res === 0 ? "on" : ""}" data-act="res" data-r="${r.id}" data-i="${k}" data-v="0" aria-label="Marcar que no salió">✕</button></span>` : "";
  const nota = [st.nota, st.k === "nula" && !st.nota ? "anulada (no jugó)" : st.k === "nula" ? "se anula" : "", st.k === "pend" && pt.p40 != null ? "acierta " + pct(pt.p40) : H && H.h ? `acierta ${pct(H.h.hit)} (últ. 10: ${H.h.W[10].h}/${H.h.W[10].n})` : ""].filter(Boolean).join(" · ");
  if (st.po) { const bt = (v, t) => `<button class="btn s" style="margin:0;padding:7px 12px;font-size:var(--fs3)" data-act="res" data-r="${r.id}" data-i="${k}" data-v="${v}">${t}</button>`; return `<li style="--i:${k}" class="lg pend"><span class="lg-i">${ICO_EST.pend}</span><div class="lg-b"><div class="lg-t"><span class="lg-n"><b>${esc(pt.jug)}</b>${eq ? ` <span class="lg-eq">${esc(eq)}</span>` : ""}</span></div><div class="lg-s">${esc(selTxt(pt))} · ${esc(st.nota)}</div><span style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${bt(1, "Salió")}${bt(0, "No salió")}${bt("n", "Anulada")}</span></div></li>` }
  const acc = paso || (corr && ABIERTO.has("e" + r.id)) ? `<span class="lg-a">${paso}${ABIERTO.has("e" + r.id) ? corr : ""}</span>` : "";
  if (pt.s === "otro") return `<li style="--i:${k}" class="lg ${st.k}${st.k === "ok" ? " c-g" : st.k === "mal" ? " c-r" : ""}"><span class="lg-i">${ICO_EST[st.k]}</span><div class="lg-b"><div class="lg-t"><span class="lg-n"><b>${esc(pt.jug)}</b></span></div><div style="font-size:var(--fs3)">${esc(pt.sel || "")}${st.k === "ok" ? " · salió" : st.k === "mal" ? " · no salió" : ""}</div>${ABIERTO.has("e" + r.id) ? `<span class="lg-a">${corr}</span>` : ""}</div></li>`;
  const col = colPata(st), casi = casiPata(st);
  return `<li style="--i:${k}" class="lg ${st.k}${col ? " c-" + col : ""}${casi ? " casi" : ""}"><span class="lg-i">${ICO_EST[st.k]}</span><div class="lg-b">
    <div class="lg-t"><span class="lg-n">${st.rep ? `<i class="ent" aria-label="Entró">▲</i><b class="ent">${esc(nomPata(st.rep, eq))}</b>` : `<b>${esc(nomPata(pt.jug, eq))}</b>`}${eq ? ` <span class="lg-eq">${esc(eqCorto(eq))}</span>` : ""}</span><span class="supb${pt.ss ? " sin" : st.rep ? " on" : ""}"${pt.ss ? ' title="Sin Suplente+"' : ""}>S+</span><span class="lg-c" data-nk="c${r.id}-${k}">${st.c != null && st.k === "vivo" ? (st.c > 0 && st.c < 0.01 ? "&lt;1%" : pct(st.c)) : ""}</span></div>
    ${st.rep ? `<div class="lg-sal"><i aria-label="Salió">▼</i><s>${esc(pt.jug)}</s> <span>· hizo ${st.propio}</span></div>` : ""}<div class="lg-r"><span class="lg-m">${esc(selTxt(pt))}</span>${barra365(st, `p${r.id}-${k}`) || `<span class="lg-s">${esc(nota)}</span>`}${acc || (st.val != null ? `<span class="b3-r${casi ? " fal" : ""}">${casi ? "le falta 1" : st.k === "ok" ? "cumplió" : st.k === "mal" ? "no llegó" : st.rit || ""}</span>` : "")}</div>${nota && st.val != null ? `<div class="lg-s">${esc(nota)}</div>` : ""}</div></li>`;
}
// El mismo partido puede venir con dos números distintos (LudoProps y calendario): también lo reconozco por equipos y hora
const mismoP = (a, b) => a.mid === b.mid || (a.eq.length === 2 && b.eq.length === 2 && Math.abs(Date.parse(a.hora) - Date.parse(b.hora)) < 3 * 3600e3 && [0, 1].every(k => eqParecido(a.eq[k], b.eq[k])));
const partidosTk = r => { const ms = []; r.patas.forEach(pt => { const i = infoP(pt); if (i && !ms.some(m => mismoP(m, i))) ms.push(i) }); return ms };
// Un ticket de varios partidos va separado: el marcador y, abajo, las patas de ese partido. Con uno solo queda la lista de siempre
function patasDe(r, comun) {
  const ms = partidosTk(r), ol = l => `<ol class="lgs${ENTRA === "r" + r.id ? " entra" : ""}" style="--n:${r.patas.length}">${l.map(k => filaPata(r, r.patas[k], k, comun)).join("")}</ol>`, todas = r.patas.map((_, k) => k);
  if (ms.length < 2) return ol(todas) + `<div class="pms">${partidosDe(r, ms)}</div>`;
  const de = k => { const i = infoP(r.patas[k]); return i ? ms.findIndex(m => mismoP(m, i)) : -1 }, sin = todas.filter(k => de(k) < 0);
  return ms.map((m, n) => `<section class="lgp">${partidosDe(r, [m], ms)}${ol(todas.filter(k => de(k) === n))}</section>`).join("") + (sin.length ? `<section class="lgp">${ol(sin)}</section>` : "");
}
function partidosDe(r, ms, todos = ms) {
  return ms.map(i => { const x = VIV[i.mid], R = RES[i.mid], g = x && !x.sin && x.est !== "pre" ? [x.gl, x.gv] : R && R.g ? R.g : null;
    const t = x && x.est === "in" ? `<span class="rel" data-nk="t${r.id}-${i.mid}">${esc(x.reloj)}</span>` : g ? '<span class="sub">Final</span>' : empezo(i) ? '<span class="rel">en juego</span>' : new Date(i.hora).toDateString() !== new Date().toDateString() ? `<span class="sub">${new Date(i.hora).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" })} ${hora(i.hora)}</span>` : `<span class="sub">${hora(i.hora)}</span>`;
    return `<div class="pm" data-act="prevAbrir" data-mid="${esc(String(i.mid))}" data-mids="${esc(todos.map(m => m.mid).join(","))}" title="Ver la previa"><span class="pm-e">${escudoId(i.ids && i.ids[0], "m")}<span class="pm-n">${esc(eqCorto(i.eq[0] || ""))}</span></span><b data-nk="gl${r.id}-${i.mid}">${g ? g[0] : ""}</b><span class="pm-t">${t}</span><b data-nk="gv${r.id}-${i.mid}">${g ? g[1] : ""}</b><span class="pm-e d"><span class="pm-n">${esc(eqCorto(i.eq[1] || ""))}</span>${escudoId(i.ids && i.ids[1], "m")}</span></div>` }).join("");
}
function pillEst(r) {
  if (r.estado === "ganada") return `<span class="pl2 ok">Ganada · ${faltaCobro(r) ? "falta cuánto cobraste" : plata(cobrado(r))}</span>`;
  if (r.estado === "perdida") return `<span class="pl2 mal">Perdida${r.aseg ? num(r.dev) ? " · devolvieron " + plata(num(r.dev)) : num(r.devB) || r.stake ? ` · vuelven ${plata(num(r.devB) || r.stake)} en bono` : " · vuelve en bono" : ""}</span>`;
  if (r.estado === "cashout") return `<span class="pl2 co">Cash out · ${plata(cobrado(r))}</span>`;
  if (r.estado === "anulada") return `<span class="pl2">Anulada</span>`;
  const is = r.patas.map(infoP).filter(Boolean), v = is.find(i => enJuego(i) && VIV[i.mid] && VIV[i.mid].est === "in");
  if (v) return `<span class="pl2 vivo"><i class="punto"></i><span data-nk="m${r.id}">${esc(VIV[v.mid].reloj)}</span></span>`;
  if (is.some(i => VIV[i.mid] && VIV[i.mid].est === "post") && !is.some(i => enJuego(i) && VIV[i.mid] && VIV[i.mid].est === "in")) return `<span class="pl2">Final · esperando resultado</span>`;
  // Sin datos en vivo: pasadas ~2 h del inicio ya no digo "En juego"
  if (is.some(empezo)) return is.every(i => Date.now() - Date.parse(i.hora) > 115 * 60000) ? `<span class="pl2">Terminando · esperando resultado</span>` : `<span class="pl2 vivo"><i class="punto"></i>En juego</span>`;
  const fut = is.filter(i => new Date(i.hora) > Date.now()).sort((a, b) => new Date(a.hora) - new Date(b.hora))[0];
  return fut ? `<span class="pl2">${new Date(fut.hora).toDateString() === new Date().toDateString() ? "" : new Date(fut.hora).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }) + " "}${hora(fut.hora)}</span>` : `<span class="pl2">Esperando</span>`;
}
// Cuánto vale el ticket ahora (chance en vivo × lo que paga, sin las patas anuladas) y si conviene el cash out que ofrece la casa
function cuotaViva(r, sts) {
  return r.cuota || null; /* Betano mantiene la cuota del Crear Apuesta aunque se anulen patas (el cash out lo confirma) */
}
function veredictoCO(r) {
  const of = r.oferta, j = r._justo && r._justo + (r._seg || 0); if (!of || !j) return `<span class="sub">Poné lo que te ofrece ${esc(r.casa || "la casa")} y te digo</span>`;
  const d = of / j - 1, viejo = r.ofts && Date.now() - r.ofts > 180000 ? ` <span class="sub">· la oferta es de hace ${Math.round((Date.now() - r.ofts) / 60000)} min, cambiala</span>` : "";
  const cmp = `Te ofrecen ${plata(of)}, vale ${plata(j)}${r._seg ? " contando el seguro" : ""}`;
  return (d >= 0.1 ? `<b class="pos">💸 CERRÁ.</b> ${cmp}: pagan ${d > 2 ? "más del triple" : Math.round(d * 100) + "% de más"}` : d > -0.1 ? `<b>➖ PAREJO.</b> ${cmp}. Cerrar asegura, seguir arriesga` : `<b class="neg">⏳ AGUANTÁ.</b> ${cmp}: te pagan ${Math.round(-d * 100)}% menos`) + viejo;
}
function sinCerrar(r, chance) {
  const pot = sinCerrarPaga(r), co = cobrado(r);
  if (r.sinCO === "ganada") return `<div class="co-t co-h"><div class="co-r"><b class="neg">Si no cerrabas, ganabas ${plata(pot)}</b> <span class="sub">· el cash out te costó ${plata(pot - co)}</span></div></div>`;
  if (r.sinCO === "perdida") return `<div class="co-t co-h"><div class="co-r"><b class="pos">Bien cerrado: si seguías, perdías</b> <span class="sub">· te salvó ${plata(co)}</span></div></div>`;
  if (r.sinCO === "anulada") return `<div class="co-t co-h"><div class="co-r"><b>Si no cerrabas, te devolvían ${r.bono ? "el bono" : plata(r.stake || 0)}</b></div></div>`;
  if (chance == null) return "";
  return `<div class="co-t co-h"><div class="co-r"><span class="sub">Cerraste en ${plata(co)}${r.coMin ? ` (${esc(r.coMin)}${/^\d+$/.test(r.coMin) ? "'" : ""})` : ""} · si seguías: chance <b>${pct(chance)}</b> ${num(r.pagaba) || cuotaEf(r).c != null ? `de cobrar ${plata(pot)} · ahora valdría ${plata(chance * pot)}` : "de que salga"}</span></div></div>`;
}
function tiraCO(r, chance, sts) {
  if (r.estado === "cashout") return sinCerrar(r, chance);
  if (r.estado === "pendiente" && r.stake && chance == null && sts && sts.some(s => s.k === "vivo" || s.k === "ok") && !sts.some(s => s.k === "mal")) return `<div class="co-t co-h"><div class="co-r"><span class="sub">Para decirte si conviene cerrar me falta el dato de una pata (por ejemplo barridas): cargala con − y +.</span></div></div>`;
  if (chance == null || !r.stake || r.estado !== "pendiente") return "";
  const cv = cuotaViva(r, sts); if (!cv) return "";
  const pot = paga(r, cv); r._justo = chance * pot; r._seg = r.aseg ? (num(r.devB) || r.stake) * (1 - chance) * .65 : 0; /* devB: bono de una promo. Asegurada = lo que vuelve solo si pierde; sin asegurar = lo que dan por apostar, salga o no */ // si se pierde vuelve en bonos: valen ~65% de lo mismo en plata (igual que NBA)
  return `<div class="co-t"><div class="co-v"><span class="sub">Vale ahora</span><b>${plata(r._justo)}</b><span class="sub">${pct(chance)} de ${plata(pot)}${r._casa ? `<br>te ofrecerían ~${plata(r._casa * pot)}` : ""}</span></div>
    <label class="co-o"><span class="sub">Cash out</span><input inputmode="decimal" placeholder="$" data-ofe="${r.id}" value="${r.oferta ? String(r.oferta).replace(".", ",") : ""}"></label>
    <div class="co-r" id="cor-${r.id}">${veredictoCO(r)}</div>${r._seg ? `<div class="co-r"><span class="sub">Asegurada: si cerrás, fijate si perdés los ${plata(r.stake)} en bono</span></div>` : ""}
    <button class="btn s co-b" data-act="cobAbrir" data-r="${r.id}">💵 Cerré con este cash out</button></div>`;
}
/* Cash out ya hecho en la casa: ponés cuánto te dieron y deslizás para anotarlo (así no se cierra un ticket con un toque sin querer) */
let COB = null;
const premioR = r => { const ce = cuotaEf(r); return r.stake && ce.c ? paga(r, ce.c) : 0 };
function cobTxt(r, v) { const p = premioR(r); if (!v) return p ? `Pagaba ${plata(p)} completo` : "Poné lo que te dieron";
  if (p && v > p * 1.05) return `Es más que el premio (${plata(p)}): fijate el número`;
  const d = v - mio(r); return `${!r.stake ? "" : d >= 0 ? `Quedás <b class="pos">+${plata(d)}</b>` : `Recuperás una parte: <b class="neg">−${plata(-d)}</b>`}${p ? ` · el ${pct(v / p)} del premio` : ""}` }
const cobLab = v => v ? `Deslizá para cerrar en ${plata(v)}` : "Deslizá para cerrarlo";
const cobHtml = r => `<div class="cob" data-cob="${r.id}"><div class="cob-m"><label for="cob-v">¿Cuánto te dieron?</label><input id="cob-v" data-ofe="cob" inputmode="decimal" autocomplete="off" placeholder="$" value="${esc(COB.v)}"></div><div class="cob-d" id="cob-d" role="status">${cobTxt(r, num(COB.v))}</div>${EFE.desl(r.id, cobLab(num(COB.v)))}</div>`;
document.addEventListener("input", e => { if (!COB || e.target.id !== "cob-v") return; COB.v = e.target.value; const r = REG.find(x => x.id === COB.id), v = num(COB.v); if (!r) return; const c = e.target.closest(".cob"); c.classList.remove("no"); $("cob-d").innerHTML = cobTxt(r, v); const s = c.querySelector(".desl>span"); s.textContent = cobLab(v); c.querySelector(".desl>button").setAttribute("aria-label", cobLab(v)) });
document.addEventListener("desliza-puede", e => { const r = COB && REG.find(x => x.id === COB.id), v = COB && num(COB.v), p = r ? premioR(r) : 0; if (r && v > 0 && !(p && v > p * 1.05)) return;
  e.preventDefault(); const c = e.target.closest(".cob"); if (!c) return; c.classList.remove("no"); void c.offsetWidth; c.classList.add("no"); if (!(v > 0)) $("cob-d").textContent = "Primero poné cuánto te dieron"; $("cob-v").focus() });
document.addEventListener("mantuvo", e => { const id = e.target.dataset.r, t = REG.find(x => x.id === id); if (!t) return; borrarReg(id); FREN[id] = Date.now() + 6500; clearTimeout(syncT); syncT = setTimeout(subirReg, 7000); MNU = ""; rerender();
  COMUN.aviso("Ticket borrado", "Deshacer", () => { delete FREN[id]; SYNC.del = SYNC.del.filter(i => i !== id); if (SYNC.envD) delete SYNC.envD[id]; if (!REG.some(x => x.id === id)) REG.push(t); guardarReg(id); rerender() }) }); // el ticket se despide y los demás se corren: vidrio.js, acomoda
document.addEventListener("desliza-listo", () => { const r = COB && REG.find(x => x.id === COB.id); if (!r) return; r.oferta = num(COB.v); COB = null; cerrarCO(r) });
function cerrarCO(r) {
  const m = r.patas.map(infoP).find(i => i && VIV[i.mid] && VIV[i.mid].est === "in");
  anotarOferta(r); r.estado = "cashout"; r.autoEst = 0; r.cobro = r.oferta || r.cobro || null; r.coMin = m ? VIV[m.mid].reloj : null; r.coTs = Date.now();
  ABIERTO.add("r" + r.id); lsw("fb2_reg", REG); guardarReg(r.id); liquidar(); rerender();
}
// Barra general del ticket: suma lo que necesitan todas las patas que cuentan y lo que ya llevan (como bet365)
function barraTicket(sts, chance, id) {
  const vale = sts.filter(s => s.k !== "banco" && s.k !== "nula" && s.nec);
  if (!vale.length || !vale.some(s => s.val != null || s.k === "ok" || s.k === "mal")) return "";
  const tot = vale.reduce((a, s) => a + Math.ceil(s.nec), 0), van = vale.reduce((a, s) => a + (s.k === "ok" ? Math.ceil(s.nec) : Math.min(s.val || 0, Math.ceil(s.nec))), 0);
  const cay = vale.some(s => s.k === "mal"), lleno = vale.every(s => s.k === "ok"), p = Math.round(van / tot * 100);
  return `<span class="bt-pg ${cay ? "mal" : lleno ? "ok" : ""}"><span class="bt-pb"><i style="width:${p}%"></i></span><span class="bt-pt"><b data-nk="v${id}">${van}</b> de ${tot}${cay ? " · se cayó una" : lleno ? " · ¡salieron todas!" : chance != null ? ` · chance <b data-nk="q${id}">${chance > 0 && chance < 0.01 ? "menos de 1%" : pct(chance)}</b>` : ""}</span></span>`;
}
// Casa con sus colores (sin usar sus logos): Betano naranja, bet365 verde con amarillo, Stake azul oscuro
const casaTag = c => `<span class="casa-t c-${(c || "Otra").replace(/\W/g, "")}">${esc(c || "Otra")}</span>`;
// Qué tan cerca quedó: las patas que no salieron y por cuánto ("Sima 2 de 3 · le faltó 1")
function faltoTxt(r, sts) {
  const m = r.patas.map((p, k) => [p, sts[k]]).filter(([p, s]) => s.k === "mal");
  if (!m.length) return "";
  const t = m.map(([p, s]) => `${esc(p.jug.split(" ").slice(-1)[0])} ${s.val != null ? `${s.val} de ${s.nec}` : esc(String(p.sel || "").split(" ")[0])}`).join(" · ");
  const uno = m.length === 1 && m[0][1].val != null && m[0][1].nec - m[0][1].val === 1;
  return `<span class="bt-falto">${uno ? "😖 Por un pelo: " : m.length === 1 ? "Se cayó por una pata: " : "No salieron: "}${t}</span>`;
}
let MNU = ""; // ticket con el menú "⋯" abierto
let ENTRA = ""; // el ticket que se acaba de abrir con el dedo ("r"+id): solo ese dibujo entra animado
const signo = g => (g > 0 ? "+" : g < 0 ? "−" : "") + plata(Math.abs(g));
// Cerrado con cash out y el partido sigue: una línea con lo que ganaste y cómo viene. Tocándolo se abre entero
function filaCobrada(r) {
  if (ABIERTO.has("r" + r.id)) return filaApuesta(r);
  const sts = r.patas.map(estPata), v = sts.filter(s => s.k !== "banco" && s.k !== "nula" && s.nec), tot = v.reduce((a, s) => a + Math.ceil(s.nec), 0), van = v.reduce((a, s) => a + (s.k === "ok" ? Math.ceil(s.nec) : Math.min(s.val || 0, Math.ceil(s.nec))), 0);
  const mal = sts.findIndex(s => s.k === "mal"), quedan = sts.filter(s => s.k !== "banco" && s.k !== "nula"), g = cobrado(r) - mio(r), ap = p => esc(String(p.jug).split(" ").slice(-1)[0]);
  const como = mal >= 0 ? `te salvó: falló ${ap(r.patas[mal])}` : quedan.length && quedan.every(s => s.k === "ok") ? "salió completo" : tot ? `va ${van} de ${tot}` : "";
  const js = [...new Map(r.patas.map((p, k) => [ap(p), sts[k].k])).entries()].map(([n, k]) => `<span class="rs-${k}">${n}</span>`).join(", ");
  return `<li id="bt-${r.id}" class="bt cobr"><button class="bt-h" data-act="tog" data-k="r${r.id}" aria-expanded="false" aria-label="Cerrado en ${esc(plata(cobrado(r)))}: ver el ticket"><span class="cb-t"><span class="cb-j">${js}</span><span class="cb-s">${casaTag(r.casa)} @${fmtC(r.cuota).replace(/,00$/, "")}${como ? ` · <span data-nk="cb${r.id}">${como}</span>` : ""}</span></span><b class="cb-g ${g > 0 ? "pos" : g < 0 ? "neg" : ""}">${signo(g)}</b></button></li>`;
}
// Chance en vivo del ticket y lo que suele ofrecer la casa; null si todavía no arrancó o falta el dato de una pata
function valorTk(r, sts) { const cs = sts.map((s, k) => s.k === "banco" || s.k === "nula" ? 1 : s.k === "ok" ? 1 : s.c != null ? s.c : s.k === "vivo" ? null : r.patas[k].p40 ?? null);
  return sts.some(s => s.k === "vivo") && cs.every(c => c != null) ? FB.valorVivo(cs.map((c, k) => ({ s: r.patas[k].s, c, mid: (infoP(r.patas[k]) || {}).mid }))) : null }
function filaApuesta(r) {
  const ab = ABIERTO.has("r" + r.id), ed = ABIERTO.has("e" + r.id), res = r.estado !== "pendiente";
  const sts = r.patas.map(estPata), ok = sts.filter(s => s.k === "ok").length, vivo = sts.some(s => s.k === "vivo");
  const fuera = sts.filter(s => s.k === "banco" || s.k === "nula").length, vv = valorTk(r, sts), chance = vv ? vv.p : null; r._casa = vv ? vv.casa : null; r._min = vivo ? Math.max(0, ...r.patas.map(p => { const i = infoP(p), x = i && VIV[i.mid]; return x && x.est === "in" ? minutoDe(x) : 0 })) : null;
  const rep = {}; sts.forEach(s => { if (s.nota && !s.po && s.k === "pend") rep[s.nota] = (rep[s.nota] || 0) + 1 }); const comun = new Set(Object.keys(rep).filter(n => rep[n] > 1));
  const unM = r.patas.every(p => p.s === r.patas[0].s) ? r.patas[0].s : ""; // un solo mercado: se dice una vez al final
  const pts_ = r.patas.map((p, k) => p.s === "otro" ? `<span class="rs-${sts[k].k}">${esc(p.jug)}</span>` : `<span class="rs-${sts[k].k}">${sts[k].rep ? `<i class="ent-m">▲</i>` : ""}${esc((sts[k].rep || p.jug).split(" ").slice(-1)[0])} ${esc(selTxt(p).split(" ")[0])}${!unM && MERC_T[p.s] ? " " + MERC_T[p.s] : ""}</span>`).join(", ") + (unM && MERC_T[unM] ? ` <span class="bt-me">· ${MERC_T[unM]}</span>` : "");
  const partidos = [...new Set(r.patas.map(p => { const i = infoP(p); return i ? i.eq.map(eqCorto).join(" v ") : "" }))].filter(Boolean).join(", ");
  const luz = GANO[r.id] ? Date.now() - GANO[r.id] : 9e9;
  return `<li id="bt-${r.id}"${luz < 2400 ? ` style="--luz:-${luz}ms"` : ""} class="bt glass ${luz < 2400 ? "gano-luz " : ""}${r.estado} ${ab ? "abierta" : ""}${vivo ? " enjuego" : ""}${vivo && sts.some(s => s.k === "mal") ? " caida" : ""}"><button class="bt-h" data-act="tog" data-k="r${r.id}" aria-expanded="${ab}">
     <span class="bt-1">${casaTag(r.casa)}${r.bono ? '<span class="orig">bono</span>' : r.aseg ? '<span class="orig aseg">asegurada</span>' : num(r.devB) ? `<span class="orig aseg">+ ${plata(num(r.devB))} en bono</span>` : ""}<span class="bt-pa">${esc(partidos || r.tipo)}</span></span>${pillEst(r)}
     ${(n => n && r.estado === "pendiente" ? `<span class="bt-xi">⚠ ${n === 1 ? esc(r.patas[sts.findIndex(s => s.pre)].jug.split(" ").slice(-1)[0]) + " no es titular" : n + " no son titulares"} · esa${n > 1 ? "s patas se anulan" : " pata se anula"}</span>` : "")(sts.filter(s => s.pre).length)}
     <span class="bt-3"><b class="bt-m">${fmtC(r.cuota)}</b><span class="bt-pl">${r.stake ? plata(r.stake) : "sin monto"}${!res && r.stake && r.cuota ? (ce => ce.n ? ` · <s>${plata(paga(r, r.cuota))}</s> ${ce.c ? `paga ~<b>${plata(paga(r, ce.c))}</b>` : "paga menos"}` : ` paga <b>${plata(paga(r, r.cuota))}</b>`)(cuotaEf(r, sts)) : ""}${vivo ? ` · <b data-nk="s${r.id}">${ok}/${r.patas.length - fuera}</b> salieron${fuera ? ` · ${fuera} sin jugar` : ""}` : ""}${(x => x ? `<span class="bt-x">${x}</span>` : "")((!res && !vivo ? segTxt(r) : "") + (r.orig === "app" ? `<span class="orig" title="${esc(r.origT || "")}">de la app</span>` : r.orig === "mixto" ? `<span class="orig" title="${esc(r.origT || "")}">mitad app</span>` : ""))}</span></span>
     <span class="bt-2">${pts_}</span>${vivo || res || ok ? barraTicket(sts, chance, r.id) : ""}${(r.estado === "perdida" || (r.estado === "cashout" && r.sinCO)) ? faltoTxt(r, sts) : ""}</button>
   ${r.estado === "cashout" && (vivo || r.sinCO) ? tiraCO(r, chance, sts) : ""}
   ${ab ? `<div class="bt-d">${PV(4) ? `<div class="corte" aria-hidden="true"></div>` : ""}${[...comun].map(n => `<div class="bt-nota">${esc(n.charAt(0).toUpperCase() + n.slice(1))}</div>`).join("")}${patasDe(r, comun)}
     ${res ? `<div class="bt-f"><div><span>${esc(r.tipo)}${r.bono ? " con bono" : ""}</span><b>${r.stake ? plata(r.stake) : "—"}</b></div><div><span>${r.estado === "perdida" && r.aseg ? "Devolvieron" : res ? "Ganancias" : "Ganancias potenciales"}</span><b class="${r.estado === "ganada" || r.estado === "cashout" ? "pos" : ""}">${faltaCobro(r) ? "cargá lo que cobraste en Editar" : res ? plata(cobrado(r)) : r.stake && r.cuota ? (ce => ce.n && ce.c ? "~" + plata(paga(r, ce.c)) : ce.n ? "a recalcular" : plata(paga(r, r.cuota)))(cuotaEf(r, sts)) : "—"}</b></div></div>` : ""}
     ${(ce => ce.n && r.stake && (r.estado === "pendiente" || (r.estado === "ganada" && !num(r.cobro))) ? `<div class="sub bt-rec">⚠ ${ce.n} pata${ce.n > 1 ? "s anuladas" : " anulada"}: ${esc(r.casa || "la casa")} recalcula la cuota sin ${ce.n > 1 ? "ellas" : "ella"}${ce.todas ? (r.bono ? "" : " (si se anulan todas, te devuelven lo apostado)") : ce.c ? ` · estimo @${fmtC(ce.c)} con la cuota suelta de las que quedan` : " · no tengo la cuota suelta de las que quedan"}. Cuando cobres, poné el monto real en ✏️ Editar.</div>` : "")(cuotaEf(r, sts))}
     ${ed ? editar(r) : ""}${COB && COB.id === r.id && !res ? cobHtml(r) : ""}
     <div class="bt-acts">${!res ? `<button class="btn s" data-act="cobAbrir" data-r="${r.id}">${COB && COB.id === r.id ? "Cancelar" : "Cash out"}</button>` : `<button class="btn s" data-act="tog" data-k="e${r.id}">${ed ? "Listo" : "Editar"}</button>`}<button class="btn s mas-o" data-act="mnu" data-r="${r.id}" aria-expanded="${MNU === r.id}" aria-label="Más opciones">⋯</button></div>
     ${MNU === r.id ? `<div class="bt-mnu">${!res ? `<button class="btn s" data-act="tog" data-k="e${r.id}">${ed ? "Listo" : "✏️ Editar"}</button><button class="btn s" data-act="calcReg" data-r="${r.id}" data-m="${(r.patas.map(infoP).find(i => i && VIV[i.mid]) || {}).mid || ""}">🧮 Calcular cash out</button>${botB3(r, 1).replace('class="lnk"', 'class="btn s"') || ((r.casa || "bet365") === "bet365" ? `<button class="btn s" data-act="pegaB3" data-r="${r.id}">🔗 Pegar link</button>` : "")}` : ""}${(() => { const ms = [...new Set(r.patas.map(p => (infoP(p) || {}).mid).filter(Boolean).map(String))]; return ms.length ? `<button class="btn s" data-act="prevAbrir" data-mid="${esc(ms[0])}" data-mids="${esc(ms.join(","))}">🏟 Previa${ms.length > 1 ? ` (${ms.length})` : ""}</button>` : "" })()}<button class="btn s mant" data-r="${r.id}"><span>Borrar</span></button></div>` : ""}</div>` : ""}</li>`;
}
/* Calibración con todo, retroactiva: robot + tus tickets + ajenos. Qué tan cerca quedan las patas, cómo salen tus
   tickets contra lo que estimaba la app y qué te dejan los cash out. */
function calHtml() {
  const K = calK(), fs = Object.entries(K.f);
  const filas = Object.entries(K.det).filter(([, d]) => d.n).map(([k, d]) => `<tr><td>${esc(MERC[k] || k)}</td><td class="n">${d.robot.n ? `${pct(d.robot.h / d.robot.n)} <span class="sub">vs ${pct(d.robot.esp / d.robot.n)} · ${d.robot.n}</span>` : "–"}</td><td class="n">${d.tuyas.n ? `${pct(d.tuyas.h / d.tuyas.n)} <span class="sub">vs ${pct(d.tuyas.esp / d.tuyas.n)} · ${d.tuyas.n}</span>` : "–"}</td><td class="n"><b>${K.f[k] ? "×" + K.f[k].toFixed(2).replace(".", ",") : d.n < 60 ? `<span class="sub">${d.n}/60</span>` : "×1.00"}</b></td></tr>`).join("");
  // Qué tan cerca: patas cerradas con número final, por mercado (cuánto sobró o faltó respecto de la línea)
  const L = legsCal().filter(p => p.val != null && !p.nulo && p.L != null), g = {};
  L.forEach(p => (g[p.s] = g[p.s] || []).push(p));
  const cerca = Object.entries(g).filter(([, l]) => l.length >= 3).map(([k, l]) => { const mal = l.filter(p => p.res === 0), por1 = mal.filter(p => (p.s === "tarjetas" ? 1 : p.L + 0.5) - p.val === 1).length, conA = l.filter(p => p.avg != null);
    return `<tr><td>${esc(MERC[k] || k)}</td><td class="n">${l.filter(p => p.res === 1).length}/${l.length}</td><td class="n">${mal.length ? `${por1}/${mal.length}` : "–"}</td><td class="n">${conA.length >= 3 ? `${r1(conA.reduce((a, p) => a + p.avg, 0) / conA.length)} → ${r1(conA.reduce((a, p) => a + p.val, 0) / conA.length)}` : "–"}</td></tr>` }).join("");
  // Tus tickets: cuántos esperaba la app que salieran (producto de las probabilidades de cada pata) contra cuántos salieron
  const tk = REG.filter(r => ["ganada", "perdida"].includes(r.estado) || (r.estado === "cashout" && ["ganada", "perdida"].includes(r.sinCO))).filter(r => r.patas.every(p => p.p40 != null || p.nulo));
  const espT = tk.reduce((a, r) => a + r.patas.filter(p => !p.nulo).reduce((b, p) => b * (p.p40r != null ? p.p40r : p.p40), 1), 0), salT = tk.filter(r => r.estado === "ganada" || r.sinCO === "ganada").length;
  // Cash out: según cuánto del potencial cobraste, qué hubiera pasado sin cerrar
  const co = REG.filter(r => r.estado === "cashout" && r.sinCO && r.stake && r.cuota && num(r.cobro));
  const tramo = r => { const x = num(r.cobro) / (paga(r, r.cuota) || 1); return x < 0.2 ? "menos del 20%" : x < 0.4 ? "20–40%" : x < 0.6 ? "40–60%" : "más del 60%" };
  const T = {}; co.forEach(r => { const t = tramo(r), sin = r.sinCO === "ganada" ? sinCerrarPaga(r) : r.sinCO === "anulada" ? mio(r) : 0; (T[t] = T[t] || { n: 0, d: 0, g: 0 }); T[t].n++; T[t].d += num(r.cobro) - sin; if (r.sinCO === "ganada") T[t].g++ });
  const dTot = co.reduce((a, r) => a + num(r.cobro) - (r.sinCO === "ganada" ? sinCerrarPaga(r) : r.sinCO === "anulada" ? mio(r) : 0), 0);
  return `<div class="glass card" style="margin-top:10px"><div class="quien">Calibración con todo</div>
    <div class="sub" style="margin:4px 0 8px">Junta la auditoría del robot (30 días) con <b>todas</b> las patas cerradas de tus tickets y de los ajenos, desde el primero (${K.tuyas} patas tuyas con la probabilidad que les daba la app). Por mercado, con 60+ patas, la app ajusta su probabilidad a lo que sale de verdad: <b>${!K.activa ? `todavía no (faltan ${K.faltan} días de auditoría o 60 patas tuyas)` : fs.length ? "activa en " + fs.map(([k, f]) => `${MERC[k]} ×${f.toFixed(2).replace(".", ",")}`).join(" · ") : "activa, ningún mercado llegó a 60"}</b>.</div>
    ${filas ? `<div class="scroll"><table><thead><tr><th>Mercado</th><th class="n">Robot: salió vs esperaba</th><th class="n">Tus patas</th><th class="n">Ajuste</th></tr></thead><tbody>${filas}</tbody></table></div>` : ""}
    ${cerca ? `<div class="sub" style="margin:10px 0 4px"><b>Qué tan cerca quedan</b> (tus patas cerradas)</div><div class="scroll"><table><thead><tr><th>Mercado</th><th class="n">Salieron</th><th class="n">Perdidas por 1</th><th class="n">Esperado → real</th></tr></thead><tbody>${cerca}</tbody></table></div><div class="sub">"Perdidas por 1": de las que no salieron, cuántas quedaron a un solo evento. Muchas por 1 = el modelo está cerca y la línea es fina; pocas = la estimación está pasada.</div>` : ""}
    ${tk.length >= 3 ? `<div class="sub" style="margin-top:10px"><b>Tus tickets:</b> la app esperaba que salieran <b>${r1(espT)}</b> de ${tk.length}; salieron <b>${salT}</b>${salT > espT * 1.2 ? " — tus tickets rinden más de lo que estimo (las patas se mueven juntas)" : salT < espT * 0.8 ? " — salen menos de lo que estimo" : ""}.</div>` : ""}
    ${co.length ? `<div class="sub" style="margin:10px 0 4px"><b>Cash out</b> (${co.length}) contra no cerrar: <b class="${dTot >= 0 ? "pos" : "neg"}">${dTot >= 0 ? "+" : "−"}${plata(Math.abs(dTot))}</b></div><div class="scroll"><table><thead><tr><th>Cerraste cobrando</th><th class="n">Veces</th><th class="n">Hubieran salido</th><th class="n">Te dejó</th></tr></thead><tbody>${["menos del 20%", "20–40%", "40–60%", "más del 60%"].filter(t => T[t]).map(t => `<tr><td>${t} del potencial</td><td class="n">${T[t].n}</td><td class="n">${T[t].g}</td><td class="n"><b class="${T[t].d >= 0 ? "pos" : "neg"}">${T[t].d >= 0 ? "+" : "−"}${plata(Math.abs(T[t].d))}</b></td></tr>`).join("")}</tbody></table></div><div class="sub">Con más cash outs registrados, esta tabla dice desde qué porcentaje del potencial te conviene cerrar.</div>` : ""}
  </div>`;
}
// Seguimiento de cuota de los tickets cargados que no empezaron: el robot compara cada pata en bet365 con la primera vez que la vio (seg-cuotas.json, cifrado)
let SEGC = {};
async function cargarSegC() { try { const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/seg-cuotas.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return; let x = await r.json(); if (x.cif) { const k = await llaveReg(); if (!k) return; x = await FBR.abrir(k, x) } if (JSON.stringify(x.t) !== JSON.stringify(SEGC)) { SEGC = x.t || {}; if (vista === "registro") rerender() } } catch (e) { COMUN.anota("cargarSegC", e) } }
// Cada ticket vale solo si se midió con su propia casa (los de Betano, con cuotas de Betano)
const segX = r => { const x = SEGC[r.id]; return x && (x.q == null || Math.abs(x.q - r.cuota) < 0.01) && (r.casa === "Betano" ? x.f === "be" : r.casa === "bet365") ? x : null }; // x.q: si la rehiciste a otra cuota, la medición vieja ya no vale
const segC = r => { const x = segX(r); if (!x || x.sin || !x.r || !r.cuota || r.estado !== "pendiente" || !r.patas.every(p => p.hora && Date.parse(p.hora) > Date.now())) return null; const c = r.cuota * x.r; return { r: x.r, c: c > 20 ? Math.round(c) : r1(c) } };
const segTxt = r => { const x = segC(r); return !x || (x.r > 0.9 && x.r < 1.1) ? "" : `<span class="bt-ah ${x.r > 1 ? "pos" : "neg"}">${x.r > 1 ? "📈" : "📉"} ahora paga ${x.c > 20 ? x.c : fmtC(x.c)}</span>` };
// Los que ya te avisé quedan hasta que empiece el partido, aunque la cuota después baje o bet365 la saque
let SUBE_VER = new URLSearchParams(location.search).get("sube");
function verSube(id) { SUBE_VER = id; AB_IR = id; vista = "registro"; lsw("fb2_vista", vista); REG_TAB = "abiertas"; lsw("fb2_regtab", REG_TAB); render(); irSube(); cargarSegC().then(() => setTimeout(irSube, 60)) }
function irSube() { if (!SUBE_VER || vista !== "registro") return; const c = document.getElementById("sube-" + SUBE_VER); if (c) window.scrollTo({ top: Math.max(0, c.getBoundingClientRect().top + scrollY - 130) }) }
if (SUBE_VER) { AB_IR = SUBE_VER; vista = "registro"; REG_TAB = "abiertas"; history.replaceState(null, "", "./"); [1500, 4000].forEach(ms => setTimeout(irSube, ms)) }
/* ---------- Tocaste un aviso: la app abre lo que anuncia ----------
   El destino sale de la etiqueta del aviso: "sube-TICKET", "arq-exig-PARTIDO.ARQUERO,…", "xi-PARTIDO", "fin|TICKET", "falta1|TICKET", "banco|TICKET|jugador"… */
let IR_TOCO = 0;
let AVISO_ULT = ls("fb_avisoUlt", 0), AVISO_HOY = 0; // el último aviso atendido (guardado) y el de esta apertura
function irAviso(tag, vez = 0) {
  let m; tag = String(tag || ""); const pone = (v, tab) => { vista = v; lsw("fb2_vista", v); if (tab) { REG_TAB = tab; lsw("fb2_regtab", tab) } }, arriba = () => { render(); window.scrollTo({ top: 0 }) };
  if ((m = /^sube-(.+)$/.exec(tag))) { const id = m[1]; let toco = 0; addEventListener("pointerdown", () => { toco = 1 }, { once: true, capture: true }); verSube(id);
    [900, 1800, 3000, 5000].forEach((ms, i) => setTimeout(() => { if (toco || vista !== "registro") return; const c = document.getElementById("sube-" + id); if (c) { const q = c.getBoundingClientRect(); if (q.top < 60 || q.bottom > innerHeight - 90) irSube() } else if (i === 2 && REG.some(x => x.id === id)) irAviso("ticket|" + id) }, ms)); return } // si la cuota ya bajó y no está en "Subieron", va al ticket
  if ((m = /^arq-exig(?:-(.+))?$/.exec(tag))) { ARQ_IR = m[1] ? m[1].split(",").map(k => k.replace(".", "|")) : null; liga = ""; pone("arqueros"); arriba(); let toco = 0; addEventListener("pointerdown", () => { toco = 1 }, { once: true, capture: true });
    const lleva = () => { const e = !toco && ARQ_IR && vista === "arqueros" && document.querySelector(".exq.del-aviso"); if (!e) return; const q = e.getBoundingClientRect(); if (q.top < 60 || q.bottom > innerHeight - 90) e.scrollIntoView({ block: "center" }) }; [0, 700, 1600, 3000, 5000].forEach(ms => setTimeout(lleva, ms)); return }
  if ((m = /^xi-(.+)$/.exec(tag))) { PREV.mid = m[1]; PREV.grupo = null; lsw("fb2_prev", PREV.mid); lsw("fb2_prevG", null); pone("previa"); return arriba() }
  if (/^lec-/.test(tag)) { pone("registro"); return arriba() }
  const r = tag.includes("|") && REG.find(x => x.id === tag.split("|")[1]);
  if (!r) { if (!tag.includes("|") || vez > 30) return; if (!vez) { pone("registro"); arriba(); IR_TOCO = 0; addEventListener("pointerdown", () => { IR_TOCO = 1 }, { once: true, capture: true }) } setTimeout(() => { if (!IR_TOCO) irAviso(tag, vez + 1) }, 500); return } // el ticket todavía no bajó a este celular: lo espero hasta 15 segundos
  if (r.estado !== "pendiente") DIAS_AB.add(CAJA.deFut(r, cobrado).f); pone("registro", r.estado === "pendiente" ? "abiertas" : "resueltas"); REG_CASA = "todas"; REG_FIL = "todas"; ABIERTO.add("r" + r.id); AB_IR = r.id; SEC_CERR = { perdido: 0 }; render();
  let suelta = 0; const lleva = () => { const e = !suelta && vista === "registro" && $("bt-" + r.id); if (!e) return; const q = e.getBoundingClientRect(); if (q.top < 60 || q.bottom > innerHeight - 90) e.scrollIntoView({ block: "center" }); e.classList.add("mira") };
  addEventListener("pointerdown", () => { suelta = 1 }, { once: true, capture: true }); [0, 700, 1600, 3000, 5000].forEach(ms => setTimeout(lleva, ms)); // los datos pueden llegar tarde y correr la página: lo sigo hasta que toques
}
// Lo que dejó anotado el service worker (sirve por 2 minutos y una sola vez)
async function leerAviso() { if (!("caches" in window)) return; try { const x = await (await caches.open("fb-aviso")).match("ir"); if (!x) return; const a = await x.json(); if (RECARGA || a.ts <= AVISO_ULT) return; AVISO_ULT = AVISO_HOY = a.ts; lsw("fb_avisoUlt", a.ts); if (Date.now() - a.ts < 12e4) irAviso(a.tag) } catch (e) { COMUN.anota("leerAviso", e) } }
const Q_IR = new URLSearchParams(location.search).get("ir"); // llegó en la dirección: se atiende en el primer dibujo (abajo de todo), sin mostrar antes otra pantalla
if (Q_IR) { history.replaceState(null, "", "./"); AVISO_ULT = AVISO_HOY = Date.now(); lsw("fb_avisoUlt", AVISO_ULT); // y queda anotado igual que lo haría el service worker: si justo hay versión nueva y se recarga, lo atiende la nueva
  if ("caches" in window) caches.open("fb-aviso").then(c => c.put("ir", new Response(JSON.stringify({ tag: Q_IR, ts: AVISO_HOY })))).catch(() => { }) }
else leerAviso();
if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { }); // que el celular no se quede con un service worker viejo
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") [0, 500, 1500].forEach(ms => setTimeout(leerAviso, ms)) });
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.ir) leerAviso(); if (e.data && e.data.sube) verSube(String(e.data.sube)) });
const segAv = r => { const x = segX(r); return x && x.av && r.cuota && r.estado === "pendiente" && r.patas.every(p => p.hora && Date.parse(p.hora) > Date.now()) ? x : null };
const segPart = r => { const M = [...new Map(r.patas.map(p => [(p.eqn || []).join("|"), p])).values()].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora)); return M.map(p => `${esc((p.eqn || []).join(" vs "))} · <b>${new Date(p.hora).toLocaleString("es-AR", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })}</b>`).join("<br>") };
let REHACE = null; // { id, v }: ticket que estás confirmando como rehecho y la cuota que escribiste
document.addEventListener("input", e => { if (REHACE && e.target.dataset && e.target.dataset.ofe === "rehace") REHACE.v = e.target.value; if (REHACE && e.target.dataset && e.target.dataset.ofe === "rehaceM") REHACE.m = e.target.value });
function subieronHtml() {
  const l = REG.filter(r => !r.vuelve).map(r => ({ r, x: segC(r), a: segAv(r) })).filter(o => (o.a && o.r.id === SUBE_VER) || (o.x ? o.x.r >= (o.a ? 1.2 : 1.3) : o.a)).sort((p, q) => (q.r.id === SUBE_VER) - (p.r.id === SUBE_VER) || ((q.a && q.a.avTs) || 0) - ((p.a && p.a.avTs) || 0) || (q.x ? q.x.r : 0) - (p.x ? p.x.r : 0)).slice(0, 6), esp = esperaHtml(); if (!l.length) return esp;
  const ah = ({ r, x, a }) => { const M = a && r.cuota * a.av, max = a && (!x || x.r < a.av * 0.97) ? `llegó a <b>~@${fmtC(M > 20 ? Math.round(M) : r1(M))}</b> · ` : ""; return max + (x ? `ahora <b class="${x.r >= 1.1 ? "pos" : x.r < 0.9 ? "neg" : ""}">~@${fmtC(x.c)}</b> (${x.r >= 1 ? "+" : "−"}${Math.abs(Math.round((x.r - 1) * 100))}%)` : `ahora no veo todas las cuotas en ${esc(r.casa)}`) };
  return `<article class="glass card"><div class="quien">📈 Subieron: para volver a armar</div>${l.map(o => { const r = o.r; return `<div class="exq ${r.id === SUBE_VER ? "sube-v" : ""}" id="sube-${esc(r.id)}"><div><b>${r.patas.map(p => esc(p.jug.split(" ").slice(-1)[0]) + " " + (p.L + 0.5) + "+").join(", ")}</b></div>
    <div class="sub sube-p">${casaTag(r.casa)}<span>${segPart(r)}</span></div>
    <div class="sub">La armaste a <b>@${fmtC(r.cuota)}</b> · ${ah(o)}</div>
    ${REHACE && REHACE.id === r.id ? `<div class="reg-ed"><div><label for="rh-c">Cuota nueva</label><input id="rh-c" data-ofe="rehace" inputmode="decimal" placeholder="ej. ${o.x ? fmtC(o.x.c) : "126"}" value="${esc(REHACE.v)}"></div><div><label for="rh-m">Monto nuevo $</label><input id="rh-m" data-ofe="rehaceM" inputmode="decimal" placeholder="ej. 10.000" value="${esc(REHACE.m)}"></div></div><div class="sub" style="margin-top:10px">¿Qué pasó con la vieja de ${plata(r.stake)} a @${fmtC(r.cuota)}?</div><div class="acc"><button class="btn" data-act="rehaceDos" data-r="${r.id}">Sigue abierta</button><button class="btn s" data-act="rehaceOk" data-r="${r.id}">Ya la cerré</button><button class="lnk" data-act="rehaceNo">Cancelar</button></div><div class="sub">Si sigue abierta quedan las dos cargadas, y te aviso al celular cuando la cuota vuelva a la que tenías, para cerrarla sin perder.</div>` : `<div class="acc"><button class="lnk" data-act="rehace" data-r="${r.id}">✅ Ya la rehice</button><button class="lnk" data-act="segCopiar" data-r="${r.id}">📋 Copiar patas</button>${botB3(r)}</div>`}</div>` }).join("")}<div class="sub" style="margin-top:6px">Cuota estimada con las sueltas de la casa donde lo armaste: mirá la real antes de jugar. Una suba grande a veces es porque el jugador puede no ser titular.</div></article>${esp}` }
// Los que rehiciste dejando el viejo abierto: esperan que la cuota vuelva para cerrarlos por lo que pusiste (el robot avisa)
function esperaHtml() {
  const l = REG.filter(r => r.vuelve && r.estado === "pendiente" && r.patas.every(p => p.hora && Date.parse(p.hora) > Date.now())); if (!l.length) return "";
  // Contraída es una sola línea; cuando la cuota vuelve se prende (sin abrirse sola). Al empezar el partido se va (ya no se puede esperar)
  const ya = l.filter(r => { const x = segC(r); return x && x.r <= 1.03 }), ab = SEC_CERR.espera === false;
  return `<section class="glass anexo espera${ab ? " ab" : ""}${ya.length ? " lista" : ""}"><button class="anx-h" data-act="secTog" data-v="espera" aria-expanded="${ab}"><span>${ya.length ? "✅ Ya volvió la cuota" : "⏳ Esperando que baje"} <span class="cnt">${ya.length || l.length}</span></span><span class="sec-fl" aria-hidden="true"></span></button>${ab ? `<div class="esp-l">${l.sort((a, b) => ya.includes(b) - ya.includes(a)).map(r => { const x = segC(r), v = ya.includes(r); return `<div class="exq"><div><b>${r.patas.map(p => esc(p.jug.split(" ").slice(-1)[0]) + " " + (p.L + 0.5) + "+").join(", ")}</b></div><div class="sub">${casaTag(r.casa)} La vieja, a <b>@${fmtC(r.cuota)}</b>${x ? ` · ahora ~@${fmtC(x.c)}` : ""}</div><div class="sub">${v ? `<b class="pos">Ya volvió: cerrala si te dan ${plata(r.stake)}</b>` : `Te aviso cuando vuelva a @${fmtC(r.cuota)}`}</div></div>` }).join("")}</div>` : ""}</section>` }
// Resueltas por día, con lo que ganaste o perdiste cada uno. Arrancan cerrados (igual que en NBA) y solo se dibujan los tickets del día que abrís
const DIAS_AB = new Set();
function porDia(L) {
  const G = new Map(); for (const r of L) { const m = CAJA.deFut(r, cobrado), g = G.get(m.f) || G.set(m.f, { l: [], u: 0 }).get(m.f); g.l.push(r); g.u += m.co - m.ap }
  return [...G].sort((a, b) => a[0] < b[0] ? 1 : -1).map(([f, g]) => { const ab = DIAS_AB.has(f), u = Math.round(g.u), t = new Date(f + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "");
    return `<button class="glass dia-r" data-act="diaReg" data-v="${f}" aria-expanded="${ab}"><span><b>${t.charAt(0).toUpperCase() + t.slice(1)} ${f.slice(8)}/${f.slice(5, 7)}</b> <span class="sub">· ${g.l.length} ticket${g.l.length > 1 ? "s" : ""}</span></span><b class="${u > 0 ? "pos" : u < 0 ? "neg" : ""}">${u > 0 ? "+" : u < 0 ? "−" : ""}${plata(Math.abs(u))}</b></button>${ab ? `<ul class="bts">${g.l.map(filaApuesta).join("")}</ul>` : ""}` }).join("");
}
// Portada en vivo: el ticket que está más cerca de salir (con una pata adentro y ninguna caída). Tocándola se abre
let PORT_N = "", PORT_L = [0, 0, 0, 0], PORT_OK = { id: "", t: 0 }; let PORT_SEL = { id: "", k: null, ant: null, t: 0, al: 0 }, PORT_V = {}, PORT_FI = 1; const PORT_T = {};
// Tocás un jugador: queda en grande. Otro: la burbuja va hasta ese. El mismo: vuelven todos
function tocaPortada(k) { const de = PORT_SEL.k, al = PORTADA.altoDe(PORT_FI, de), f = document.querySelector(".po-f"), x = f ? f.scrollLeft : 0; PORT_SEL = { ...PORT_SEL, k: de === k ? null : k, ant: de, t: Date.now(), al: de != null && de !== k ? 0 : al }; rerender(); const g = document.querySelector(".po-f"); if (g) { g.scrollLeft = x; const b = g.querySelector('[aria-pressed="true"]'); if (b && (b.offsetLeft < g.scrollLeft || b.offsetLeft + b.offsetWidth > g.scrollLeft + g.clientWidth)) g.scrollLeft = b.offsetLeft - g.clientWidth / 2 + b.offsetWidth / 2; } }
function portada(l) {
  if (FALLO || navigator.onLine === false || IMP || CIERRE) return ""; // sin señal no muestro un vivo que puede estar viejo
  const antes = PORT_N.split("|")[0], T = l.map(r => { const sts = r.patas.map(estPata), v = sts.filter(s => s.k !== "banco" && s.k !== "nula"), g = v.filter(s => s.k === "ok").length;
    const cs = v.map(s => s.k === "ok" ? 1 : s.c != null ? s.c : s.k === "vivo" ? null : r.patas[sts.indexOf(s)].p40 ?? null), vv = cs.every(c => c != null) ? FB.valorVivo(v.map((s, k) => { const p = r.patas[sts.indexOf(s)]; return { s: p.s, c: cs[k], mid: (infoP(p) || {}).mid } })) : null;
    return { r, sts, v, g, f: v.length - g, ch: vv ? vv.p : null } });
  // El que estaba en la portada y se completó queda medio minuto, con todo encendido
  const ok = T.find(x => x.r.id === antes && x.f === 0 && x.g > 0 && x.r.cuota && !x.sts.some(s => s.k === "mal")); if (ok && PORT_OK.id !== antes) PORT_OK = { id: antes, t: Date.now() + 30000 }; const lleno = ok && Date.now() < PORT_OK.t;
  const X = lleno ? [ok] : T.filter(x => x.r.estado === "pendiente" && x.r.cuota && x.g > 0 && x.f > 0 && !x.sts.some(s => s.k === "mal") && !x.r.patas.some(p => (VIV[(infoP(p) || {}).mid] || {}).error) && x.ch != null && x.ch >= 0.02).sort((a, b) => b.ch - a.ch);
  const x = X[0]; if (!x) return "";
  const { r, sts, g, f, v, ch } = x, faltan = r.patas.map((p, k) => [p, sts[k]]).filter(([, s]) => lleno ? s.k === "ok" : s.k === "vivo" || s.k === "pend"), prop = s => s.val != null && s.nec ? s.val / Math.ceil(s.nec) : -1;
  faltan.sort((a, b) => (b[1].k === "vivo") - (a[1].k === "vivo") || prop(b[1]) - prop(a[1])); if (!faltan.length) return "";
  const ce = cuotaEf(r, sts), potN = r.stake ? ce.n ? ce.c ? paga(r, ce.c) : 0 : paga(r, r.cuota) : 0, pg = potN ? (ce.n ? "~" : "") + plata(potN) : "", n = `${r.id}|${f}`, nv = n !== PORT_N; PORT_N = n;
  const mids = new Set(r.patas.filter((_, k) => sts[k].k !== "banco" && sts[k].k !== "nula").map(p => { const q = infoP(p) || {}; return q.mid || (q.eq || []).join("|") || q.hora || p.eq })), i = infoP(faltan[0][0]), z = i && VIV[i.mid], juega = z && z.est === "in", uno = mids.size === 1 && i && i.eq.length === 2, reloj = z => /HT|descanso|half|entretiempo/i.test(z.reloj + (z.det || "")) ? "Entretiempo" : `${minutoDe(z)}'`;
  if (PORT_SEL.id !== r.id) PORT_SEL = { id: r.id, k: null, ant: null, t: 0, al: 0 }; if (antes !== r.id) PORT_V = {};
  const orden = new Map(faltan.map(([p], k) => [p, k])), J = r.patas.map((p, k) => ({ p, k, s: sts[k] })).filter(x => x.s.k !== "banco" && x.s.k !== "nula").map(({ p, k, s }) => { const ip = infoP(p), zp = ip && VIV[ip.mid], ok = s.k === "ok", nec = Math.max(1, Math.ceil(s.nec || 1)), val = ok ? Math.max(nec, s.val || 0) : Math.min(nec, s.val || 0), va = PORT_V[k]; if (va != null && val > va) PORT_T[r.id + "|" + k] = Date.now(); PORT_V[k] = val;
    const nom = s.rep || p.jug, corto = p.s === "otro" ? nom : String(nom).replace(/^\S+ (?=\S)/, ""), pal = p.s === "tarjetas" ? "amarilla" : p.s === "otro" ? "" : p.s === "remates" && nec - val === 1 ? "remate" : MERC_T[p.s] || "";
    return { k, n: esc(corto), eq: p.eq ? esc(eqCorto(p.eq)) : "", de: uno || !p.eq ? "" : esc(eqCorto(p.eq)), val, nec, ok, pal, nota: ok || (s.k === "vivo" && s.val != null) ? "" : p.s === "otro" ? "pendiente" : `${nec}+ ${MERC_T[p.s] || pal}${ip && !zp && ip.hora ? " · " + hora(ip.hora) : ""}`, nuevo: Date.now() - (PORT_T[r.id + "|" + k] || 0) < 1500, o: orden.has(p) ? orden.get(p) : ok && !lleno ? 99 + k : 50 + k } }).sort((a, b) => a.o - b.o);
  for (const j of J) if (j.pal === "remate") j.palF = j.nec === 1 ? "remate" : "remates"; if (PORT_SEL.k != null && !J.some(j => j.k === PORT_SEL.k)) PORT_SEL.k = null;
  const sel = PORT_SEL.k, rec = Date.now() - PORT_SEL.t < 450, mismas = r.id === antes ? PORT_L : [0, 0, 0, 0]; PORT_L = PORTADA.niveles(g, v.length); PORT_FI = lleno ? J.length : J.filter(j => !j.ok || j.nuevo).length;
  const gol = z && z.gl != null && z.gv != null && juega ? ` ${z.gl} - ${z.gv} ` : " - ";
  return PORTADA.dos({ r: r.id, nueva: nv, g, tot: v.length, antes: mismas, lleno, pie: pg ? (lleno ? "cobrás " : "para cobrar ") + `<b>${pg}</b>` : "para completarlo", titulo: uno ? esc(eqCorto(i.eq[0])) + esc(gol) + esc(eqCorto(i.eq[1])) : mids.size > 1 ? mids.size + " partidos" : v.length + " patas",
    cuando: esc(juega ? (mids.size === 1 ? reloj(z) : "En vivo") : mids.size === 1 && i && i.hora ? hora(i.hora) : ""), vivo: juega, plata: pg, vale: potN && !lleno && ch ? plata(ch * potN) : "", J: J.map(j => sel === j.k ? j : { ...j, pal: j.palF || j.pal }), sel, ant: rec ? PORT_SEL.ant : null, anim: rec ? PORT_SEL.al : 0 });
}
// La escena sube hasta el borde de la pantalla, por detrás del encabezado: mido cuánto hay arriba
function ubicaPortada() { const h = document.querySelector("#main .port"); if (!h) return; const m = $("main"), y = Math.round(m.getBoundingClientRect().top + scrollY); if (y > 0 && y < 260) m.style.setProperty("--hyp", y + "px") }
// Si el encabezado cambia de alto después de dibujar (avisos del sistema, letra que termina de cargar), la escena se acomoda en el mismo cuadro y no pega un saltito a los 5 segundos
if (window.ResizeObserver) { const ro = new ResizeObserver(() => ubicaPortada()); for (let e = $("main") && $("main").previousElementSibling; e; e = e.previousElementSibling) ro.observe(e, { box: "border-box" }); } addEventListener("resize", () => ubicaPortada());
function vRegistro() {
  const sigue = r => r.estado === "cashout" && !r.sinCO && r.patas.some(p => p.res == null && !p.nulo);
  const enTab = r => REG_TAB === "resueltas" ? r.estado !== "pendiente" : (r.estado === "pendiente" || sigue(r));
  const cntCasa = c => REG.filter(r => (r.casa || "Otra") === c && enTab(r)).length;
  const casas = [...new Set(REG.map(r => r.casa || "Otra"))].filter(c => cntCasa(c) || REG_CASA === c).sort((a, b) => (a === "Otra") - (b === "Otra") || cntCasa(b) - cntCasa(a)), RG = REG_CASA === "todas" || !casas.includes(REG_CASA) ? REG : REG.filter(r => (r.casa || "Otra") === REG_CASA);
  const abiertas = RG.filter(r => r.estado === "pendiente" || sigue(r)), resueltas = RG.filter(r => r.estado !== "pendiente");
  const filCasa = casas.length > 1 ? `<div class="fil fil-casa">${["todas", ...casas].map(c => `<button class="${(REG_CASA === c || (c === "todas" && !casas.includes(REG_CASA))) ? "on" : ""}" data-act="regCasa" data-v="${esc(c)}">${c === "todas" ? "Todas las casas" : casaTag(c) + ` <span class="cnt">${REG.filter(r => (r.casa || "Otra") === c && (REG_TAB === "resueltas" ? r.estado !== "pendiente" : r.estado === "pendiente" || sigue(r))).length}</span>`}</button>`).join("")}</div>` : "";
  const inv = resueltas.reduce((a, r) => a + mio(r), 0), cob = resueltas.reduce((a, r) => a + cobrado(r), 0);
  const enJ = abiertas.filter(r => r.estado === "pendiente").reduce((a, r) => a + mio(r), 0), pot = abiertas.filter(r => r.estado === "pendiente").reduce((a, r) => a + paga(r, r.cuota), 0);
  const caja = window.CAJA ? CAJA.propia("fut", REG.map(r => CAJA.deFut(r, cobrado))) : "";
  const arriba0 = caja + `<div class="subir-f"><button class="btn" data-act="impNuevo">📷 Subir ticket</button><button class="btn s" data-act="irCalc" aria-label="Calculadora de cash out">🧮 Cash out</button></div>${enJ || pot ? `<div class="en-j">En juego <b data-nk="enj">${plata(enJ)}</b>${pot ? ` · si salen todos cobrás <b data-nk="pot">${plata(pot)}</b>` : ""}</div>` : ""}`;
  const seg0 = (v, p) => `<div class="seg-fila"><div class="seg glass" role="tablist">${[["vivo", "En vivo", v], ["prox", "Próximos", p], ["resueltas", "Terminados", resueltas.length]].map(([k, n, c]) => `<button class="${(REG_TAB === "resueltas" ? "resueltas" : AB_SUB) === k ? "on" : ""}" data-act="regTab" data-v="${k}">${n} <span class="cnt">${c}</span></button>`).join("")}</div></div>`;
  const imp = (/^ghp_/.test(ls("ghTok", "")) ? `<div class="glass nota-l salud"><span>⚠️ <b>Cambiá el token de GitHub</b><br><span class="sub">El que está guardado abre todos tus repos. Hacé uno acotado (github_pat_, solo ludoprops-robot, solo Actions) y borrá el viejo en GitHub.</span></span></div>` : "") + (SALUD.length ? `<div class="glass nota-l salud"><span>⚠️ <b>Hay un robot con problemas</b><br><span class="sub">${SALUD.map(x => esc(x.msg)).join("<br>")}</span></span></div>` : "") + (SYNC_EST === "habilitando" ? `<div class="glass nota-l"><span class="sub">🔒 Habilitando este dispositivo para ver tus apuestas cifradas… (≈ 1 minuto)</span></div>` : "") + (NOTA_IMP ? `<div class="glass nota-l"><span>${NOTA_IMP.startsWith("⚠") ? "" : "✅ "}${esc(NOTA_IMP)}</span></div>` : "") + avisosCard() + (CIERRE ? vCierre() : "") + (IMP ? vImport() : "") + (!ls("ghTok", "") && (REG.length || SYNC_EST === "sin token") && !ls("fb_tokNo2", 0) ? `<div class="glass nota-l"><span class="sub">🔒 Tus apuestas ahora se guardan cifradas. Para verlas también acá, cargá el token con 🤖 (en Simples).</span><button class="lnk" data-act="tokNo" aria-label="No mostrar más">✕</button></div>` : "");
  const vivo = r => r.patas.some(pt => enJuego(infoP(pt)) && new Date((infoP(pt) || {}).hora) <= Date.now());
  const prox = r => Math.min(...r.patas.map(pt => new Date((infoP(pt) || {}).hora || 0).getTime()));
  // Secciones: en vivo, terminados esperando liquidar, hoy por empezar, y los próximos días
  const hoyF = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), fdia = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
  const termino = r => !vivo(r) && r.patas.every(pt => { const i = infoP(pt); return pt.res != null || pt.nulo || (i && i.hora && Date.parse(i.hora) < Date.now() - 2 * 3600e3) });
  const perdido = r => r.estado === "pendiente" && r.patas.some(pt => estPata(pt).k === "mal");
  const sec = r => r.estado === "cashout" ? "cobrado" : perdido(r) ? "perdido" : vivo(r) ? "vivo" : termino(r) ? "fin" : !isFinite(prox(r)) || !prox(r) ? (f => f ? (f === hoyF ? "hoy" : f > hoyF ? "dia:" + f : "sin") : "sin")(r.patas.map(p => p.fj).filter(Boolean).sort()[0]) : fdia(prox(r)) === hoyF ? "hoy" : "dia:" + fdia(prox(r));
  const nomDia = d => { const t = new Date(d + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "short" }); return t.charAt(0).toUpperCase() + t.slice(1) };
  const TIT = { perdido: "❌ Ya perdidos", vivo: "🔴 En vivo", fin: "⏳ Terminados, esperando el resultado", hoy: "🕒 Hoy, por empezar", sin: "❔ Sin datos en vivo" };
  // Los que cerraste con cash out siguen el partido, pero aparte y en una línea: no cuentan como abiertos
  const enVivo = r => r.estado === "cashout" ? vivo(r) || termino(r) : ["vivo", "fin", "perdido"].includes(sec(r)), abre = abiertas.filter(r => r.estado === "pendiente"), cuentaAb = () => { const v = abre.filter(enVivo).length; return [v, abre.length - v] };
  if (REG_TAB === "resueltas") {
    const patas = RG.flatMap(r => r.patas.filter(p => p.res === 1 || p.res === 0)), conE = patas.filter(p => p.edge != null && p.edge > 0.03);
    const hE = conE.filter(p => p.res === 1).length, beE = conE.length ? conE.reduce((a, p) => a + (p.cuota ? 1 / p.cuota : 0), 0) / conE.length : null;
    const lista = resueltas.slice().sort((a, b) => b.ts - a.ts).filter(r => REG_FIL === "todas" || r.estado === REG_FIL);
    const fil = `<div class="fil">${[["todas", "Todas"], ["ganada", "Ganadas"], ["perdida", "Perdidas"], ["cashout", "Cash out"], ["anulada", "Anuladas"]].map(([k, n]) => `<button class="${REG_FIL === k ? "on" : ""}" data-act="regFil" data-v="${k}">${n}</button>`).join("")}</div>`;
    const [cv, cp] = cuentaAb(); return arriba0 + seg0(cv, cp) + imp + filCasa + fil + (lista.length ? porDia(lista) : `<div class="glass vacio">Nada para mostrar acá.</div>`) +
      `<div class="glass card pie-reg"><div class="sub">Apostado <b>${plata(inv)}</b> · cobrado <b>${plata(cob)}</b>${inv ? ` · ROI <b class="${cob - inv >= 0 ? "pos" : "neg"}">${pct((cob - inv) / inv)}</b>` : ""}</div>${(n => n ? `<div class="sub" style="margin-top:4px">⚠️ ${n} ganad${n > 1 ? "os" : "o"} con una pata anulada y sin el monto cobrado: cuenta${n > 1 ? "n" : ""} como devuelto hasta que lo cargues en Editar.</div>` : "")(resueltas.filter(faltaCobro).length)}
       ${(() => { const cs = resueltas.filter(r => r.estado === "cashout" && r.sinCO); if (!cs.length) return ""; const d = cs.reduce((a, r) => a + cobrado(r) - (r.sinCO === "ganada" ? sinCerrarPaga(r) : r.sinCO === "anulada" ? mio(r) : 0), 0);
         return `<div class="sub" style="margin-top:4px">Cash outs: ${cs.length} · contra no cerrar <b class="${d >= 0 ? "pos" : "neg"}">${d >= 0 ? "+" : "−"}${plata(Math.abs(d))}</b> (${cs.filter(r => r.sinCO === "perdida").length} te salvaron, ${cs.filter(r => r.sinCO === "ganada").length} te costaron)</div>` })()}
       ${(() => { const pe = resueltas.filter(r => r.estado === "perdida" || (r.estado === "cashout" && r.sinCO === "perdida")); if (!pe.length) return "";
         const una = pe.filter(r => r.patas.filter(p => p.res === 0 && !p.nulo).length === 1), pelo = una.filter(r => { const p = r.patas.find(p => p.res === 0 && !p.nulo); return p.val != null && (p.s === "tarjetas" ? 1 : p.L + 0.5) - p.val === 1 });
         return `<div class="sub" style="margin-top:4px">Perdidas: ${pe.length} · <b>${una.length}</b> se cayeron por una sola pata${pelo.length ? ` (<b>${pelo.length}</b> por un solo evento)` : ""}</div>` })()}
       ${(() => { const g = {}; RG.forEach(r => r.patas.forEach(p => { if (p.avg == null || p.val == null || p.nulo) return; (g[p.s] = g[p.s] || []).push(p) }));
         const f = Object.entries(g).filter(([, l]) => l.length >= 5); if (!f.length) return "";
         return `<div class="sub" style="margin-top:4px">Esperado vs real (promedio por pata): ${f.map(([k, l]) => { const e = l.reduce((a, p) => a + p.avg, 0) / l.length, v = l.reduce((a, p) => a + p.val, 0) / l.length; return `${esc(FB.CORTO[k] || k)} <b>${r1(e)}</b> → <b class="${v >= e ? "pos" : "neg"}">${r1(v)}</b> (${l.length})` }).join(" · ")}</div>` })()}
       <div class="sub" style="margin-top:4px">Patas con edge: ${conE.length ? `salieron <b>${pct(hE / conE.length)}</b> de ${conE.length} (break-even ${pct(beE)})` : "todavía ninguna cerrada"}</div>
       <div class="acc"><button class="btn s" data-act="csv">📋 Copiar CSV</button></div></div>`;
  }
  // En vivo: arriba las que más chance tienen; las que ya se cayeron, al fondo. Después las que no empezaron, por horario.
  const chanceT = r => { const sts = r.patas.map(estPata); if (sts.some(s => s.k === "mal")) return -1;
    let c = 1; r.patas.forEach((pt, k) => { const s = sts[k]; c *= s.k === "ok" || s.k === "banco" || s.k === "nula" ? 1 : s.c != null ? s.c : pt.p40 != null ? pt.p40 : 0.5 }); return c };
  // Orden en vivo: cuánto del ticket ya se cumplió (8 de 13 va arriba de 0 de 8); a igual avance, más chance primero
  const avance = r => { const sts = r.patas.map(estPata); if (sts.some(s => s.k === "mal")) return -1;
    const v = sts.filter(s => s.k !== "banco" && s.k !== "nula" && s.nec); if (!v.length) return 0;
    const tot = v.reduce((a, s) => a + Math.ceil(s.nec), 0), van = v.reduce((a, s) => a + (s.k === "ok" ? Math.ceil(s.nec) : Math.min(s.val || 0, Math.ceil(s.nec))), 0);
    return van / tot };
  const ord = new Map(abiertas.map(r => [r.id, vivo(r) ? avance(r) * 10 + Math.max(0, chanceT(r)) : null]));
  const lista = abiertas.slice().sort((a, b) => (+vivo(b)) - (+vivo(a)) || (vivo(a) ? ord.get(b.id) - ord.get(a.id) : 0) || prox(a) - prox(b));
  const [nV, nP] = cuentaAb(), va = AB_IR && abiertas.find(r => r.id === AB_IR); if (va) AB_SUB = enVivo(va) ? "vivo" : "prox"; AB_IR = "";
  const tV = nV || abiertas.some(enVivo), tP = nP || abiertas.some(r => !enVivo(r)); if (!AB_SUB || (AB_SUB === "vivo" ? !tV && tP : !tP && tV)) AB_SUB = tV && (nV || !nP) ? "vivo" : "prox";
  if (!lista.length) return arriba0 + seg0(0, 0) + imp + filCasa + `<div class="glass vacio">No tenés tickets en juego. Subí la captura del que hiciste o guardalo desde Armados.</div>`;
  const orden = AB_SUB === "vivo" ? ["vivo", "cobrado", "fin", "hoy"] : ["vivo", "fin", "hoy"], grupos = new Map();
  for (const r of lista) { if (enVivo(r) !== (AB_SUB === "vivo")) continue; const k = sec(r); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r); }
  const claves = [...grupos.keys()].sort((a, b) => (orden.includes(a) ? orden.indexOf(a) : a === "cobrado" ? 101 : a === "perdido" ? 100 : a === "sin" ? 99 : 10) - (orden.includes(b) ? orden.indexOf(b) : b === "cobrado" ? 101 : b === "perdido" ? 100 : b === "sin" ? 99 : 10) || a.localeCompare(b));
  // "Ya cobrados" es un anexo de los que siguen en juego: una sola tarjeta pegada debajo, cerrada; muestra cuántos y cuánto ganaste
  const anexo = l => { const ab = SEC_CERR.cobrado === false || l.some(r => ABIERTO.has("r" + r.id)), g = l.reduce((a, r) => a + cobrado(r) - mio(r), 0); return `<section class="glass anexo${ab ? " ab" : ""}"><button class="anx-h" data-act="secTog" data-v="cobrado" aria-expanded="${ab}"><span>💵 Ya cobrados <span class="cnt">${l.length}</span></span><b class="${g > 0 ? "pos" : g < 0 ? "neg" : ""}">${signo(g)}</b><span class="sec-fl" aria-hidden="true"></span></button>${ab ? `<ul class="bts">${l.slice().sort((a, b) => cobrado(b) - mio(b) - cobrado(a) + mio(a)).map(filaCobrada).join("")}</ul>` : ""}</section>` }, solas = claves.filter(k => k !== "cobrado").length;
  return (AB_SUB === "vivo" ? portada(lista) : "") + arriba0 + seg0(nV, nP) + imp + subieronHtml() + (abiertas.length > 5 || REG_CASA !== "todas" ? filCasa : "") + claves.map(k => { if (k === "cobrado") return anexo(grupos.get(k)); const kc = k, cerr = SEC_CERR[kc] != null ? !!SEC_CERR[kc] : kc === "perdido"; // "Ya perdidos" arranca contraída
    return (solas === 1 && k === "vivo" ? "" : `<button class="reg-sec" data-act="secTog" data-v="${kc}" aria-expanded="${!cerr}">${TIT[k] || "📅 " + nomDia(k.slice(4))} <span class="cnt">${grupos.get(k).length}</span><span class="sec-fl" aria-hidden="true"></span></button>`) + (cerr ? "" : `<ul class="bts">${grupos.get(k).map(filaApuesta).join("")}</ul>`) }).join("");
}
// Los desplegables (Las formas de siempre, ¿Paga de verdad?, Gráfico…) quedan como los dejaste cuando la pantalla se vuelve a dibujar
function desplegables() {
  const n = {}, out = []; for (const d of document.querySelectorAll("#main details")) { const c = d.parentElement.closest("article,li"), t = c && c.querySelector(".quien,.lg-n"), su = d.querySelector("summary");
    const k = [vista, MODO_TK, t ? t.textContent : "", su ? su.textContent.replace(/\d+/g, "") : ""].join("|"); n[k] = (n[k] || 0) + 1; out.push([k + "#" + n[k], d]) } return out }
// Lo que no llegó en la última lectura, dicho donde se ven las cuotas
function avisoFuentes() {
  const l = [], v = D.partidos.filter(p => p.vts); if (v.length) l.push(`${v.length} partido${v.length > 1 ? "s" : ""} con datos de ${hace(Math.min(...v.map(p => p.vts)))}`);
  if (D.oa && D.oa.falla && Date.now() - D.oa.falla.ts < 12 * 3600000) l.push("bet365 sin actualizar en el último intento"); else if (D.oa && D.oa.cuotas === 0) l.push("bet365 no trajo ninguna cuota");
  return l.length ? `<div class="glass nota-l"><span>⚠️ <b>Hay datos sin actualizar</b><br><span class="sub">${esc(l.join(" · "))}. Confirmá la cuota en la casa.</span></span></div>` : "";
}
function render() {
  const abiertos = new Map(desplegables().map(([k, d]) => [k, d.open])); if (globalThis.VIDRIO) VIDRIO.antes(); try { dibujar(); ubicaPortada() } finally { for (const [k, d] of desplegables()) if (abiertos.has(k) && d.open !== abiertos.get(k)) d.open = abiertos.get(k); ENTRA = "" }
}
let RAPIDO = 0; // solo cambió un filtro: los datos y el análisis son los mismos
function dibujar() {
  for (const k of Object.keys(OBJ)) delete OBJ[k];
  if (!D || D.v !== 2) { $("kpis").innerHTML = ""; $("est").textContent = D ? "Datos en formato viejo: esperando la próxima lectura del robot." : "Todavía no hay datos del robot."; $("main").innerHTML = vista === "cashout" ? vCashout() : vista === "registro" ? vRegistro() : `<div class="glass vacio">Todavía no hay datos.<br><button class="btn" data-act="pedir" style="margin-top:12px">Pedir datos nuevos</button></div>`; marcarTabs(); pintaEstado(); return }
  if (!RAPIDO || !A) { FB.aplicarXI(D, XIS); A = FB.analizar(D, MIS, calK().f); liquidar(); misJugadas() }
  const t = D.fecha ? new Date(D.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "short" }).replace(".", "") : "";
  $("dia").textContent = t.charAt(0).toUpperCase() + t.slice(1);
  const ps = D.partidos.filter(okP);
  $("kpis").innerHTML = [[ps.length, "partidos"], [A.picks.filter(e => okP(e.p)).length, "simples que valen su cuota"], [A.tickets.filter(x => okP(x.p)).length, "tickets"], [A.arq.filter(g => okP(g.p)).length, "arqueros"]].map(([n, l]) => `<div class="kpi lente"><b>${n}</b><span>${l}</span></div>`).join("");
  if (D.futuro) { $("est").innerHTML = `Cuotas de ${hace(D.ts)} · ${ps.length} partidos`; pintaEstado() }
  else $("est").innerHTML = `Cuotas ${hace(Math.max(D.ts, (D.oa && D.oa.ts) || 0))} · ${ps.length} partidos`;
  if (!D.futuro) { const l = FB.atraso(D.ts); $("est").innerHTML += l.atrasada ? ` · <b class="neg">LudoProps sin responder</b>` : !ps.length ? ` · vuelve a leer ${l.prox}` : "" }
  pintaEstado();
  $("est").title = `${D.partidos.length} partidos leídos${D.saltados ? ` (${D.saltados} de ligas menores quedaron afuera)` : ""} · series de hasta ${D.ultimos} partidos`;
  const ligas = {}; D.partidos.forEach(p => { if (pend(p)) ligas[p.ligaId] = p.liga });
  if (liga && !ligas[liga]) liga = "";
  $("ligas").innerHTML = ["cashout", "registro", "hoy", "mas", "app"].includes(vista) ? "" : `<button class="chip ${!liga ? "on" : ""}" data-l="">Todas</button>` + Object.entries(ligas).map(([id, n]) => `<button class="chip ${liga === id ? "on" : ""}" data-l="${id}">${esc(n)}</button>`).join("");
  marcarTabs();
  $("main").innerHTML = EFE.iconos((["registro", "mas", "cashout", "app"].includes(vista) ? "" : avisoFuentes()) + ({ hoy: vHoy, mas: vMas, app: vApp, picks: vPicks, tickets: vTickets, arqueros: () => segTk() + vArqueros(), partidos: () => segPa() + vPartidos(), previa: () => segPa() + vPrevia(), explorar: vExplorar, cashout: vCashout, registro: vRegistro }[vista])());
  cerrarVistos();
}
// Busca en los datos de hoy la pata registrada (por id; las viejas, por nombre)
function ubicar(pt) {
  if (!pt.pid) return null;
  for (const p of [D, D_HOY !== D && D_HOY].flatMap(x => x && x.partidos || [])) { // mirando otro día, los partidos de hoy siguen estando
    if (pt.mid && p.id !== pt.mid) continue;
    const j = (p.j || []).find(j => pt.pid ? j.id === pt.pid : j.n === pt.jug);
    if (j) return { p, j };
  }
  return null;
}
// Resumen arriba: cómo están en la alineación las patas de tus apuestas pendientes de hoy
function misJugadas() {
  if (Object.keys(midsVivos()).length && !Object.keys(VIV).length) setTimeout(actualizarVivo, 0);
  const box = $("misXI"); if (!box) return;
  const c = { ok: 0, entra: 0, prob: 0, ult: 0, banco: 0 }, banco = [], duda = [], vistos = new Set();
  REG.filter(r => r.estado === "pendiente").forEach(r => r.patas.forEach(pt => {
    const ub = ubicar(pt);
    if (!ub) { const i = infoP(pt), xp = i && !empezo(i) && new Date(i.hora) > Date.now() && xiPata(pt); if (xp && !vistos.has(pt.mid + "|" + pt.jug)) { vistos.add(pt.mid + "|" + pt.jug); if (xp === "banco") { c.banco++; banco.push(pt.jug) } else c.ok++ } return }
    if (!pend(ub.p) || vistos.has(ub.p.id + "|" + ub.j.id)) return; vistos.add(ub.p.id + "|" + ub.j.id);
    const x = FB.xiEstado(ub.p, ub.j); c[x.k]++;
    if (x.k === "banco") (ub.p.xi === "confirmed" ? banco : duda).push(ub.j.n);
  }));
  const tot = Object.values(c).reduce((a, b) => a + b, 0);
  if (!tot) { box.innerHTML = ""; return }
  box.innerHTML = EFE.iconos(`<button class="mis lente" data-ir="registro" aria-label="Ver tus jugadas"><b>Tus jugadas ${DIA_SEL ? "del " + new Date(DIA_SEL + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric" }) : "de hoy"}</b>
   ${!D.futuro && Object.keys(midsVivos()).length ? `<span class="xi xi-banco" style="margin:0">🔴 ${Object.keys(midsVivos()).length} en vivo</span>` : ""}
   ${c.ok + c.entra ? `<span class="xi xi-ok" style="margin:0">✅ ${c.ok + c.entra} titular${c.ok + c.entra > 1 ? "es" : ""} confirmado${c.ok + c.entra > 1 ? "s" : ""}</span>` : ""}
   ${c.prob + c.ult ? `<span class="xi xi-prob" style="margin:0">⏳ ${c.prob + c.ult} jugador${c.prob + c.ult > 1 ? "es" : ""} esperando el XI</span>` : ""}
   ${banco.length ? `<span class="xi xi-banco" style="margin:0">❌ Al banco: ${esc(banco.join(", "))}</span>` : ""}${duda.length ? `<span class="xi xi-prob" style="margin:0">⚠️ Puede que no arranquen (sin confirmar): ${esc(duda.join(", "))}</span>` : ""}</button>`);
}
const TITU = { registro: "Tickets", cashout: "Cash out", hoy: "Armados", partidos: "Partidos", previa: "Previa", mas: "Más", picks: "Simples", tickets: "Más", arqueros: "Arqueros", explorar: "Buscar", app: "La app" };
function marcarTabs() { const h = $("tit"); if (h) h.textContent = TITU[vista] || "Props Fútbol"; document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.v === vista || (vista === "cashout" && b.dataset.v === "registro") || (["picks", "tickets", "arqueros", "explorar", "app"].includes(vista) && b.dataset.v === "mas") || (vista === "previa" && b.dataset.v === "partidos"))); document.body.classList.toggle("en-reg", vista === "registro" || vista === "cashout") }
let rr = 0;
function rerender() { if (rr) return; rr = 1; setTimeout(() => { rr = 0; if (EFE.ocupado()) { rr = 1; setTimeout(() => { rr = 0; rerender() }, 400); return } const y = window.scrollY, a = document.activeElement, of = a && a.dataset && a.dataset.ofe, pos = of ? a.selectionStart : 0; render(); window.scrollTo({ top: y });
  if (of) { const n = document.querySelector(`[data-ofe="${of}"]`); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(pos, pos) } catch (e) { COMUN.anota("rerender", e) } } } }, 0) }

/* ---------- Registrar / calculadora ---------- */
function aRegistro(o, stake, cuota, casa) {
  const p0 = o.patas[0].p;
  REG.push({ id: ID(), ts: Date.now(), fecha: new Date().toLocaleDateString("es-AR"), tipo: o.tipo, partido: partidoTxt(p0), eqs: p0.eq.map(q => q.id), cuota: cuota > 1 ? r2(cuota) : o.cuota ? r2(o.cuota) : null, casa: casa || "bet365", stake: stake || null, estado: "pendiente", cobro: null,
    patas: o.patas.map(e => ({ pid: e.j.id, mid: e.p.id, liga: e.p.liga, hora: e.p.hora, eqn: e.p.eq.map(q => q.n), jug: e.j.n, pos: e.j.pos, eq: eqDe(e).n, eqId: eqDe(e).id, rival: rivDe(e).n, s: e.s, L: e.L, sel: sel(e.s, e.L), cuota: e.cuota, edge: e.edge, l10: e.W[10].h + "/" + e.W[10].n, p40: e.hit, p40r: e.hitRaw, avg: e.avg != null ? Math.round(e.avg * 100) / 100 : null, res: null })) });
  guardarReg(REG[REG.length - 1].id);
}
function aCalc(o) {
  CALC.patas = o.patas.map(e => ({ nombre: e.j.n + " · " + sel(e.s, e.L), necesita: e.s === "tarjetas" ? 1 : e.L + 0.5, lleva: 0, ritmo: r1(e.avg20), factor: 1 }));
  CALC.minuto = 60; CALC.oferta = "";
  lsw("fb2_calc", CALC);
}

/* ---------- Eventos ---------- */
$("tabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; vista = b.dataset.v; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0, behavior: "smooth" }) };
$("misXI").onclick = e => { if (!e.target.closest("[data-ir]")) return; vista = "registro"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0, behavior: "smooth" }) };
$("ligas").onclick = e => { const b = e.target.closest("button"); if (!b) return; liga = b.dataset.l; guardaFil({ liga }); render() };
addEventListener("resize", ubicaPortada);
$("main").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act;
  if (act === "reg") { const id = b.dataset.id, o = OBJ[id]; if (!o) return; aRegistro(o, num($("st-" + id).value), numC($("cu-" + id).value), $("cs-" + id).value); b.innerHTML = EFE.iconos("✅ Registrada"); b.disabled = true; const pt = $("pot-" + id); if (pt) pt.innerHTML = 'Guardada en <b>Mis tickets</b>: ahí podés cambiar monto, cuota y casa.'; return }
  if (act === "todas") {
    if (b.dataset.v === "reg" ? REG.some(r => ABIERTO.has("r" + r.id)) : ABIERTO.size) { for (const k of [...ABIERTO]) if (b.dataset.v === "reg" ? k.startsWith("r") : !k.startsWith("r") && k !== "stats") ABIERTO.delete(k) }
    else if (b.dataset.v === "reg") REG.forEach(r => ABIERTO.add("r" + r.id));
    else document.querySelectorAll('#main .tog[data-k]').forEach(t => ABIERTO.add(t.dataset.k));
    rerender(); return
  }
  if (act === "vivoYa") { b.textContent = "…"; vivoCorriendo = 0; actualizarVivo(); return }
  if (act === "man") { const r = REG.find(x => x.id === b.dataset.r), pt = r && r.patas[+b.dataset.i]; if (!pt) return; pt.man = Math.max(0, (pt.man || 0) + +b.dataset.d); guardarReg(r.id); rerender(); return }
  if (act === "cobAbrir") { const id = b.dataset.r, r = REG.find(x => x.id === id); if (!r) return; COB = COB && COB.id === id ? null : { id, v: r.oferta ? String(r.oferta).replace(".", ",") : "" }; ABIERTO.add("r" + id); render(); if (COB) { const c = $("cob-v"); if (c) { c.closest(".cob").scrollIntoView({ block: "center" }); c.focus({ preventScroll: true }) } } return }
  if (act === "calcReg") {
    const r = REG.find(x => x.id === b.dataset.r), x = VIV[b.dataset.m]; if (!r || !x) return;
    const minuto = parseInt(x.reloj) || 45;
    CALC.patas = r.patas.map(pt => { const v = VIVO.pata(VIV[(infoP(pt) || {}).mid], pt), ub = ubicar(pt), ev = ub && A ? A.todos.find(e => e.j.id === ub.j.id && e.p.id === ub.p.id && e.s === pt.s && e.L === pt.L) : null;
      return { nombre: pt.jug + " · " + pt.sel, necesita: pt.s === "tarjetas" ? 1 : pt.L + 0.5, lleva: v && v.val != null ? v.val : 0, ritmo: ev ? r1(ev.avg20) : 1, factor: 1 } });
    CALC.minuto = minuto; CALC.potencial = r.stake && r.cuota ? Math.round(paga(r, r.cuota)) : ""; CALC.oferta = "";
    lsw("fb2_calc", CALC); vista = "cashout"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return
  }
  if (act === "pedir") { pedirRobot(); window.scrollTo({ top: 0 }); return }
  if (act === "claude") { copiarClaude(); window.scrollTo({ top: 0 }); return }
  if (act === "verPort") { irTicket(b.dataset.r); return }
  if (act === "porJ") { tocaPortada(+b.dataset.k); return }
  if (act === "mnu") { MNU = MNU === b.dataset.r ? "" : b.dataset.r; rerender(); if (MNU) setTimeout(() => { const m = document.querySelector(".bt-mnu"); if (m) m.scrollIntoView({ block: "nearest" }) }, 60); return }
  if (act === "subFut") { activarAvisos(); return }
  if (act === "armarBk") { armarBetano(b.dataset.id, b); return }
  if (act === "irCalc") { vista = "cashout"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return }
  if (act === "volverReg") { vista = "registro"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return }
  if (act === "regFil") { REG_FIL = b.dataset.v; guardaFil({ fil: REG_FIL }); render(); return }
  if (act === "campOc") { const oc = ls("fb2_campOc", []); oc.push(b.dataset.run); lsw("fb2_campOc", oc.slice(-50)); CAMP.act = CAMP.act.filter(a => String(a.run) !== b.dataset.run); const c = $("campAct"); if (c) c.innerHTML = campActHtml(); return }
  if (act === "prevAbrir") { PREV.mid = b.dataset.mid; PREV.grupo = b.dataset.mids ? b.dataset.mids.split(",") : (PREV.grupo && PREV.grupo.includes(PREV.mid) ? PREV.grupo : null); lsw("fb2_prev", PREV.mid); lsw("fb2_prevG", PREV.grupo); vista = "previa"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return }
  if (act === "prevVolver") { PREV.mid = null; PREV.grupo = null; lsw("fb2_prev", null); lsw("fb2_prevG", null); render(); window.scrollTo({ top: 0 }); return }
  if (act === "campeo" || act === "campStop") {
    const tok = ls("ghTok", ""); if (!tok) { alert("Para usar el campeo conectá el robot: tocá la flecha de arriba y pegá tu token de GitHub."); return }
    const base = "https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions", h = { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" };
    if (act === "campeo") { b.disabled = true; b.textContent = "Pidiendo…";
      fetch(base + "/workflows/futbol-campeo.yml/dispatches", { method: "POST", headers: h, body: JSON.stringify({ ref: "main", inputs: { mid: b.dataset.mid, txt: b.dataset.txt, hora: b.dataset.hora, link: /betano\.bet\.ar\//.test(CAMP.q) ? CAMP.q.trim().split(/\s/)[0] : "", ronda: "0" } }) })
        .then(r => { if (!r.ok) throw 0; if (/betano\.bet\.ar\//.test(CAMP.q)) { const G = ls("fb2_campL", {}), k = b.dataset.mid === "0" ? "t:" + b.dataset.txt : b.dataset.mid; G[k] = { ...(G[k] || {}), betano: CAMP.q.trim().split(/\s/)[0] }; lsw("fb2_campL", G) } CAMP.act.push({ mid: b.dataset.mid, txt: b.dataset.txt, run: 0 }); b.outerHTML = `<span class="sub">🔔 listo, te aviso</span>`; const c = $("campAct"); if (c) c.innerHTML = campActHtml(); setTimeout(() => campActivos(1), 8000) })
        .catch(() => { b.disabled = false; b.textContent = "Reintentar" }) }
    else { const run = b.dataset.run; CAMP.act = CAMP.act.filter(a => String(a.run) !== run); const c = $("campAct"); if (c) c.innerHTML = campActHtml(); if (+run) fetch(base + "/runs/" + run + "/cancel", { method: "POST", headers: h }).catch(() => { }) }
    return }
  if (act === "regCasa") { REG_CASA = b.dataset.v; guardaFil({ casa: REG_CASA }); render(); return }
  if (act === "diaReg") { const k = b.dataset.v; DIAS_AB.has(k) ? DIAS_AB.delete(k) : DIAS_AB.add(k); render(); return }
  if (act === "secTog") { const k = b.dataset.v; const ab = b.getAttribute("aria-expanded") === "true"; SEC_CERR[k] = ab; /* lo que se ve manda: abierta se cierra y cerrada se abre */
    if (ab && k === "cobrado") for (const e of b.parentElement.querySelectorAll('[id^="bt-"]')) ABIERTO.delete("r" + e.id.slice(3)); /* un ticket abierto adentro no la deja trabada */ lsw("fb2_secCerr", SEC_CERR); render(); return }
  if (act === "regTab") { const v = b.dataset.v; if (v === "resueltas") REG_TAB = v; else { REG_TAB = "abiertas"; if (v !== "abiertas") AB_SUB = v } lsw("fb2_regtab", REG_TAB); render(); return }
  if (act === "audDia") { AUD_DIA = b.dataset.v; render(); return }
  if (act === "modoTk") { MODO_TK = b.dataset.v; lsw("fb2_tk", MODO_TK); if (vista !== "tickets") { vista = "tickets"; lsw("fb2_vista", vista) } render(); return }
  if (act === "tokNo") { lsw("fb_tokNo2", 1); render(); return }
  if (act === "ssl") { const l = b.dataset.l, n = +b.dataset.n; if (FB_SS[l] === n) delete FB_SS[l]; else FB_SS[l] = n; lsw("fb2_ssl", FB_SS); rerender(); return }
  if (act === "armN") { ARM_N = b.dataset.n; guardaFil({ arm: ARM_N }); b.parentNode.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === b)); requestAnimationFrame(() => setTimeout(() => { RAPIDO = 1; try { render() } finally { RAPIDO = 0 } }, 0)); return }
  if (act === "irMas") { const [v, m] = b.dataset.v.split("|"); vista = v; if (m) { MODO_TK = m; lsw("fb2_tk", m) } lsw("fb2_vista", vista); if (vista === "app") cargarAUD(); render(); window.scrollTo({ top: 0 }); return }
  if (act === "irVista") { vista = b.dataset.v; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return }
  if (act === "grp") { const k = b.dataset.k; GRP[k] = b.getAttribute("aria-expanded") !== "true"; rerender(); return }
  if (act === "tog") { const k = b.dataset.k; if (ABIERTO.has(k)) ABIERTO.delete(k); else { ABIERTO.add(k); if (k[0] === "r") ENTRA = k } rerender(); return }
  if (act === "impNuevo") { IMP = IMP ? null : { estado: "nuevo" }; rerender(); return }
  if (act === "impFoto") { IMP_TODOS = null; IMP_CLAUDE = 0; const f = $("impF"); f.accept = "image/*"; f.click(); return }
  if (act === "impTxt") { IMP_TODOS = null; analizarTexto($("impT").value); return }
  if (act === "impX") { if (IMP && IMP.estado === "leyendo" && IMP.claude) { cancelarAvisoLectura(); lsw("fb2_lec", null); IMP = null } else siguienteImp(); rerender(); return }
  if (act === "impClaude") { IMP_CLAUDE = 1; const f = $("impF"); f.accept = "image/*,video/*"; f.click(); return }
  if (act === "impMas") { IMP.sumar = 1; $("impF").click(); return }
  if (act === "jbVer") { JB.k = b.dataset.k; JB.s = null; JB.L = null; rerender(); return }
  if (act === "jbX") { JB.k = null; rerender(); return }
  if (act === "jbS") { JB.s = b.dataset.s; JB.L = null; rerender(); return }
  if (act === "jbL") { JB.L = +b.dataset.l; rerender(); return }
  if (act === "impEd" || act === "impAdd") {
    const i = act === "impAdd" ? "nuevo" : +b.dataset.i, q = i === "nuevo" ? null : IMP.r.patas[i];
    IMP.ed = i; IMP.edQ = q ? { bus: q.x ? q.x.j.n : (q.nom || ""), j: q.x ? q.x.j : null, p: q.x ? q.x.p : q.ctx || null, s: q.s, L: q.e ? q.e.L : q.N ? q.N - 0.5 : (FB.LINEAS[q.s] || [0.5])[0] } : { bus: "", j: null, p: null, s: "remates", L: 0.5 };
    if (q && !q.x) IMP.edQ.bus = (q.nom || "").split(" ").slice(-1)[0];
    rerender(); setTimeout(() => { const n = $("impBus"); if (n) n.focus() }, 50); return
  }
  if (act === "impJug") { const [mid, pid] = b.dataset.k.split("|"), e = (IMP.todos || IMP_TODOS || A.todos).find(y => String(y.p.id) === mid && String(y.j.id) === pid); if (e) { IMP.edQ.j = e.j; IMP.edQ.p = e.p; IMP.edQ.bus = e.j.n } rerender(); return }
  if (act === "impEdX") { IMP.ed = null; rerender(); return }
  if (act === "impEdQuitar") { IMP.r.patas.splice(IMP.ed, 1); IMP.ed = null; recalcImp(IMP.r); rerender(); return }
  if (act === "impEdOk") {
    const Q = IMP.edQ; if (!Q.j) return;
    const todos = IMP.todos || IMP_TODOS || A.todos, N = Q.s === "tarjetas" ? 1 : Q.L + 0.5;
    const e = todos.find(y => y.p.id === Q.p.id && y.j.id === Q.j.id && y.s === Q.s && (Q.s === "tarjetas" || y.L === Q.L)) || null;
    const base = IMP.ed === "nuevo" ? { txt: "(agregada a mano)", bloque: (IMP.r.patas.slice(-1)[0] || {}).bloque || 0, cuota: null } : IMP.r.patas[IMP.ed];
    Object.assign(base, { nom: FB.normT(Q.j.n), s: Q.s, N, x: { p: Q.p, j: Q.j, tk: [] }, e, ctx: Q.p, deducida: 0, aMano: 1 });
    if (IMP.ed === "nuevo") IMP.r.patas.push(base);
    IMP.ed = null; recalcImp(IMP.r); rerender(); return
  }
  if (act === "impAje") {
    const r = IMP.r, n = sumarMuestras(r);
    AJE.push({ id: ID(), ts: Date.now(), casa: r.casa, tipo: r.tipo, cuota: numC($("impC").value) || r.cuota, stake: num($("impS").value) || null, patas: r.patas.map(q => ({ jug: q.e ? q.e.j.n : pataManual(q).nom, s: q.s, L: q.e ? q.e.L : q.N ? q.N - 0.5 : null, bloque: q.bloque, cB: q.cBloque || null, b365: q.e ? q.e.b365 || null : null, betano: q.e ? q.e.betano || null : null })) });
    AJE = AJE.slice(-300); lsw("fb2_aje", AJE);
    siguienteImp(); avisoTop(n ? `Guardado aparte: aprendí de ${n} bloque${n > 1 ? "s" : ""} de Crear Apuesta.` : "Guardado aparte. Este ticket no tenía bloques con todas las cuotas sueltas para comparar."); rerender(); return
  }
  if (act === "cierreX") { CIERRE = null; clearTimeout(CIERRE_T); rerender(); return }
  if (act === "impReg") { sumarMuestras(IMP.r);
    const todas = IMP.r.patas, ok = todas.filter(q => q.e), nok = todas.filter(q => !q.e), ps = [...new Set(ok.map(q => q.e.p))];
    const n = todas.length, tipo = IMP.r.tipo || (n === 1 ? "Simple" : ps.length <= 1 && !nok.length ? "Crear Apuesta" : "Combinada");
    if (ok.length) aRegistro({ tipo, patas: ok.map(q => q.e), cuota: null }, num($("impS").value), numC($("impC").value), $("impK").value);
    else REG.push({ id: ID(), ts: Date.now(), fecha: new Date().toLocaleDateString("es-AR"), tipo, partido: "", eqs: [], cuota: numC($("impC").value) || null, casa: $("impK").value, stake: num($("impS").value) || null, estado: "pendiente", cobro: null, patas: [] });
    const r = REG[REG.length - 1], cx = [...new Set(todas.map(q => q.ctx).filter(Boolean))];
    if (!ok.length && cx.length) { r.partido = cx.map(partidoTxt).join(" + "); r.eqs = cx.flatMap(p => p.eq.map(q => q.id)).slice(0, 4) }
    if (ps.length > 1 || cx.length > 1) { const ps = cx.length > 1 ? cx : [...new Set(ok.map(q => q.e.p))]; r.partido = ps.map(partidoTxt).join(" + "); r.eqs = ps.flatMap(p => p.eq.map(q => q.id)).slice(0, 4) }
    { const l = $("impL") && linkB3($("impL").value); if (l) r.link = l } if ($("impB")) ponePag(r, $("impB").value);
    r.tipo = tipo; ok.forEach((q, i) => { if (q.cuota) r.patas[i].cuota = q.cuota });
    // Las patas que la app no tiene también se guardan: se ven en el ticket y las marcás vos
    nok.forEach(q => { const m = pataManual(q), c = q.x ? q.x.p : q.ctx; r.patas.push({ jug: q.x ? q.x.j.n : q.claude && q.txt ? q.txt : m.nom, eq: q.x && q.x.hist ? q.eqH || q.eqJug || "" : q.x ? eqDe({ p: q.x.p, j: q.x.j }).n : q.eqJug || "", fj: q.fecha || undefined, pos: q.x ? q.x.j.pos : undefined, p40: q.hist ? q.hist.hit : undefined, pid: q.x ? q.x.j.id : undefined, ...(c ? { mid: c.id, liga: c.liga, hora: c.hora, eqn: c.eq.map(e => e.n) } : {}), s: q.s, L: q.N ? q.N - 0.5 : 0.5, sel: m.sel, cuota: q.cuota || null, res: null, manual: 1 }) });
    { const a = r.patas.filter(p => !p.manual), b = r.patas.filter(p => p.manual); let i = 0, j = 0; r.patas = todas.map(q => q.e ? a[i++] : b[j++]).filter(Boolean).concat(a.slice(i), b.slice(j)) } // mismo orden que la captura
    todas.forEach((q, k) => { if (q.anulada && r.patas[k]) Object.assign(r.patas[k], { nulo: 1, res: null, auto: 0 }) }); // pata anulada por la casa
    if (/bet365/i.test(r.casa || "") && todas.length && todas.every(q => q.sinSup)) r.patas.forEach(p => p.ss = 1); // bet365 sin el distintivo S+: esa liga no tiene Suplente+
    // Resultado de cada pata leído de la captura (ticket ya terminado o cerrado): sirve para saber qué hubiera pasado sin el cash out
    todas.forEach((q, k) => { const pt = r.patas[k]; if (!pt || pt.res != null || pt.nulo) return; if (q.nulC) Object.assign(pt, { nulo: 1, res: null }); else if (q.resC != null) Object.assign(pt, { res: q.resC, val: q.valC != null ? q.valC : pt.val, auto: 0, cap: 1 }) });
    if (IMP.r.estado) { r.estado = IMP.r.estado; r.autoEst = 0; if (IMP.r.cobro) r.cobro = IMP.r.cobro } // ticket ya terminado: entra liquidado
    guardarReg(r.id); liquidar();
    siguienteImp(); if (!IMP) sueltaFoto(); cierra("ok", r); rerender(); return
  }
  if (act === "copiar") { const o = OBJ[b.dataset.id]; if (!o) return; copiar(textoPatas(o.patas)).then(ok => EFE.copiado(b, ok)); return }
  if (act === "mas") { LIM[b.dataset.v] += 20; rerender(); return }
  if (act === "calc") { const o = OBJ[b.dataset.id]; if (!o) return; aCalc(o); vista = "cashout"; lsw("fb2_vista", vista); render(); window.scrollTo({ top: 0 }); return }
  if (act === "agregar") { CALC.patas.push({ nombre: "", necesita: 1, lleva: 0, ritmo: 1, factor: 1 }) }
  if (act === "quitar") CALC.patas.splice(+b.dataset.i, 1);
  if (act === "limpiar") CALC = { patas: [], minuto: 60, adicion: 4, potencial: "", oferta: "" };
  if (["agregar", "quitar", "limpiar"].includes(act)) { lsw("fb2_calc", CALC); rerender(); return }
  if (act === "res") { const r = REG.find(x => x.id === b.dataset.r); if (!r) return; const p = r.patas[+b.dataset.i], v = +b.dataset.v; if (b.dataset.v === "n") { p.res = null; p.nulo = 1 } else { p.res = p.res === v ? null : v; p.nulo = 0 } p.auto = 0; r.autoEst = 0; guardarReg(r.id); rerender(); return }
  if (act === "rehace") { { const r0 = REG.find(x => x.id === b.dataset.r); REHACE = { id: b.dataset.r, v: "", m: r0 && r0.stake ? Math.round(r0.stake).toLocaleString("es-AR") : "" } }; render(); const i = document.getElementById("rh-c"); if (i) i.focus({ preventScroll: true }); return }
  if (act === "rehaceNo") { REHACE = null; render(); return }
  if (act === "rehaceOk") { const r = REG.find(x => x.id === b.dataset.r), c = numC(REHACE && REHACE.v); if (!r) return; if (!(c > 1)) { avisoTop("⚠ Escribí la cuota nueva del ticket"); render(); return } const mo = num(REHACE.m); if (!(mo > 0)) { avisoTop("⚠ Escribí cuánto le pusiste a la nueva"); render(); return }
    r.antes = [...(r.antes || []), { cuota: r.cuota, ts: r.ts, stake: r.stake }]; avisoTop(`Listo: pasó de @${fmtC(r.cuota)} a @${fmtC(c)}`); r.cuota = c; r.stake = mo; REHACE = null; guardarReg(r.id); render(); return }
  if (act === "rehaceDos") { const r = REG.find(x => x.id === b.dataset.r), c = numC(REHACE && REHACE.v); if (!r) return; if (!(c > 1)) { avisoTop("⚠ Escribí la cuota nueva del ticket"); render(); return } const mo = num(REHACE.m); if (!(mo > 0)) { avisoTop("⚠ Escribí cuánto le pusiste a la nueva"); render(); return }
    const n = JSON.parse(JSON.stringify(r)); n.id = ID(); n.ts = Date.now(); n.cuota = c; n.stake = mo; for (const k of ["antes", "link", "vuelve"]) delete n[k]; n.patas.forEach(p => delete p.cuota); r.vuelve = 1; REG.unshift(n); REHACE = null; guardarReg(n.id); guardarReg(r.id); avisoTop(`Listo: quedaron las dos, @${fmtC(c)} con ${plata(mo)} y la vieja @${fmtC(r.cuota)}`); render(); return }
  if (act === "segCopiar") { const r = REG.find(x => x.id === b.dataset.r); if (!r) return; copiar(r.patas.map(p => `${p.jug} ${p.L + 0.5}+ ${FB.CORTO[p.s] || p.s}${p.eqn ? ` (${p.eqn.join(" – ")})` : ""}`).join("\n")).then(ok => EFE.copiado(b, ok)); return }
  if (act === "pegaB3") { const r = REG.find(x => x.id === b.dataset.r); if (!r) return; const aMano = m => { ABIERTO.add("e" + r.id); avisoTop(m); rerender(); const i = document.querySelector(`#main input[data-f="link"][data-r="${r.id}"]`); if (i) i.focus() };
    (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject()).then(t => { const l = linkB3(t); if (!l) return aMano("⚠ No tenés copiado un link de bet365: tocá Compartir en el ticket, copialo y pegalo acá."); r.link = l; r.mod = Date.now(); guardarReg(r.id); rerender() }).catch(() => aMano("⚠ Pegá el link en el campo de abajo.")); return }
  if (act === "csv") {
    const L = ["fecha;tipo;casa;partido;cuota_ticket;stake;estado;cobrado;jugador;mercado;cuota;edge;ult10;ult40;rival;resultado"];
    REG.forEach(r => r.patas.forEach(p => L.push([r.fecha, r.tipo, r.casa || "bet365", r.partido, r.cuota, r.stake, r.estado, r.cobro || "", p.jug, p.sel, p.cuota, p.edge == null ? "" : (p.edge * 100).toFixed(1), p.l10, p.p40 == null ? "" : Math.round(p.p40 * 100), p.rival, p.res == null ? "" : p.res ? "salió" : "no salió"].join(";"))));
    copiar(L.join("\n")).then(ok => EFE.copiado(b, ok));
  }
});
function potTxt(id) { const st = num(($("st-" + id) || {}).value), c = numC(($("cu-" + id) || {}).value), el = $("pot-" + id); if (el && st && c > 1) el.innerHTML = `Ganancia potencial <b>${plata(st * c)}</b>` }
$("main").addEventListener("input", e => { const t = e.target;
  if (t.id === "campQ") { CAMP.q = t.value; if (!FUT || !Object.keys(FUT).length) traerFuturos().then(() => { const c = $("campRes"); if (c) c.innerHTML = campResHtml() }); const c = $("campRes"); if (c) c.innerHTML = campResHtml(); return }
  if (t.id === "jbQ") { JB.q = t.value; JB.k = null; const f = document.querySelector(".jb-f"); jbTodos(); const c = $("jbRes"); if (c) c.innerHTML = jbResultados(); return }
  if (t.id === "impBus" && IMP && IMP.edQ) { IMP.edQ.bus = t.value; const c = $("impCand"); if (c) c.innerHTML = candidatos(IMP.edQ); return } if (t.dataset.pot) potTxt(t.dataset.pot);
  if (t.dataset.ofe) { const r = REG.find(x => x.id === t.dataset.ofe); if (!r) return; r.oferta = num(t.value) || null; r.ofts = Date.now(); lsw("fb2_reg", REG); const o = $("cor-" + r.id); if (o) o.innerHTML = veredictoCO(r) } });
// Cada oferta que cargás queda anotada con lo que valía en ese momento, para saber si la casa paga de más
// (y cuántas patas iban, y en qué minuto). Sin chance calculable queda igual anotada, pero sin ese dato
function anotarOferta(r, cap) { const of = num(r.oferta); if (!of) return 0; const sts = r.patas.map(estPata), vv = valorTk(r, sts), pr = r.stake && cuotaViva(r, sts) ? paga(r, cuotaViva(r, sts)) : 0, M = {};
  r.patas.forEach((p, k) => { if (/^(ok|mal|nula|banco)$/.test(sts[k].k)) return; const i = infoP(p), x = i && VIV[i.mid]; if (i && !(x && x.est === "post")) M[i.mid] = x && x.est === "in" ? minutoDe(x) : 0 });
  const pj = Object.values(M), ok = !cap || COMUN.esDeAhora(COMUN.minCaptura(cap.momento), pj), L = COMUN.sumaOf(r.oL, { t: Date.now(), of, p: pr ? Math.round(pr) : null, ...(ok ? { j: vv && pr ? Math.round(vv.p * pr) : null, ch: vv ? +vv.p.toFixed(4) : null, g: sts.filter(s => s.k === "ok").length, tot: sts.filter(s => s.k !== "nula" && s.k !== "banco").length, m: Math.max(0, ...pj) || null, pj } : {}), ...(cap ? { cap: 1 } : {}) });
  if (!L) return 0; r.oL = L; guardarReg(r.id); return ok ? 1 : 2 }
function ofertasHtml() {
  const bal = COMUN.balanceTxt(COMUN.balanceOf(REG.map(r => { const e = r.estado === "cashout" ? r.sinCO : r.estado; return { of: r.oL, cash: r.estado === "cashout" ? cobrado(r) : null, sal: e === "ganada" ? 1 : e === "perdida" ? 0 : null, pr: r.estado === "ganada" ? cobrado(r) : sinCerrarPaga(r) } }))), L = REG.flatMap(r => (r.oL || []).filter(o => o.j > 0).map(o => ({ ...o, r }))); if (!L.length) return `<div class="glass nota-l"><span>📝 <b>Tus ofertas</b><br><span class="sub">${bal}</span></span></div>`;
  const cs = [...new Set(L.map(o => o.r.casa || "Otra"))], fila = (n, l) => { const f = l.reduce((a, o) => a + o.of, 0) / l.reduce((a, o) => a + o.j, 0); return `<tr><td>${n}</td><td class="n">${l.length}</td><td class="n">${l.filter(o => o.of > o.j).length}</td><td class="n"><b class="${f >= 1 ? "pos" : "neg"}">$${Math.round(100 * f)}</b></td></tr>` };
  return `<article class="glass card"><div class="quien">📝 Tus ofertas de cash out</div><div class="scroll"><table><thead><tr><th>Casa</th><th class="n">Ofertas</th><th class="n">De más</th><th class="n">Pagan *</th></tr></thead><tbody>${cs.map(c => fila(casaTag(c), L.filter(o => (o.r.casa || "Otra") === c))).join("")}</tbody></table></div><div class="sub" style="margin-top:6px">* Lo que te ofrecieron por cada $100 que valía el ticket.</div><div class="sub" style="margin-top:6px">${bal}</div>${L.length < 20 ? `<div class="sub" style="margin-top:6px">Con ${L.length} todavía es poco: desde unas 20 empieza a decir algo.</div>` : ""}</article>` }
$("main").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.ofe) { const r = REG.find(x => x.id === t.dataset.ofe); if (r) anotarOferta(r); return }
  if (t.id === "impEdS" && IMP && IMP.edQ) { IMP.edQ.s = t.value; IMP.edQ.L = (FB.LINEAS[t.value] || [0.5]).includes(IMP.edQ.L) ? IMP.edQ.L : (FB.LINEAS[t.value] || [0.5])[0]; rerender(); return }
  if (t.id === "impEdL" && IMP && IMP.edQ) { IMP.edQ.L = +t.value; return }
  if (t.dataset.impl != null && IMP && IMP.r) { const q = IMP.r.patas[+t.dataset.impl], L = +t.value; if (!q || !t.value) return;
    q.N = L + 0.5; q.deducida = 0; if (!q.x) { rerender(); return }
    q.e = A.todos.find(y => y.p.id === q.x.p.id && y.j.id === q.x.j.id && y.s === q.s && y.L === L) || null; q.N = L + 0.5;
    const ok = IMP.r.patas.filter(z => z.e); IMP.r.prob = ok.length ? ok.reduce((a, z) => a * z.e.hit, 1) : null; IMP.r.edge = IMP.r.prob != null && IMP.r.cuota ? IMP.r.prob - 1 / IMP.r.cuota : null; rerender(); return }
  if (t.id === "impF") { if (t.files && t.files.length) { const fs = [...t.files]; if (IMP_CLAUDE) leerConClaude(fs); else if (fs.some(esVideo)) { IMP = { estado: "error", msg: "Los videos solo se pueden leer con 🤖 Leer con Claude." }; rerender() } else leerFotos(fs, IMP && IMP.sumar ? IMP : null) } IMP_CLAUDE = 0; t.value = ""; return }
  if (t.dataset.casa) { const v = cuotaCasa(t.dataset.casa, t.value), c = $("cu-" + t.dataset.casa); if (c) { c.value = v; potTxt(t.dataset.casa) } return }
  if (t.dataset.orden) { ORD[t.dataset.orden] = t.value; lsw("fb2_orden", ORD); rerender(); return }
  if (t.classList.contains("miC")) { const v = numC(t.value); if (v > 1.01) MIS[t.dataset.k] = r2(v); else delete MIS[t.dataset.k]; lsw("fb_mis", MIS); rerender(); return }
  if (t.classList.contains("caI")) { const v = numC(t.value); if (v > 1.01) CA[t.dataset.k] = r2(v); else delete CA[t.dataset.k]; lsw("fb_ca", CA); rerender(); return }
  if (t.dataset.c || (t.dataset.p != null && t.dataset.f)) return; // la calculadora se actualiza con "input"
  if (t.dataset.r && t.dataset.f) { const r = REG.find(x => x.id === t.dataset.r), f = t.dataset.f; if (r) { if (f === "link") { const l = linkB3(t.value); if (t.value.trim() && !l) { t.value = linkB3(r.link); avisoTop("⚠ Ese no es un link de Compartir de bet365."); rerender(); return } r.link = l; r.mod = Date.now(); guardarReg(r.id); rerender(); return } if (f === "ss") { r.patas.forEach(p => { if (t.value) p.ss = 1; else delete p.ss; if (p.auto) Object.assign(p, { res: null, nulo: 0, val: null, auto: 0 }) }); r.mod = Date.now(); liquidar(); guardarReg(r.id); rerender(); return } if (f === "estado") r.autoEst = 0; if (f === "bono") ponePag(r, t.value); else r[f] = f === "stake" ? (num(t.value) || null) : f === "cuota" ? (numC(t.value) > 1 ? r2(numC(t.value)) : null) : t.value; guardarReg(r.id); rerender() } return }
  if (t.id === "exS") { EX.s = t.value; EX.L = LINEAS[EX.s][Math.min(1, LINEAS[EX.s].length - 1)] }
  if (t.id === "exL") EX.L = +t.value;
  if (t.id === "exC") EX.cl = t.value;
  if (t.id === "exQ") EX.q = t.value;
  if (t.id && t.id.startsWith("ex")) { lsw("fb2_ex", EX); rerender() }
});
// Calculadora: actualiza resultados mientras escribís, sin redibujar los campos (no se pierde el foco)
$("main").addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.c) CALC[t.dataset.c] = t.value;
  else if (t.dataset.p != null && t.dataset.f) CALC.patas[+t.dataset.p][t.dataset.f] = t.value;
  else return;
  lsw("fb2_calc", CALC); actualizarCalc();
});
document.addEventListener("click", e => { const b = e.target.closest("[data-dia]"); if (b) elegirDia(b.dataset.dia) });
pintarDias();
$("refr").onclick = async () => { const t = D && D.ts; await cargar(); if (FALLO) { $("robotBox").innerHTML = ""; return } $("robotBox").innerHTML = `<div class="sub">${D && D.ts !== t ? "✅ Llegaron datos nuevos." : "Ya tenés lo último del robot (" + (D ? hace(D.ts) : "sin datos") + ")."}</div>` };

async function pedirRobot() {
  const box = $("robotBox"), tok = ls("ghTok", "");
  if (!tok) {
    box.innerHTML = '<div class="sub">Pegá el token de GitHub (el mismo de la app de NBA, empieza con <b>github_pat_</b>). Queda guardado solo en este dispositivo.</div><input type="password" id="tokIn" placeholder="github_pat_…" autocomplete="off" style="width:100%;margin-top:6px"><button class="btn s" id="tokOk">Guardar y pedir</button>';
    $("tokOk").onclick = () => { const v = $("tokIn").value.trim(); if (!COMUN.tokenOk(v)) { $("tokIn").value = ""; box.querySelector(".sub").innerHTML = 'Tiene que ser uno acotado (empieza con <b>github_pat_</b>): en GitHub → Settings → Developer settings → Fine-grained tokens, <b>solo</b> el repo ludoprops-robot y <b>solo</b> el permiso Actions: Read and write, con vencimiento. Los que empiezan con ghp_ abren todos tus repos y no se aceptan.'; return } lsw("ghTok", v); pedirRobot() };
    return;
  }
  const ult = ls("fb_robotPedido", 0);
  if (Date.now() - ult < 5 * 60000) { box.innerHTML = '<div class="sub">🤖 Ya lo pediste hace menos de 5 minutos: el robot está trabajando.</div>'; return }
  box.innerHTML = '<div class="sub">🤖 Pidiendo al robot…</div>';
  try {
    const r = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/futbol.yml/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) });
    if (r.status == 401 || r.status == 403 || r.status == 404) { lsw("ghTok", ""); box.innerHTML = '<div class="al">GitHub rechazó el token (venció o le falta el permiso Actions: Read and write). Tocá la flecha de arriba de nuevo y pegalo otra vez.</div>'; return }
    if (!r.ok) throw new Error("error " + r.status);
    lsw("fb_robotPedido", Date.now());
    const t0 = D && D.ts || 0, ini = Date.now();
    box.innerHTML = '<div class="sub">🤖 El robot está leyendo LudoProps Fútbol: tarda entre 4 y 9 minutos según cuántos partidos haya. Se actualiza solo.</div>';
    const tick = setInterval(async () => { await cargar(); if (D && D.ts > t0) { clearInterval(tick); box.innerHTML = '<div class="sub">✅ Datos nuevos (' + hace(D.ts) + ').</div>' } else if (Date.now() - ini > 15 * 60000) { clearInterval(tick); box.innerHTML = '<div class="sub">El robot tardó más de lo normal. Probá ↻ Actualizar en unos minutos.</div>' } }, 30000);
  } catch (e) { box.innerHTML = '<div class="al">No pude pedirle al robot: ' + esc(e.message) + '</div>' }
}
$("robotBtn").onclick = pedirRobot;

async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); return true } catch (e) { COMUN.anota("copiar", e) }
  const ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.focus(); ta.select();
  let ok = false; try { ok = document.execCommand("copy") } catch (e) { COMUN.anota("copiar", e) } ta.remove(); return ok;
}
async function copiarClaude() {
  const box = $("claudeBox");
  if (!A) { box.innerHTML = '<div class="al">Todavía no hay datos para copiar.</div>'; return }
  const prompt = ls("fb2_prompt", PROMPT_BASE);
  const txt = FB.textoClaude(D, A, prompt);
  const ok = await copiar(txt);
  box.innerHTML = `<div class="sub">${ok ? "✅ Copiado: pegalo en Claude (que además tiene StatsHub para confirmar alineaciones y cuotas)." : "No pude copiar solo: seleccioná el texto de abajo y copialo."}</div>
   <details class="mas" ${ok ? "" : "open"}><summary>Ver o editar el texto</summary><textarea id="clTxt" readonly>${esc(txt)}</textarea>
   <label for="clPrompt">Tu prompt (queda guardado)</label><textarea id="clPrompt">${esc(prompt)}</textarea><button class="btn s" id="clReset">Volver al prompt original</button></details>`;
  $("clPrompt").onchange = e => lsw("fb2_prompt", e.target.value);
  $("clReset").onclick = () => { lsw("fb2_prompt", PROMPT_BASE); $("clPrompt").value = PROMPT_BASE };
};

render(); if (Q_IR) irAviso(Q_IR);
cargar();
COMUN.fondoQuieto();
setInterval(() => { if (!document.hidden) pintaEstado() }, 60000);
// Si quedó una lectura de Claude en curso (saliste de la app o se cerró), la retomo apenas haya datos
(function retomar(k) { if (!ls("fb2_lec", null)) return; if (A) { esperarLectura(); return } if (k < 60) setTimeout(() => retomar(k + 1), 1000) })(0);
}
