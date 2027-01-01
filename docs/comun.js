/* Lo que comparten Props NBA, Props Fútbol y los robots: un solo lugar para comparar nombres, pedir datos, cerrar patas y
   recalcular la cuota cuando se anula una. Deja todo en globalThis.COMUN. No depende de nada. */
(function (G) {
  /* ---------- Fallas a la vista ----------
     Un dato que no llega no frena la app, pero queda anotado (los últimos 60) para poder revisarlo: COMUN.fallas */
  const fallas = [];
  function anota(donde, e) {
    const m = String((e && e.message) || e || "").slice(0, 160), u = fallas[fallas.length - 1];
    if (u && u.donde === donde && u.m === m) { u.n++; u.t = Date.now(); return null; }
    fallas.push({ t: Date.now(), donde, m, n: 1 }); if (fallas.length > 60) fallas.shift();
    if (G.console && console.debug) console.debug("[" + donde + "]", m);
    return null;
  }

  /* ---------- Nombres ---------- */
  const norm = t => String(t || "").replace(/[øØ]/g, "o").replace(/ı/g, "i").replace(/[æÆ]/g, "ae").replace(/[ßẞ]/g, "ss").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const SUF = /^(jr|sr|ii|iii|iv)$/;
  // Un mismo jugador con dos nombres según la fuente
  const APODOS = [["moe wagner", "moritz wagner"], ["bones hyland", "nahshon hyland"], ["bub carrington", "carlton carrington"], ["herb jones", "herbert jones"], ["cam thomas", "cameron thomas"], ["scotty pippen", "scottie pippen"],
    ["nic claxton", "nicolas claxton"], ["gg jackson", "gregory jackson"], ["ron holland", "ronald holland"], ["pj washington", "paul washington"], ["kj martin", "kenyon martin"], ["tj mcconnell", "timothy mcconnell"], ["og anunoby", "ogugua anunoby"], ["deuce mcbride", "miles mcbride"], ["svi mykhailiuk", "sviatoslav mykhailiuk"]];
  const APO = {}; APODOS.forEach((l, i) => l.forEach(n => { APO[n] = i + 1; }));
  const partes = n => norm(n).split(" ").filter(w => w && !SUF.test(w));
  // Una letra de diferencia ("Mateus" / "Matheus", "Denis" / "Dennis")
  const casi = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  // ¿El primer nombre puede ser el mismo? Inicial, nombre acortado o una letra distinta. "Mateus" y "Bruno", no.
  const primero = (a, b) => a === b || (Math.min(a.length, b.length) <= 2 ? a[0] === b[0] && (a.length === 1 || b.length === 1 || a.slice(0, 2) === b.slice(0, 2) || a[1] !== b[1] && Math.min(a.length, b.length) === 2) : a.startsWith(b) || b.startsWith(a) || (Math.min(a.length, b.length) >= 5 && casi(a, b)));
  // Nombres que usan varios jugadores a secas: solos no alcanzan para decir quién es
  const COMUNES = new Set(["gabriel", "danilo", "emerson", "vitinha", "bruno", "lucas", "matheus", "mateus", "joao", "pedro", "andre", "diego", "luis", "carlos", "rafael", "rodrigo", "fernandes", "fernandez", "silva", "santos", "garcia", "lopez", "gonzalez", "rodriguez", "martinez", "johnson", "williams", "jones", "smith", "brown", "davis"]);
  /* 3 = mismo nombre · 2 = mismo apellido y primer nombre compatible (o uno contiene al otro entero) · 1 = uno de los dos es un solo nombre · 0 = otra persona.
     Mismo apellido con otra inicial es 0: "Mateus Fernandes" no es "Bruno Fernandes". */
  function persona(a, b) {
    const A = partes(a), B = partes(b); if (!A.length || !B.length) return 0;
    const ja = A.join(" "), jb = B.join(" "); if (ja === jb || ja.replace(/ /g, "") === jb.replace(/ /g, "")) return 3;
    if (APO[ja] && APO[ja] === APO[jb]) return 3;
    const [c, l] = A.length <= B.length ? [A, B] : [B, A];
    if (c.length === 1) return l.length > 1 && c[0].length > 2 && (l[0] === c[0] || l[l.length - 1] === c[0]) ? 1 : 0;
    if (c.every(w => l.includes(w))) return 2; // "Bruno Guimarães" ⊂ "Bruno Guimarães Moura"; "Son Heung-Min" = "Heung-Min Son"
    // Primer nombre y un apellido: el último de uno tiene que estar en el otro (hay quienes llevan dos)
    const ua = A[A.length - 1], ub = B[B.length - 1];
    if (!(ua === ub || (A.length !== B.length && (B.slice(1).includes(ua) || A.slice(1).includes(ub))))) return 0;
    return primero(A[0], B[0]) ? 2 : 0;
  }
  /* El jugador de la lista que corresponde, o null si no está o si hay dos posibles. eq = equipo, para desempatar (y para descartar homónimos) */
  function elegir(nombre, lista, { n = x => x.n, eq = null, de = null, solo = true } = {}) {
    let L = lista || []; if (eq && de) { const m = L.filter(x => de(x, eq)); if (m.length) L = m; }
    const P = L.map(x => [persona(nombre, n(x)), x]);
    for (const k of [3, 2]) { const c = P.filter(x => x[0] === k); if (c.length) return c.length === 1 ? c[0][1] : null; }
    if (!solo) return null;
    const c = P.filter(x => x[0] === 1); if (c.length !== 1) return null;
    const s = [partes(nombre), partes(n(c[0][1]))].find(x => x.length === 1);
    return COMUNES.has(s[0]) && !(eq && de) ? null : c[0][1];
  }

  /* ---------- Equipos ---------- */
  const E_RUIDO = new Set("fc cf sc ac as sv fk sk bk nk if cd ud rc rcd sd ca ssc afc cfc club calcio de the and la el los del futbol football vfb vfl tsg kv us ss ssv fsv rb".split(" "));
  // Palabras que comparten muchos equipos: suman, pero solas no alcanzan ("Manchester", "City", "Real"…)
  const E_GEN = new Set("united city town real athletic atletico deportivo sporting racing union sport borussia dynamo dinamo olympique royal wanderers rovers county albion hotspur madrid manchester sheffield bristol milan milano sevilla barcelona glasgow lisboa lisbon istanbul london buenos aires independiente estudiantes central west north south saint san santa sociedad inter internacional international hellas new old nottingham berlin bucuresti bucharest zagreb moscow moscu belgrade beograd praha prague athens sofia tucuman cordoba plata rosario".split(" "));
  const E_ALIAS = { "paris fc": "pfcparis", "estudiantes de la plata": "estudiantes", "estudiantes la plata": "estudiantes", "estudiantes plata": "estudiantes", "independiente avellaneda": "independiente", "racing club avellaneda": "racing", "racing avellaneda": "racing", "gimnasia plata": "gimnasia", "man utd": "manchester united", "man united": "manchester united", "manchester utd": "manchester united", "man city": "manchester city", spurs: "tottenham hotspur", tottenham: "tottenham hotspur", wolves: "wolverhampton wanderers", wolverhampton: "wolverhampton wanderers", "nottm forest": "nottingham forest", "nott m forest": "nottingham forest", "nottingham": "nottingham forest", psg: "paris saint germain", "paris sg": "paris saint germain", "paris st germain": "paris saint germain",
    inter: "internazionale", "inter milan": "internazionale", "internazionale milano": "internazionale", "inter milano": "internazionale", "ac milan": "milan", "atl madrid": "atletico madrid", atleti: "atletico madrid", "atletico de madrid": "atletico madrid", "sheffield utd": "sheffield united", "sheff utd": "sheffield united", "sheffield wed": "sheffield wednesday", "sheff wed": "sheffield wednesday", qpr: "queens park rangers", "west brom": "west bromwich albion", "west ham utd": "west ham united", "west ham": "west ham united",
    brighton: "brighton hove albion", leeds: "leeds united", newcastle: "newcastle united", "newcastle utd": "newcastle united", leicester: "leicester city", norwich: "norwich city", betis: "real betis", "real betis balompie": "real betis", bilbao: "athletic club", "athletic bilbao": "athletic club", athletic: "athletic club", "bayern munchen": "bayern munich", bayern: "bayern munich", leverkusen: "bayer leverkusen", "bayer 04 leverkusen": "bayer leverkusen", gladbach: "borussia monchengladbach", "m gladbach": "borussia monchengladbach", dortmund: "borussia dortmund", "sporting cp": "sporting", "sporting lisbon": "sporting", "sporting lisboa": "sporting", "sporting clube de portugal": "sporting", "hellas verona": "verona", "ind rivadavia": "independiente rivadavia", "olympique marseille": "marseille", "olympique de marseille": "marseille", "olympique lyonnais": "lyon", "olympique lyon": "lyon", "stade rennais": "rennes" };
  const eqNorm = n => { const x = norm(n), sin = x.split(" ").filter(w => !E_RUIDO.has(w) && !/^\d+$/.test(w)).join(" "); return E_ALIAS[x] || E_ALIAS[sin] || sin || x; };
  const eqTok = n => eqNorm(n).split(" ").filter(w => w.length > 1);
  const eqIgual = (x, y) => x === y || (x.length >= 5 && y.length >= 5 && (x.startsWith(y) || y.startsWith(x))) || (x.length >= 6 && y.length >= 6 && casi(x, y));
  /* 3 = mismo nombre · 2 = uno está entero dentro del otro · 1 = comparten una palabra propia y nada los distingue · 0 = distintos.
     Manchester City / United, los dos Sheffield, los dos Bristol y Real / Atlético Madrid dan 0. */
  function equipo(a, b) {
    const x = eqNorm(a), y = eqNorm(b); if (!x || !y) return 0; if (x === y) return 3;
    const A = eqTok(a), B = eqTok(b); if (!A.length || !B.length) return 0;
    const co = A.filter(t => B.some(u => eqIgual(t, u))), sa = A.filter(t => !B.some(u => eqIgual(t, u))), sb = B.filter(t => !A.some(u => eqIgual(t, u)));
    if (!co.length) return 0;
    const propia = co.some(t => !E_GEN.has(t));
    if (!sa.length || !sb.length) return propia ? 2 : 0; // "Real" o "City" a secas no dicen qué equipo es
    const flojas = l => l.every(t => t.length <= 3 || E_GEN.has(t));
    return propia && (flojas(sa) || flojas(sb)) ? 1 : 0;
  }
  // ¿El partido (local, visita) es este? Devuelve el puntaje más bajo de los dos equipos: uno que no coincide lo descarta
  const partido = (a, b) => Math.min(equipo(a[0], b[0]), equipo(a[1], b[1]));

  // Partido que no se jugó a su hora ("cancelado", "postergado" o "suspendido"); "" si es otra cosa. Cada fuente lo nombra distinto
  const noSeJuega = e => { const t = String(e || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return /cancel|anulad|abandon/.test(t) ? "cancelado" : /posterg|aplaz|postpon|reprogram|delay/.test(t) ? "postergado" : /suspend|interrump|interrupt/.test(t) ? "suspendido" : ""; };

  /* ---------- Cerrar patas ---------- */
  // "g" salió · "p" no salió · "d" devuelta (cayó justo en una línea entera) · "" sin dato
  const linea = (v, l, u) => v == null || isNaN(v) || l == null ? "" : +v === +l ? "d" : (u ? v < l : v > l) ? "g" : "p";
  /* Cuota del ticket sin las patas anuladas. c = null: falta la cuota de alguna que queda, así que no se sabe (nunca se usa la completa).
     n = cuántas se anularon · todas = se devuelve entero · est = es una cuenta, la casa puede pagar otra cosa */
  function cuotaSin(cuota, patas, { anul = p => p.nulo || p.anul, cu = p => p.cuota } = {}) {
    if (!(cuota > 0)) return { c: null, n: 0 };
    const P = patas || [], n = P.filter(anul).length; if (!n) return { c: +cuota, n: 0 };
    const Q = P.filter((p, k) => !anul(p, k)); if (!Q.length) return { c: 1, n, todas: 1 };
    if (Q.some(p => !(+cu(p) > 1))) { const A = P.filter(anul); // sé cuánto pagaban las anuladas: las saco de la cuota armada
      return A.every(p => +cu(p) > 1) ? { c: Math.max(1, cuota / A.reduce((a, p) => a * +cu(p), 1)), n, est: 1 } : { c: null, n }; }
    return { c: Math.min(+cuota, Q.reduce((a, p) => a * +cu(p), 1)), n, est: 1 };
  }
  /* Lo que paga un ticket ganado: { v: plata, falta: 1 si hay patas anuladas y no sé cuánto recalculó la casa }.
     Si lo cargaste (cobro), manda eso. Si falta, v es lo apostado: el balance nunca se infla con la cuota completa. */
  function premio(t, op) {
    const m = +t.monto || 0; if (+t.cobro > 0) return { v: +t.cobro, falta: 0, n: 0 };
    const x = cuotaSin(+t.cuota, t.patas, op);
    if (!x.n) return { v: +t.pot > 0 && m && Math.abs(t.pot / (m * t.cuota) - 1) < .01 ? +t.pot : m * (+t.cuota || 0), falta: 0, n: 0 };
    return x.c == null ? { v: m, falta: 1, n: x.n } : { v: m * x.c, falta: 0, n: x.n, c: x.c, est: x.est, todas: x.todas };
  }
  /* La casa paga un Crear Apuesta por debajo de las sueltas multiplicadas, y más abajo cuantas más patas hay del mismo partido.
     Medido con cuotas reales de bet365: 3 del mismo partido 0,77; 2+2 de dos partidos 0,90. k = clave del partido de cada pata */
  const tope = (patas, k) => { const n = {}; for (const p of patas || []) { const x = k(p); n[x] = (n[x] || 0) + 1; } return Object.values(n).reduce((a, v) => a * (v === 1 ? 1 : v === 2 ? 0.95 : v === 3 ? 0.8 : 0.7), 1); };

  /* ---------- Pedidos ----------
     Tiempo límite siempre; reintenta si se cortó, si el servidor falló (5xx) o si pidió esperar (429, respetando Retry-After). */
  async function pedir(url, op = {}) {
    const { ms = 15000, intentos = 3, espera = 1200, tope: maxEspera = 60000, ...f } = op; let ult = null;
    const quien = String(url).split("?")[0].replace(/^https?:\/\//, "").slice(0, 80); // sin parámetros: ahí van las claves
    for (let i = 0; i < intentos; i++) {
      const c = new AbortController(), t = setTimeout(() => c.abort(), ms); let r = null;
      try { r = await fetch(url, { ...f, signal: c.signal }); } catch (e) { ult = new Error(quien + ": " + (e.name === "AbortError" ? "no contestó en " + Math.round(ms / 1000) + " s" : e.message)); } finally { clearTimeout(t); }
      if (r) { if (r.ok || !(r.status === 429 || r.status >= 500)) return r; ult = Object.assign(new Error(quien + ": HTTP " + r.status), { status: r.status }); if (i === intentos - 1) return r; }
      if (i < intentos - 1) { const ra = r && r.headers && +r.headers.get("retry-after"); await new Promise(ok => setTimeout(ok, Math.min(maxEspera, ra > 0 ? ra * 1000 : espera * 2 ** i))); }
    }
    throw ult;
  }
  const pedirJson = async (url, op) => { const r = await pedir(url, op); if (!r.ok) throw Object.assign(new Error(String(url).split("?")[0] + ": HTTP " + r.status), { status: r.status }); return r.json(); };

  // Escudo que no carga: se saca (antes cada imagen traía su propio código; la política de seguridad no deja código suelto en la página)
  if (G.document && G.document.addEventListener) G.document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && !t.onerror) t.remove(); }, true);
  /* Token de GitHub: solo los de permiso acotado. Uno clásico (ghp_) abre todos tus repos; si se filtra, se llevan todo */
  const tokenOk = t => /^github_pat_\w{20,}$/.test(String(t || "").trim());

  /* ---------- Lo que comparten las dos pantallas ---------- */
  // Una cuota se escribe siempre igual: coma y dos decimales
  const cuotaTxt = (x, vacio = "—") => +x > 0 ? (+x).toFixed(2).replace(".", ",") : vacio;
  // Jornada de apuestas: el día cambia a las 6 de la mañana
  const jornada = t => new Date((t == null ? Date.now() : t) - 9 * 36e5).toISOString().slice(0, 10);
  // Filtros que se acuerdan solo por hoy: al día siguiente arrancan limpios
  const filtros = k => { const lee = () => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return anota("filtros", e), null; } };
    return { lee: () => { const x = lee(); return x && x.f === jornada() ? x.v : {}; }, pone: v => { try { localStorage.setItem(k, JSON.stringify({ f: jornada(), v })); } catch (e) { anota("filtros", e); } } }; };
  // Aviso de abajo con un botón: "Ticket borrado · Deshacer". Uno a la vez, se va solo
  let avisoT = 0;
  function aviso(txt, boton, hacer, ms = 6000) { const D = G.document; if (!D) return; const v = D.querySelector(".aviso-u"); if (v) v.remove(); clearTimeout(avisoT);
    const d = D.createElement("div"); d.className = "aviso-u"; d.setAttribute("role", "status"); const s = D.createElement("span"); s.textContent = txt; d.append(s);
    if (boton) { const b = D.createElement("button"); b.type = "button"; b.textContent = boton; b.onclick = () => { clearTimeout(avisoT); d.remove(); hacer(); }; d.append(b); }
    D.body.append(d); avisoT = setTimeout(() => d.remove(), ms); }
  // El fondo se mueve mientras usás la app; a los 10 segundos sin tocar se queda quieto
  function fondoQuieto() { const D = G.document; if (!D || !D.documentElement) return; const R = D.documentElement; let t = 0; const vive = () => { if (R.classList.contains("quieto")) R.classList.remove("quieto"); clearTimeout(t); t = setTimeout(() => R.classList.add("quieto"), 10000); };
    ["pointerdown", "scroll", "keydown"].forEach(e => G.addEventListener(e, vive, { passive: true, capture: true })); vive(); }

  /* ---------- Ofertas de cash out (las dos apps) ----------
     Cada oferta = { t: hora, v: lo que ofrecen, p: premio, ch: chance calculada en ese momento, g/tot: patas cumplidas, pj: minuto de cada partido pendiente, cap: 1 si salió de una captura }.
     ch falta cuando no se pudo calcular: nunca se inventa. En fútbol el monto se guarda como "of" (así está desde siempre). */
  const montoOf = o => +(o.v != null ? o.v : o.of) || 0;
  const unirOf = (a, b) => { const m = {}; for (const o of [...(a || []), ...(b || [])]) m[o.t] = { ...m[o.t], ...o }; return Object.values(m).sort((x, y) => x.t - y.t).slice(-30); };
  // Suma una oferta; null si no es válida o si es la misma de hace menos de 5 minutos
  function sumaOf(L, o) { const v = montoOf(o), u = (L || [])[(L || []).length - 1]; if (!(v > 0) || (o.p > 0 && v > o.p * 1.05) || (u && montoOf(u) === v && Math.abs(o.t - u.t) < 5 * 60000)) return null;
    const x = {}; for (const k in o) if (o[k] != null && !(typeof o[k] === "number" && !isFinite(o[k]))) x[k] = o[k]; return unirOf(L, [x]); }
  // Minuto de juego que muestra una captura: "Q3 04:19" → 31,7 (NBA) · "38'" o "45+2" → 38 y 47 (fútbol)
  function minCaptura(txt, nba) { const s = String(txt || ""); if (!s) return null; if (/descanso|entretiempo|half|\bHT\b/i.test(s)) return nba ? 24 : 45;
    if (nba) { const q = s.match(/([1-4])\s*(?:Q|C|º|°|er|do|to|nd|rd|st|th)|(?:Q|C|cuarto)\s*([1-4])/i), r = s.match(/(\d{1,2}):(\d\d)/); return q && r && +r[1] <= 12 ? (+(q[1] || q[2])) * 12 - r[1] - r[2] / 60 : null; }
    const m = s.match(/(\d{1,3})(?:\s*'?\s*\+\s*(\d{1,2}))?/); return m ? +m[1] + (+m[2] || 0) : null; }
  // ¿La captura es de ahora? Sin reloj vale solo si nada empezó; con reloj, si algún partido está a menos de 4 minutos de eso
  const esDeAhora = (min, pj) => { const V = (pj || []).filter(x => x > 0); return min == null ? !V.length : V.some(x => Math.abs(x - min) <= 4); };
  /* Qué pasó con las ofertas. T = [{ of, cash: lo cobrado o null, sal: 1 salía · 0 no · null sin terminar, pr: premio }] */
  function balanceOf(T) { const B = { n: 0, tk: 0, ac: { n: 0, co: 0, si: 0 }, re: { n: 0, mej: 0, co: 0 }, cal: { n: 0, of: 0, ch: 0, sal: 0 } };
    for (const t of T) { const L = t.of || []; if (!L.length) continue; B.tk++; B.n += L.length; if (t.sal == null) continue; const si = t.sal ? +t.pr || 0 : 0;
      if (t.cash != null) { B.ac.n++; B.ac.co += +t.cash; B.ac.si += si; } else { B.re.n++; B.re.mej += Math.max(...L.map(montoOf)); B.re.co += si; }
      const o = [...L].reverse().find(o => o.ch != null && o.p > 0); if (o) { B.cal.n++; B.cal.of += montoOf(o) / o.p; B.cal.ch += o.ch; B.cal.sal += t.sal; } } return B; }
  function balanceTxt(B) { if (!B.n) return "Cuando la casa te ofrezca cerrar, mandá la captura del ticket o escribí el monto. Acá vas a ver si te convenía."; const $ = x => "$" + Math.round(x).toLocaleString("es-AR"), c = B.cal, pc = x => Math.round(100 * x / c.n) + "%";
    return [B.n + (B.n === 1 ? " oferta anotada" : " ofertas anotadas") + " en " + B.tk + (B.tk === 1 ? " ticket." : " tickets."),
      B.ac.n ? "Cerraste " + B.ac.n + ": cobraste <b>" + $(B.ac.co) + "</b> y dejándolos eran <b>" + $(B.ac.si) + "</b>." : "", B.re.n ? "No cerraste " + B.re.n + ": la mejor oferta de cada uno sumaba <b>" + $(B.re.mej) + "</b> y terminaron dando <b>" + $(B.re.co) + "</b>." : "",
      c.n ? "La casa pagaba como si salieran el " + pc(c.of) + ", la app calculaba " + pc(c.ch) + " y salieron " + pc(c.sal) + "." + (c.n < 20 ? " Con " + c.n + " todavía es poco para sacar conclusiones." : "") : ""].filter(Boolean).join(" "); }

  G.COMUN = { unirOf, sumaOf, minCaptura, esDeAhora, balanceOf, balanceTxt, cuotaTxt, jornada, filtros, aviso, fondoQuieto, tokenOk, fallas, anota, norm, persona, elegir, equipo, eqNorm, partido, noSeJuega, linea, cuotaSin, premio, tope, pedir, pedirJson };
})(typeof window !== "undefined" ? window : globalThis);
