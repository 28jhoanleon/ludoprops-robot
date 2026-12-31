/* Mis tickets (foto → patas → seguimiento) e Ideas en vivo */
(function () {
  const A = () => window.APP, COMUN = window.COMUN;
  const $ = id => document.getElementById(id);
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  let LLENO = 0; // el celular se quedó sin lugar: lo aviso en la pantalla (antes los tickets dejaban de guardarse en silencio)
  const lsw = (k, v) => { const x = JSON.stringify(v); try { localStorage.setItem(k, x); if (k == "tickets") LLENO = 0; } catch (e) {
    for (const b of ["audit", "rend", "vivo", "jug"]) try { localStorage.removeItem(b); } catch (y) { COMUN.anota("lsw", y) } // copias que se vuelven a bajar solas
    try { localStorage.setItem(k, x); if (k == "tickets") LLENO = 0; } catch (y) { if (k == "tickets") LLENO = 1; } } };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const coma = x => String(x).replace(".", ","), cuo = COMUN.cuotaTxt;
  /* "1.999,97" "1999,97" "1999.97" "20.000" "20000" "$ 7.500,00" → número */
  const plata = v => { let x = String(v == null ? "" : v).replace(/[$\s]/g, ""); if (!x) return null;
    if (x.includes(",")) x = x.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, "");
    const n = parseFloat(x); return isNaN(n) ? null : n; };

  const MERC = [["pts", "Puntos"], ["reb", "Rebotes"], ["ast", "Asistencias"], ["pra", "Pts + Reb + Ast"], ["pa", "Pts + Ast"], ["pr", "Pts + Reb"], ["ra", "Reb + Ast"],
    ["fg3m", "Triples convertidos"], ["fg3a", "Triples intentados"], ["ftm", "Tiros libres convertidos"], ["fta", "Tiros libres intentados"], ["fgm", "Tiros de campo convertidos"],
    ["fga", "Tiros de campo intentados"], ["stl", "Robos"], ["blk", "Tapas"], ["tov", "Pérdidas"], ["pf", "Faltas"], ["dd", "Doble-doble"], ["td", "Triple-doble"],
    ["1q_pts", "1º cuarto: puntos"], ["1q_reb", "1º cuarto: rebotes"], ["1q_ast", "1º cuarto: asistencias"], ["fg2m", "Dobles convertidos"], ["fg2a", "Dobles intentados"],
    ["sb", "Robos + Tapas"], ["pb", "Pts + Tapas"], ["prb", "Pts + Reb + Tapas"],
    ["eq_pts", "Equipo: puntos"], ["eq_reb", "Equipo: rebotes"], ["eq_ast", "Equipo: asistencias"], ["eq_fg3m", "Equipo: triples"], ["eq_hcp", "Equipo: hándicap"], ["otro", "Otro (lo marcás vos)"]];
  const MN = Object.fromEntries(MERC);

  /* ---------- Lectura del texto del ticket ---------- */
  // Mercado: castellano e inglés (Betano, bet365, Stake…), también 1º cuarto ("1° cuarto", "Primer Cuarto", "First Quarter")
  function mercado(s) {
    const t = norm(s).replace(/[“”"*?º°']/g, " ").replace(/\s+/g, " ");
    const q = /(\b1 ?(er|o|st)? ?(cuarto|quarter)\b|primer cuarto|first quarter|\b1q\b|\bq1\b)/.test(t) ? "1q_" : "";
    if (/triple[- ]?doble|triple[- ]?double/.test(t)) return "td";
    if (/doble[- ]?doble|double[- ]?double/.test(t)) return "dd";
    const TR = /tres puntos|triples?\b|3 puntos|\b3pt|\b3 ?pm\b|de tres|three|3-point|3 point/;
    let m = null;
    if (new RegExp("(" + TR.source + ").*(intentad|attempt)|(intentad|attempt).*(" + TR.source + ")").test(t)) m = "fg3a";
    else if (TR.test(t)) m = "fg3m";
    else if (/(tiros libres|free throws?).*(intentad|attempt)|(intentad|attempt).*(tiros libres|free throw)/.test(t)) m = "fta";
    else if (/tiros libres|free throws?/.test(t)) m = "ftm";
    else if (/(tiros de campo|field goals?).*(intentad|attempt)/.test(t)) m = "fga";
    else if (/tiros de campo|field goals?/.test(t)) m = "fgm";
    else {
      const P = /\bpuntos?\b|\bpts?\b|\bpoints?\b/.test(t), Rb = /\brebotes?\b|\breb(s|ounds?)?\b|\brehotes\b/.test(t), As = /\basistencias?\b|\bast(s)?\b|\bassists?\b/.test(t);
      if (/\bpra\b|p ?\+ ?r ?\+ ?a\b/.test(t) || (P && Rb && As)) m = "pra";
      else if (P && As) m = "pa";
      else if (P && Rb) m = "pr";
      else if (Rb && As) m = "ra";
      else if (/perdidas?|turnovers?/.test(t)) m = "tov";
      else if (/robos?\b|steals?/.test(t)) m = "stl";
      else if (/tapon|tapas|bloqueos?|blocks?/.test(t)) m = "blk";
      else if (/faltas|fouls?/.test(t)) m = "pf";
      else if (Rb) m = "reb";
      else if (As) m = "ast";
      else if (P) m = "pts";
    }
    if (!m) return null;
    return q && /^(pts|reb|ast)$/.test(m) ? q + m : m;
  }
  // Línea: "Más de 9.5" / "Sobre 2.5" / "Over 1.5" / "5+" (también lo que el OCR confunde: "Bs" = "8+") · "Menos de" / "Under" = under
  function umbral(s) {
    const t = norm(s);
    let r = t.match(/(menos de|under|bajo)\s*(\d{1,2})\s*[.,]\s*5/); if (r) return { l: +r[2] + 0.5, u: 1 };
    r = t.match(/(mas de|sobre|over|encima de)\s*(\d{1,2})\s*[.,]\s*5/); if (r) return { l: +r[2] + 0.5 };
    r = t.match(/(?:^|[^\d.,])(\d{1,2})\s*\+/); if (r && +r[1] > 0) return { l: +r[1] - 0.5 };
    r = String(s).trim().match(/^([0-9BSOIl]{1,2})\s*[+s±t]$/); if (r) { const v = +r[1].replace(/B/g, "8").replace(/S/g, "5").replace(/O/g, "0").replace(/[Il]/g, "1"); if (v > 0 && v < 60) return { l: v - 0.5, ocr: 1 }; }
    if (/^\s*(si|sí|yes)\s*$/.test(t)) return { l: 0.5 };
    return null;
  }
  function nombres() {
    const st = A().st(), set = {};
    (st.data || []).forEach(p => { if (p.n) set[p.n] = p.eq; });
    Object.keys((st.JUG && st.JUG.j) || {}).forEach(n => { if (!set[n]) set[n] = st.JUG.j[n]; });
    ((st.LIVE && st.LIVE.games) || []).forEach(g => (g.tablas || []).forEach(tb => (tb.rows || []).forEach(r => {
      const n = String(r[0] || "").replace(/\s+(PG|SG|SF|PF|C|G|F)$/, "").trim(); if (n && !set[n]) set[n] = "";
    })));
    return Object.keys(set).sort((a, b) => b.length - a.length);
  }
  // Nombres de equipos ("Washington Wizards", "WAS Wizards", "Wizards") afuera antes de buscar jugadores: si no, "Washington" = P.J. Washington
  let EQRX = null;
  function sinEquipos(x) {
    if (!EQRX) { const st = A().st(), E = (st.JUG && st.JUG.eq) || {}, w = new Set(["trail blazers", "blazers", "76ers", "sixers"]);
      Object.values(E).forEach(a => a.forEach(v => { if (v && v.split(" ").length >= 2) w.add(norm(v)); }));
      Object.values(E).forEach(a => { const nick = norm(a[2] || ""); if (nick) w.add(nick); });
      EQRX = w.size > 3 ? new RegExp("(\\b[a-z]{2,4} )?\\b(" + [...w].sort((a, b) => b.length - a.length).map(v => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "g") : /$^/; }
    return x.replace(EQRX, " ");
  }
  const limpia = x => " " + sinEquipos(norm(x).replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ")).replace(/\s+/g, " ").trim() + " ";
  let MEMO = new Map(); const KN = new Map(), kn = n => { let v = KN.get(n); if (v == null) { v = norm(n).replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim(); KN.set(n, v); } return v; };
  function encuentra(linea, N) { const k0 = linea; if (MEMO.has(k0)) return MEMO.get(k0); const r = encuentra0(linea, N); MEMO.set(k0, r); return r; }
  function encuentra0(linea, N) {
    const t = limpia(linea); if (t.trim().length < 4) return null;
    for (const n of N) { const k = kn(n); if (k && t.indexOf(" " + k + " ") >= 0) return n; }
    for (const n of N) {
      const w = kn(n).replace(/[^a-z' ]/g, " ").split(/\s+/).filter(x => x && !/^(jr|sr|ii|iii|iv)$/.test(x));
      if (w.length < 2) continue; const ape = w[w.length - 1], nom = w.slice(0, -1).join(" ");
      if (ape.length < 5 || t.indexOf(" " + ape + " ") < 0) continue;
      const ini = nom.replace(/ /g, "");
      if (ini.length >= 3 ? t.indexOf(" " + ini.slice(0, 3)) >= 0 : new RegExp(" " + w[0][0] + " ?\\.? ?" + (w[1] && w[1] != ape ? w[1][0] : "") + " ?\\.? ?" + ape + " ").test(t)) return n;
    }
    // Tolerante a errores del OCR ("Saddig Bey" = Saddiq Bey): una letra de diferencia (dos en nombres largos)
    const pal = t.trim().split(" ");
    for (const n of N) { const k = kn(n), nw = k.split(" ").length; if (k.length < 8) continue;
      for (let a = 0; a + nw <= pal.length; a++) { if (pal[a][0] != k[0]) continue; const v = pal.slice(a, a + nw).join(" "); if (Math.abs(v.length - k.length) <= 2 && lev(v, k) <= (k.length >= 13 ? 2 : 1)) return n; } }
    return null;
  }
  function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] == b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
  const montos = x => [...String(x).matchAll(/\$\s?(\d[\d. ]*(?:,\d{1,2})?)/g)].map(r => +r[1].replace(/[. ]/g, "").replace(",", "."));
  function leerTicket(texto) {
    EQRX = null; MEMO = new Map();
    const L = texto.split(/\n/).map(x => x.trim()).filter(Boolean), N = nombres(), patas = [], vistos = {};
    const esN = x => !!(x && encuentra(x, N));
    for (let i = 0; i < L.length; i++) {
      let n = encuentra(L[i], N), junto = false;
      if (!n && L[i + 1] && !esN(L[i + 1])) { n = encuentra(L[i] + " " + L[i + 1], N); junto = !!n; }
      if (!n) continue;
      const mismo = junto ? L[i] + " " + L[i + 1] : L[i], sig = L[i + (junto ? 2 : 1)];
      const sinNom = x => x.replace(new RegExp(norm(n).split(" ").pop().replace(/[^a-z]/g, ""), "i"), "");
      const mismoM = mismo + (sig && !esN(sig) && umbral(sig) == null && !/\d{1,2}[.,]\d{2}/.test(sig) ? " " + sig : "");
      let m = mercado(sinNom(mismoM)), U = umbral(mismo);
      // Arriba (Betano/Stake: "Más de 9.5" o "5+" y el mercado van antes del nombre) o abajo
      for (const j of [i - 1, i - 2, i + (junto ? 2 : 1)]) { if (m || !L[j] || esN(L[j])) continue; m = mercado(L[j]); }
      const abajo = i + (junto ? 2 : 1), arriba = [];
      for (const j of [i - 1, i - 2, i - 3]) { if (!L[j] || esN(L[j])) break; arriba.push(j); }
      for (const j of (/[-–]\s*$/.test(mismo) ? [abajo, ...arriba] : [...arriba, abajo])) { if (U || !L[j] || (j == abajo && esN(L[j]))) continue; U = umbral(L[j]); }
      // el 1º cuarto a veces está en la línea de abajo ("1° cuarto - Rebotes")
      if (m && !/^1q_/.test(m) && /^(pts|reb|ast)$/.test(m) && sig && !esN(sig) && /^1q_/.test(mercado(sig) || "")) m = "1q_" + m;
      if ((m == "dd" || m == "td") && !U) U = { l: 0.5 };
      if (!m && !U) { if (junto) i++; continue; } // nombre suelto (tablas, encabezados): no es una pata
      const l = U ? U.l : null, k = n + "|" + m + "|" + l; if (vistos[k]) continue; vistos[k] = 1;
      patas.push(Object.assign({ n, pk: m || "pts", l: l == null ? 9.5 : l }, U && U.u ? { u: 1 } : {}, !m || l == null || (U && U.ocr) ? { dudosa: true } : {}));
      if (junto) i++;
    }
    const tx = norm(texto);
    const casa = /betsson|nro\.? de cupon|cuotas totales|pago potencial|combi ?[x×] ?\d/.test(tx) ? "Betsson" : /betano|bet builder|creador de apuestas/.test(tx) ? "Betano" : /stake|same game multi|multi apuesta del mismo/.test(tx) ? "Stake" : /bet ?365|crear apuesta|apuesta realizada|reutilizar|cerrar apuesta|realizar apuesta|mostrar opciones|aprecod/.test(tx) ? "bet365" : "Otra";
    // Plata: monto apostado y ganancia (castellano / inglés). Nunca el saldo de la cuenta.
    let monto = null, gan = null;
    const RG = /ganancias? potencial|pago potencial|ganancia|retorno|cobro|\bpago\b|payout|potential (win|return)|to return|returns?/, RA = /^apuesta\b|apuesta total|realizar apuesta|importe|monto|\bstake\b(?!\.)|wager|^bet\b/;
    L.forEach((x, i) => { const t = norm(x); if (/saldo|balance|bono/.test(t) || /stake\.bet|\.ar\b/.test(t)) return;
      const aqui = montos(x), sig = montos(L[i + 1] || ""), v2 = aqui.length >= 2 ? aqui : sig;
      if (RA.test(t) && RG.test(t)) { if (v2.length >= 2) { monto = v2[0]; gan = v2[v2.length - 1]; } return; }
      if (RG.test(t)) { const v = aqui.length ? aqui : sig; if (v.length) gan = v[v.length - 1]; return; }
      if (RA.test(t)) { const v = aqui.length ? aqui : sig; if (v.length) monto = v[0]; } });
    if (!monto) monto = null; if (!gan) gan = null;
    if (monto && gan && gan <= monto) gan = null;
    let cuota = monto && gan ? +(gan / monto).toFixed(2) : null;
    if (!cuota) { const sub = [];
      for (const x of L) { const t = norm(x), r = x.match(/(\d{1,4}[.,]\d{2})\s*$/); if (!r) continue; const v = +r[1].replace(",", ".");
        if (/combinada|^doble|^triple|multi|parlay|same game|leg/.test(t)) { if (/mismo partido|same game/.test(t) && !/^\d+ ?leg/.test(t)) sub.push(v); else { cuota = v; break; } }
        else if (/crear apuesta|bet builder|creador/.test(t)) sub.push(v); }
      if (!cuota) for (const x of L) { const r = x.match(/(\d{1,4}[.,]\d{2})\s*(importe)?\s*$/i); if (r && (/@|importe|\bvs\b| - /i.test(x) || /^x\s/i.test(x)) && !/\$/.test(x)) { cuota = +r[1].replace(",", "."); break; } }
      if (!cuota && sub.length) cuota = +sub.reduce((a, b) => a * b, 1).toFixed(2); }
    return { casa, cuota, monto, patas };
  }

  /* ---------- OCR en el celular ---------- */
  let tess = null;
  function cargarTess() {
    if (tess) return tess;
    tess = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"; s.integrity = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F"; s.crossOrigin = "anonymous"; s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; no(new Error("no pude bajar el lector de texto")); }; document.head.appendChild(s); });
    return tess;
  }
  // Dos formas de preparar la foto: A (blanco y negro fuerte) y B (contraste suave, más grande). Si A deja dudas, pruebo B y me quedo con la mejor.
  function prepara(file, modo) {
    return new Promise((ok, no) => { const img = new Image(); img.onload = () => {
      const k = modo == "B" ? Math.min(3, Math.max(1.5, 2000 / img.width)) : Math.min(3, Math.max(1, 1600 / img.width)), c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      let sum = 0; const G = new Uint8ClampedArray(a.length / 4); for (let i = 0, j = 0; i < a.length; i += 4, j++) { G[j] = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; sum += G[j]; }
      const osc = sum / G.length < 128; if (osc) for (let j = 0; j < G.length; j++) G[j] = 255 - G[j];
      let lo = 0, hi = 255; if (modo == "B") { const h = new Uint32Array(256); G.forEach(v => h[v]++); let c1 = 0; const cut = G.length * .01; while (lo < 255 && (c1 += h[lo]) < cut) lo++; c1 = 0; while (hi > 0 && (c1 += h[hi]) < cut) hi--; if (hi <= lo) { lo = 0; hi = 255; } }
      for (let i = 0, j = 0; i < a.length; i += 4, j++) { let g = G[j]; if (modo == "B") g = Math.max(0, Math.min(255, (g - lo) * 255 / (hi - lo))); else g = g < 150 ? Math.max(0, g - 60) : 255; a[i] = a[i + 1] = a[i + 2] = g; }
      x.putImageData(d, 0, 0); URL.revokeObjectURL(img.src); ok(c); }; img.onerror = () => no(new Error("no pude abrir la imagen")); img.src = URL.createObjectURL(file); });
  }
  const puntaje = r => r.patas.filter(p => !p.dudosa).length * 2 - r.patas.filter(p => p.dudosa).length + (r.cuota ? 1 : 0) + (r.monto ? 1 : 0);
  /* Varias fotos: cada una se lee sola. Si tienen cuotas distintas son tickets distintos; si una no tiene cuota (o es la misma), es la continuación del anterior */
  let COLA = [];
  async function ocrVarios(files, msg) {
    if (files.length == 1) return [await ocr(files, msg)];
    const R = []; for (let i = 0; i < files.length; i++) { const r = await ocr([files[i]], t => msg("(" + (i + 1) + "/" + files.length + ") " + t)); R.push(r); }
    const G = []; for (const r of R) { const u = G[G.length - 1];
      const sigue = u && (!r.cuota || !u.cuota || Math.abs(r.cuota / u.cuota - 1) < .02) && !(u.monto && r.monto);
      if (!sigue) { G.push(r); continue; }
      r.patas.forEach(p => { if (!u.patas.some(q => q.n == p.n && q.pk == p.pk && q.l == p.l)) u.patas.push(p); }); u.cuota = u.cuota || r.cuota; u.monto = u.monto || r.monto; if (u.casa == "Otra") u.casa = r.casa; }
    return G.filter(g => g.patas.length || G.length == 1);
  }
  async function ocr(files, msg) {
    const T = await cargarTess(), pasada = async modo => { let texto = ""; for (let i = 0; i < files.length; i++) {
      msg("📸 " + (modo == "B" ? "Releo con más detalle" : "Leyendo") + " imagen " + (i + 1) + " de " + files.length + "…" + (modo == "A" && i == 0 ? " (la primera vez tarda un poco más)" : ""));
      const c = await prepara(files[i], modo); const r = await T.recognize(c, "spa+eng"); texto += "\n" + r.data.text; } return texto; };
    const tA = await pasada("A"), rA = leerTicket(tA);
    if (rA.patas.length && !rA.patas.some(p => p.dudosa) && rA.cuota) return rA;
    const tB = await pasada("B"), rB = leerTicket(tB), mejor = puntaje(rB) > puntaje(rA) ? rB : rA, otro = mejor == rA ? rB : rA;
    // Lo que falte en la mejor lectura lo completo con la otra (patas que una sola vio, cuota, monto)
    otro.patas.forEach(p => { if (!p.dudosa && !mejor.patas.some(q => q.n == p.n && q.pk == p.pk)) mejor.patas.push(p); });
    mejor.patas = mejor.patas.filter(p => !(p.dudosa && otro.patas.some(q => !q.dudosa && q.n == p.n) && mejor.patas.some(q => q !== p && !q.dudosa && q.n == p.n && q.pk == p.pk)));
    mejor.patas = mejor.patas.map(p => { if (!p.dudosa) return p; const q = otro.patas.find(q => !q.dudosa && q.n == p.n && (q.pk == p.pk || p.pk == "pts")); return q || p; });
    const vis = new Set(); mejor.patas = mejor.patas.filter(p => { const k = p.n + "|" + p.pk + "|" + p.l; if (vis.has(k)) return false; vis.add(k); return true; });
    mejor.cuota = mejor.cuota || otro.cuota; mejor.monto = mejor.monto || otro.monto; if (mejor.casa == "Otra") mejor.casa = otro.casa;
    return mejor;
  }

  /* ---------- Lectura con Claude (como en la app de fútbol): las capturas van al robot (nba-leer), Claude las lee y deja el resultado en el gist ---------- */
  let LECT = "";
  async function piezas(file) { // JPEG en gris que entre en un disparo de GitHub; las capturas muy largas se cortan en partes (con un poco de superposición)
    const bmp = await createImageBitmap(file), r = bmp.height / bmp.width, k = r > 2.4 ? Math.ceil(r / 1.8) : 1, out = [];
    for (let j = 0; j < k; j++) {
      const sh = Math.ceil(bmp.height / k), y0 = Math.max(0, j * sh - Math.round(sh * 0.08)), y1 = Math.min(bmp.height, (j + 1) * sh + Math.round(sh * 0.08)), hh = y1 - y0; let ok = null;
      for (const [W, q] of [[900, 0.6], [800, 0.58], [700, 0.55], [640, 0.5], [580, 0.45], [520, 0.4], [460, 0.36], [400, 0.32]]) {
        const w = Math.min(W, bmp.width), h = Math.round(hh * w / bmp.width), c = document.createElement("canvas"); c.width = w; c.height = h;
        const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, y0, bmp.width, hh, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h), px = d.data; for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; px[i] = px[i + 1] = px[i + 2] = l; } g.putImageData(d, 0, 0);
        const b64 = c.toDataURL("image/jpeg", q).split(",")[1]; if (b64.length < 56000) { ok = b64; break; } }
      if (!ok) throw new Error("La captura es demasiado larga: cortala en dos."); out.push(ok); }
    return out;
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
      el.sort((a, b) => a - b);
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
  /* Lectura a la vista: tu captura con los pasos y, al terminar, el ticket que quedó guardado */
  let LB = null, LBT = [], LBI = 0; const FOTO = {};
  const TILDE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  function lecbHtml() { if (!LB) return ""; const s = Math.round((Date.now() - LB.t0) / 1000), va = LB.e == "mando" || LB.e == "leo";
    if (!va) { const t = LB.tk && LB.tk[0], ot = LB.tk ? LB.tk.length - 1 : 0, mk = p => p.pk == "otro" ? p.txt || "" : p.pk == "eq_hcp" ? "hándicap " + hcTxt(p.l) : SN(p) ? MN[p.pk] : (p.u ? "menos de " + coma(p.l) : Math.floor(p.l) + 1 + "+") + " " + (MN[p.pk] || p.pk).toLowerCase();
      return '<div class="lecb fin ' + LB.e + '"><button class="lx" id="lecX" aria-label="Cerrar">✕</button><div class="lh"><span class="lo">' + (LB.e == "err" ? IC.ojo : TILDE) + '</span><span><b>' + (LB.e == "ok" ? "Guardado" : LB.e == "rep" ? "Ese ya lo tenías" : "No se pudo leer") + '</b><small>' + esc(LB.e == "ok" ? (ot > 0 ? "y " + ot + " más" : "Ya está en tus tickets") : LB.e == "rep" ? "No lo cargué dos veces" : LB.txt) + '</small></span></div>' +
        (t ? '<div class="lt"><div>' + casaTag(t.casa) + '<b class="cu">' + coma(+(+t.cuota).toFixed(2)) + '</b><span class="pg">$' + Math.round(t.monto).toLocaleString("es-AR") + ' a <b>$' + Math.round(premio(t)).toLocaleString("es-AR") + '</b></span></div>' + t.patas.slice(0, 5).map((p, i) => '<p style="--i:' + i + '"><b>' + esc(p.n) + '</b> ' + esc(mk(p)) + '</p>').join("") + (t.patas.length > 5 ? '<p style="--i:5">y ' + (t.patas.length - 5) + ' patas más</p>' : '') + '</div>' : '') + '</div>'; }
    const leo = LB.e == "leo", paso = (ok, on, tx) => '<li class="' + (ok ? "ok" : on ? "on" : "") + '"><i>' + (ok ? TILDE : "") + '</i>' + tx + '</li>';
    return '<div class="lecb"><span class="foto' + (LB.img ? "" : " sin") + '">' + (LB.img ? '<img src="' + LB.img + '" alt="Tu captura">' : '<s></s><s></s><s></s><s></s>') + '<em></em></span><div class="lp"><b>Leyendo tu ticket' + (LB.n > 1 ? " (" + LB.n + " capturas)" : "") + '</b><ul>' + paso(leo, !leo, "Mandar la captura") + paso(0, leo, 'Leer jugadores y cuotas<span id="lecS">' + (leo ? " · " + s + " s" : "") + '</span>') + paso(0, 0, "Guardarlo") + '</ul><span class="lb"><i id="lecP" style="width:' + lecPc() + '%"></i></span></div><label class="lo2" for="tkFile">Subir otro</label><small class="ln">Tarda unos 40 segundos. Podés salir, sigue sola.</small></div>'; }
  const cierraLB = () => { LB = null; LECT = ""; const m = $("tkMsg"); if (m) m.textContent = ""; pintaLB(); };
  const lecPc = () => !LB ? 0 : LB.e == "mando" ? 8 : Math.round(12 + 82 * (1 - Math.exp(-(Date.now() - LB.t0) / 26000)));
  function pintaLB() { const c = $("lecbC"); if (!c) return; c.innerHTML = lecbHtml(); c.parentNode.classList.toggle("lee", !!LB && (LB.e == "mando" || LB.e == "leo")); if ($("lecX")) $("lecX").onclick = cierraLB;
    clearInterval(LBI); if (LB && LB.e == "leo") LBI = setInterval(() => { if (!LB || LB.e != "leo") return clearInterval(LBI); const a = $("lecS"), b = $("lecP"); if (a) a.textContent = " · " + Math.round((Date.now() - LB.t0) / 1000) + " s"; if (b) b.style.width = lecPc() + "%"; }, 1000); }
  const lecEst = (e, x) => { LB = Object.assign(LB && (LB.e == "mando" || LB.e == "leo") ? LB : { t0: Date.now() }, { e }, x || {}); pintaLB(); if (e == "ok" || e == "rep") { const y = LB; setTimeout(() => { if (LB == y) cierraLB(); }, e == "ok" ? 9000 : 5000); } };
  const lecMsg = t => { LECT = t; const m = $("tkMsg"); if (m) m.textContent = t; const va = LB && (LB.e == "mando" || LB.e == "leo");
    if (/^✅/.test(t)) { if (va) lecEst("ok", { tk: LBT }); } else if (/ya lo tenías/.test(t)) { if (va) lecEst("rep"); } else if (/apenas termine/.test(t)) { /* queda en la fila */ } else if (/está leyendo/.test(t)) { if (!va || LB.e != "leo") { const L = ls("tkLec", null) || {}; lecEst("leo", { t0: L.t0 || Date.now(), n: L.n, img: FOTO[L.lote] || (va ? LB.img : "") }); } } else if (/^(🤖|🎬).*…/.test(t)) { if (!va) lecEst("mando"); } else if (/Claude leyó/.test(t)) { LB = null; pintaLB(); } else if (va) lecEst("err", { txt: t.replace(/^\W+/, "") }); };
  async function leerConClaude(files) {
    const tok = ls("ghTok", ""), par = await miPar(), lote = Math.random().toString(36).slice(2, 12);
    const foto = files.find(f => !esVideo(f)), ocup = !!ls("tkLec", null); FOTO[lote] = foto ? URL.createObjectURL(foto) : ""; if (!ocup) { LB = null; lecEst("mando", { img: FOTO[lote] }); } lecMsg("🤖 Preparando las capturas…"); const imgs = [], video = files.some(esVideo);
    for (const f of files) { if (!esVideo(f)) { imgs.push(...await piezas(f)); continue; }
      const cs = await cuadrosDeVideo(f, x => lecMsg("🎬 Sacando cuadros del video… " + Math.round(x * 100) + "%")); for (const c of cs) imgs.push(...await piezas(c)); }
    if (imgs.length > 40) throw new Error("Son demasiadas capturas juntas (" + imgs.length + ").");
    if (!foto && imgs[0]) { FOTO[lote] = "data:image/jpeg;base64," + imgs[0]; if (!ocup) lecEst("mando", { img: FOTO[lote] }); }
    const video1 = video ? "1" : "", mandar = async lote => { for (let k = 0; k < imgs.length; k++) {
      if (!ESPER) lecMsg("🤖 Mandando captura " + (k + 1) + " de " + imgs.length + " a Claude…");
      const c = await FBR.cifrarPara(CFG.vapid, FBR.de64(imgs[k])); // la captura viaja cifrada y la lectura vuelve cifrada para este dispositivo
      try { await despachar(tok, "nba-leer.yml", { lote, i: String(k), n: String(imgs.length), img: "x1." + c.e + "." + c.iv + "." + c.d, casas: "", video: video1, pub: par.pub }); }
      catch (e) { throw new Error(e.message == "token" ? "GitHub rechazó el token (le falta el permiso Actions)." : "No pude mandar la captura (" + e.message + ")."); }
    } };
    await mandar(lote); REENV[lote] = mandar; const L = { lote, n: imgs.length, t0: Date.now() };
    if (ls("tkLec", null)) { lsw("tkLecQ", ls("tkLecQ", []).concat(L)); lecMsg("🤖 Este lo leo apenas termine con el anterior."); if (!ESPER) await esperarLectura(); return; }
    lsw("tkLec", L); await esperarLectura();
  }
  let ESPER = 0; const REENV = {}; // si una lectura no llega, se vuelve a mandar sola una vez
  const tope = L => (L.n > 6 ? 5 : L.n > 1 ? 3 : 1.5) * 60000;
  async function esperarLectura() {
    const L = ls("tkLec", null); if (!L || ESPER) return; ESPER = 1;
    try {
      let lec = null;
      for (;;) {
        lec = await fetch(RAW("lec-" + L.lote + ".json"), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
        if (lec && lec.d) lec = await FBR.abrirMio((await miPar()).jwk, lec);
        if (lec) break;
        if (Date.now() - L.t0 > tope(L)) { const m = REENV[L.lote]; if (!m || L.re) break; lecMsg("🤖 No llegó la lectura. La vuelvo a mandar sola…"); const nl = Math.random().toString(36).slice(2, 12).padEnd(8, "0"); await m(nl); FOTO[nl] = FOTO[L.lote]; L.lote = nl; L.t0 = Date.now(); L.re = 1; lsw("tkLec", L); }
        lecMsg("🤖 Claude está leyendo" + (L.n > 1 ? " las " + L.n + " capturas" : "") + "… (≈ 40 segundos, " + Math.round((Date.now() - L.t0) / 1000) + " s). Podés salir de la app, sigue sola.");
        await new Promise(ok => setTimeout(ok, 2000));
      }
      lsw("tkLec", null);
      if (!lec) throw new Error("No llegó la lectura. Mandá la captura de nuevo.");
      if (lec.error) throw new Error(lec.error);
      const N = nombres(), casaOK = c => { const x = String(c || "").toLowerCase(); return /betsson/.test(x) ? "Betsson" : /betano/.test(x) ? "Betano" : /365/.test(x) ? "bet365" : /stake/.test(x) ? "Stake" : "Otra"; };
      const conv = t => { const monto = +t.monto || null, pot = +t.pot || null;
        return { fecha: /^\d{4}-\d\d-\d\d$/.test(t.fecha || "") ? t.fecha : hoy(), casa: casaOK(t.casa), cuota: +t.cuota || (pot && monto ? +(pot / monto).toFixed(2) : null), monto, ...(pot ? { pot } : {}),
          ...(t.bono ? { bono: 1 } : {}), ...(t.asegurada ? { aseg: 1 } : {}), ...(t.estado == "cashout" && +t.cobro ? { cash: +t.cobro } : {}), ...(t.estado == "ganada" && +t.cobro ? { cobro: +t.cobro } : {}),
          patas: (t.patas || []).map(p => { const raw = String(p.jugador || "").trim(), pk = MERC.some(m => m[0] == p.mercado) ? p.mercado : "otro", eq = /^eq_/.test(pk) && U.triDe(raw), n = pk == "otro" ? raw || "Pata" : /^eq_/.test(pk) ? eq && U.TEAM[eq] : encuentra(raw, N);
            const o = { n: n || raw, pk, l: isFinite(+p.linea) ? +p.linea : 0.5 }; if (p.under) o.u = 1; if (/^\d{4}-\d\d-\d\d$/.test(p.fecha || "") && p.fecha != t.fecha) o.f = p.fecha; if (p.anulada) o.anul = 1; if (+p.cuota > 1) o.q = +p.cuota; if (pk == "otro") { o.txt = String(p.texto || "").slice(0, 120); if (p.res == "ganada" || p.res == "perdida") { o.res = p.res == "ganada" ? "g" : "p"; o.man = 1; } } if (!n) o.dudosa = true; return o; }) }; };
      const ape = n => norm(n || "").split(/\s+/).filter(x => x && !/^(jr|sr|ii|iii|iv)\.?$/.test(x)).pop() || "";
      const ya = r => TK.find(m => r.monto && m.monto && Math.abs(m.monto - r.monto) <= r.monto * 0.01 && (!r.cuota || !m.cuota || Math.abs(m.cuota - r.cuota) <= r.cuota * 0.03) &&
        r.patas.filter(q => m.patas.some(p => ape(p.n) == ape(q.n) && p.l == q.l)).length >= Math.ceil(r.patas.length * 0.8));
      const todos = (lec.tickets || []).map(conv).map(t => jornada(t, Date.now())).filter(r => r.patas.length), nuevos = todos.filter(r => !ya(r)), rep = todos.length - nuevos.length;
      if (!todos.length) throw new Error("Claude no encontró ningún ticket en las capturas.");
      LECT = ""; if (!nuevos.length) { lecMsg("Ese ticket ya lo tenías cargado: no lo dupliqué."); return; }
      // Si cierra todo (jugadores reconocidos y monto × cuota = premio), se guarda solo; lo que no cierra, lo revisás vos
      const bien = r => r.monto > 0 && r.cuota > 1 && r.pot > 0 && Math.abs(r.pot / (r.monto * r.cuota) - 1) < .02 && r.casa != "Otra" && r.patas.every(p => !p.dudosa && p.pk != "otro" && p.n);
      const solos = nuevos.filter(bien), rev = nuevos.filter(r => !bien(r));
      if (solos.length) { solos.forEach((r, i) => TK.push(Object.assign({}, r, { id: (Date.now() + i).toString(36) }))); guardar(); LBT = solos; }
      const gu = solos.length ? "✅ Guardé " + solos.map(r => r.casa + " @" + coma(r.cuota) + " · $" + r.monto.toLocaleString("es-AR") + " · " + r.patas.length + (r.patas.length > 1 ? " patas" : " pata")).join(" | ") + "." : "";
      if (!rev.length) { COLA = []; BORR = null; ticketsCard(); A().irTab && A().irTab("tk"); A().tabsUpd && A().tabsUpd(); lecMsg(gu + (rep ? " (" + rep + " ya estaba cargado)" : "")); return; }
      nuevos.splice(0, nuevos.length, ...rev); COLA = nuevos.slice(1); BORR = nuevos[0]; ticketsCard(); A().irTab && A().irTab("tk");
      lecMsg((gu ? gu + " Falta revisar: " : "") + "🤖 Claude leyó " + (nuevos.length > 1 ? nuevos.length + " tickets. Este es el 1 de " + nuevos.length + ": revisalo y guardalo." : BORR.patas.length + " patas. Revisalo y guardalo.") + (rep ? " (" + rep + " ya estaba" + (rep > 1 ? "n" : "") + " cargado" + (rep > 1 ? "s" : "") + ")" : "") + ((k => k ? " Ojo: " + k + (k > 1 ? " patas no las puedo seguir: las marcás vos" : " pata no la puedo seguir: la marcás vos") + " en el ticket cuando termine." : "")(BORR.patas.filter(p => p.pk == "otro").length)));
    } catch (e) { lsw("tkLec", null); lecMsg("🤖 " + (e.message || e)); }
    finally { ESPER = 0; const Q = ls("tkLecQ", []), sig = Q.shift(); lsw("tkLecQ", Q); if (sig) { lsw("tkLec", sig); const v = LECT; setTimeout(() => { if (BORR) { const t = setInterval(() => { if (!BORR) { clearInterval(t); esperarLectura(); } }, 1500); } else esperarLectura(); }, v ? 2500 : 0); } }
  }
  setTimeout(() => { if (ls("tkLec", null)) esperarLectura(); }, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && ls("tkLec", null)) esperarLectura(); });

  /* ---------- Estado en vivo de una pata ---------- */
  // Solo los partidos de la jornada: la planilla de anoche puede seguir guardada en el celular
  function liveDe(st) { const L = st.LIVE; return L && Date.now() - L.ts < 6 * 3600000 ? Object.assign({}, L, { games: (L.games || []).filter(g => window.LP.deJornada(g, st.REM)) }) : null; }
  /* Un resultado de un partido que todavía no empezó es imposible: lo borro (30/12: contó los números de anoche) */
  function noEmpezo(p, fecha) {
    const R = A().st().REM; if (!p.res || p.man || !R || (p.f || fecha) != R.fecha) return false;
    const g = juegoDe(p.n, p.f || fecha), t = g && window.LP.startOf(R.fecha, g.hora); const LV = liveDe(A().st()); if (!t || Date.now() > +t - 5 * 60000 || !LV || LV.games.some(x => window.LP.empezo(x) && (x.id == g.id || (x.a == g.a && x.b == g.b)))) return false;
    delete p.res; delete p.fin; p.rv = Date.now(); guardar(); return true;
  }
  /* Detecta a un jugador que dejó de sumar minutos (¿lesión?): mismo minutaje mientras el partido avanzó 8+ minutos */
  const BANCO = {};
  function enBanco(n, s, row) {
    if (!s || s.min == null || /final/i.test(s.gm.cabeza || "")) return "";
    if (s.gm.vis) return ""; // con la jugada a jugada de ESPN avisa 🚑, que compara con el descanso normal de cada uno; este aviso fijo de 8 min salta con cualquier suplente
    const gm = window.LP.minJ(A().marcador(s.gm)), k = n, o = BANCO[k];
    if (!o || s.min > o.min + .3) { BANCO[k] = { min: s.min, gm }; return ""; }
    const sin = gm - o.gm, esperado = window.LP.num(row && row.mn) || 28;
    if (s.enc === 0 && sin >= 8 && s.min < esperado - 6 && gm < 46) return "sin jugar hace " + Math.round(sin) + " min de partido (¿lesión?)";
    return "";
  }
  const SN = p => p.pk == "dd" || p.pk == "td"; // mercados de sí o no
  // Doble-doble y triple-doble en vivo: cómo va cada rubro hacia 10, cuántos ya tiene y qué le falta (en el doble-doble, los dos que tiene más cerca)
  const triDe = (p, E) => { if (!SN(p) || !E || !E.tri) return null; const k = p.pk == "td" ? 3 : 2, X = E.tri.map((v, i) => ({ v: +v || 0, u: ["pts", "reb", "ast"][i] })), O = [...X].sort((a, b) => b.v - a.v).slice(0, k), F = O.filter(x => x.v < 10).map(x => 10 - x.v + " " + (x.u == "pts" && x.v == 9 ? "pt" : x.u));
    return { k, X, hay: O.length - F.length, pc: Math.round(O.reduce((a, x) => a + Math.min(10, x.v), 0) / k * 10), falta: F.length > 1 ? F.slice(0, -1).join(", ") + " y " + F[F.length - 1] : F[0] || "" }; };
  /* ESPN manda: si un resultado guardado no coincide con la planilla en tiempo real (LudoProps dio "Final" antes de hora, o corrigieron una asistencia), se corrige solo */
  function repasa(p, fecha) {
    if (!p.res || p.man || p.anul || p.pk == "otro" || (p.f || fecha) != hoy() || noEmpezo(p, fecha)) return;
    const L = liveDe(A().st()), G = L ? (L.games || []).filter(g => g.rt) : []; if (!G.length) return;
    let v, gm; if (/^1q_/.test(p.pk)) { const f = window.LP.q1Find(p, G); if (!f || !(f.gm.per > 0)) return; const r = window.LP.resPata(p, f.v, f.fin); if (r == p.res) return; delete p.res; delete p.fin; if (r) window.LP.cierraPata(p, f.v, f.fin); p.rv = Date.now(); guardar(); return; }
    if (/^eq_/.test(p.pk)) { const f = window.LP.eqFind(p, G); if (f) { v = f.v; gm = f.gm; } } else { const s = window.LP.liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: G }); if (s) { v = s.v; gm = s.gm; } }
    if (v == null || !gm) return; const r = window.LP.resPata(p, v, /final/i.test(gm.cabeza || "")); if (r == p.res) return;
    delete p.res; delete p.fin; if (r) window.LP.cierraPata(p, v, 1); p.rv = Date.now(); guardar();
  }
  function estadoPata(p, fecha) {
    if (p.res && fecha) repasa(p, fecha);
    const st = A().st(), n = SN(p) ? 1 : Math.floor(p.l) + 1;
    if (p.anul) return { e: "⊘", t: "Anulada", n, anul: 1 };
    if (p.res) return { e: p.res == "g" ? "✅" : "❌", t: p.res == "g" ? "Cumplida" : "No llegó", v: p.fin, n, fin: 1 };
    if (p.pk == "otro") return { e: "✍️", t: p.txt || "", n, man: 1 }; // no la puedo seguir: queda pendiente hasta que la marques
    if (/^eq_/.test(p.pk)) { const L0 = liveDe(st), f = L0 && window.LP.eqFind(p, L0.games); if (!f) return { e: "⏳", t: "", n };
      if (p.pk == "eq_hcp" && !(f.fin && f.gm.rt)) return { e: f.v > p.l ? "🟢" : "🔴", t: "", v: f.v, n }; // puede darse vuelta: se define al final
      const ok = p.u ? f.v < p.l : f.v > p.l; if ((f.fin && f.gm.rt) || (!p.u && ok) || (p.u && f.v > p.l)) { p.res = ok ? "g" : "p"; p.fin = f.v; guardar(); return { e: ok ? "✅" : "❌", t: ok ? "Cumplida" : "No llegó", v: f.v, n, fin: 1 }; }
      return { e: "🟡", t: "todo el equipo", v: f.v, n }; }
    if (/^1q_/.test(p.pk)) { // 1º cuarto: jugada a jugada de ESPN en tiempo real
      const L0 = liveDe(st), f = L0 && window.LP.q1Find(p, L0.games);
      if (!f) return { e: "⏳", t: "1º cuarto", n };
      const ok = p.u ? f.v < p.l : f.v > p.l;
      if (f.fin || (!p.u && ok) || (p.u && f.v > p.l)) { p.res = ok ? "g" : "p"; p.fin = f.v; guardar(); return { e: ok ? "✅" : "❌", t: ok ? "Cumplida" : "No llegó", v: f.v, n, fin: 1 }; }
      const row1 = (st.data || []).find(x => x.n == p.n), s1 = window.LP.liveFind({ n: p.n, pk: "pts", l: 0, mn: row1 && row1.mn }, L0); // si está en cancha, igual que en las otras patas
      const mt = String((A().marcador(f.gm) || {}).det || "").match(/(\d+):(\d+)/), ju = mt ? Math.max(0, 12 - mt[1] - mt[2] / 60) : 0, ri = ju ? f.v / ju * 12 : 0; // color por ritmo, recién con medio cuarto jugado
      return { c: ju < 5 ? "⏳" : p.u ? (ri > p.l + 1 ? "🔴" : ri > p.l - .5 ? "🟡" : "🟢") : ri >= n * 1.15 ? "🟢" : ri >= n * .6 ? "🟡" : "🔴", e: "🟡", t: "1º cuarto en juego · lleva " + f.v + (s1 && s1.min ? " · " + Math.round(s1.min) + " min" : ""), v: f.v, n, rest: mt ? +mt[1] + mt[2] / 60 : null, enc: s1 ? s1.enc : 0 }; // sin fila en la planilla = todavía no entró: está en el banco
    }
    const live = liveDe(st), row = (st.data || []).find(x => x.n == p.n);
    const q = { n: p.n, pk: p.pk, l: p.l, mn: row && row.mn };
    const s = live && window.LP.liveFind(q, live);
    if (!s) { const g0 = row && live && (live.games || []).find(g => (g.a == row.eq || g.b == row.eq) && window.LP.empezo(g) && !/final/i.test(g.cabeza || "")); return { e: "⏳", t: "", n, ...(g0 && (g0.tablas || []).length ? { enc: 0 } : {}) }; } // ya arrancó y todavía no entró
    const le = window.LP.liveEstado(q, s), fin = !!s.gm.rt && /final/i.test(s.gm.cabeza || ""); // el resultado definitivo solo con ESPN
    if (p.u) { // ⬇️ under: se pierde apenas lo supera, se gana al final
      if (s.v > p.l) { p.res = "p"; p.fin = s.v; guardar(); return { e: "❌", t: "Lo superó", v: s.v, n, fin: 1 }; }
      if (fin && +s.v === +p.l) { U.cierraPata(p, s.v, 1); guardar(); return { e: "⚪", t: "Devuelta", v: s.v, n, fin: 1, anul: 1 }; }
      if (fin) { p.res = "g"; p.fin = s.v; guardar(); return { e: "✅", t: "Cumplida", v: s.v, n, fin: 1 }; }
      const pr = le.proj; return { e: (s.min || 0) < 12 ? "⏳" : pr == null ? "⏳" : pr < p.l - 1 ? "🟢" : pr < p.l + 1 ? "🟡" : "🔴", t: (s.min ? Math.round(s.min) + " min" : "") + (pr != null ? " · proyecta " + coma(pr.toFixed(1)) : ""), v: s.v, n, proj: pr, min: s.min, enc: s.enc }; }
    if (fin && le.dev) { U.cierraPata(p, s.v, 1); guardar(); return { e: "⚪", t: "Devuelta", v: s.v, n, fin: 1, anul: 1 }; }
    if (le.e == "✅" || (fin && le.e == "❌")) { p.res = le.e == "✅" ? "g" : "p"; p.fin = s.v; guardar(); return { e: le.e, t: le.e == "✅" ? "Cumplida" : "No llegó", v: s.v, n, fin: 1 }; }
    const banco = enBanco(p.n, s, row);
    let t = (banco ? "⚠️ " + banco + " · " : "") + (s.min ? Math.round(s.min) + " min" : "") + (le.proj != null ? " · proyecta " + coma(le.proj.toFixed(1)) : "") + (s.pf >= 4 ? " · ⚠ " + s.pf + " faltas" : "");
    if (s.tri) { const x = { e: "⏳", t: banco ? "⚠️ " + banco : "", v: s.v, n, min: s.min, tri: s.tri, gm: window.LP.minJ(s.gm.m || {}), enc: fin ? null : s.enc }; return x; }
    return { e: (s.min || 0) < 12 ? "⏳" : le.e, t, v: s.v, n, proj: le.proj, min: s.min, enc: fin ? null : s.enc };
  }
  // Siempre en porcentaje: 27%, 0,8%, 0,03%
  const pcCh = x => { x *= 100; return x > 0 && x < .01 ? "menos de 0,01%" : "≈" + (x >= 1 || !x ? Math.round(x) : x.toFixed(x < .1 ? 2 : 1)).toString().replace(".", ",") + "%"; };
  function chance(s, t) {
    if (s.fin == "perdido") return 0; if (s.fin == "ganado") return 1;
    return window.LP.ticketPr(s.E, t.patas, t.cuota);
  }
  /* Lo que paga el ticket sin las patas anuladas (docs/comun.js). Si no se puede saber, cuenta lo apostado y se pide el monto real */
  const PR = t => COMUN.premio(t, { cu: p => p.q }), premio = t => PR(t).v, faltaCobro = t => t.cash == null && PR(t).falta;
  // Cuota suelta de la pata al cargarla: la que trae la captura o la que publicó esa casa hoy. Sirve para recalcular si se anula otra
  function cuotaPata(p, t) { if (p.q > 1) return p.q; const st = A().st(), c = /bet365/i.test(t.casa || "") ? "c3" : /betano/i.test(t.casa || "") ? "cb" : ""; if (!c || p.u || !st.REM || (p.f || t.fecha) != st.REM.fecha) return 0;
    const x = (st.data || []).find(y => y.n == p.n && window.LP.pkOf(y) == p.pk && y.l == p.l); return x && x[c] > 1 ? x[c] : 0; }
  function estadoTicket(t) {
    const E = t.patas.map(p => estadoPata(p, t.fecha)), tot = E.filter(e => !e.anul).length, g = E.filter(e => e.e == "✅").length, p = E.filter(e => e.e == "❌").length;
    const base = !tot && E.length ? "↩️ Devuelto" : p ? "❌ Perdido" : tot && g == tot ? "✅ Ganado" : g ? "⏳ " + g + "/" + tot + " cumplidas" : "⏳ En juego";
    const fin = t.cash != null ? "cash" : !tot && E.length ? "devuelto" : p ? "perdido" : tot && g == tot ? "ganado" : "";
    return { E, g, p, tot, base, fin, txt: t.cash != null ? "💵 Cash out $" + Math.round(t.cash).toLocaleString("es-AR") : base };
  }

  /* ---------- Guardado ---------- */
  let TK = ls("tickets", []), BORR = null, CASHED = null, OPN = {}, vis = [];
  /* ---------- Sincronización entre dispositivos: tkc.json del gist, cifrado, vía el robot nba-tickets ----------
     "mod" cambia solo cuando editás algo vos; los resultados automáticos no lo tocan. Al juntar dos copias manda la última edición y los
     resultados se suman pata por pata (LP.unirTk): un dispositivo con datos viejos ya no pisa a los demás. */
  const U = window.LP, FBR = window.FBR, CFG = window.LP_CONFIG || {}, USR = CFG.user || "28jhoanleon", RAW = n => "https://gist.githubusercontent.com/" + USR + "/" + CFG.gist + "/raw/" + n + "?t=" + Date.now();
  let SH = ls("tkSyncH", null), SP = ls("tkSyncP", { pend: {}, del: [] }), syncT = 0, SYNC = ls("tkSyncE", { est: "", ts: 0 }), SR = {};
  const difR = t => U.canonTk(Object.assign({}, t, { mod: 0 }));
  if (!SH || ls("tkSyncV", 0) != 2) { const nuevo = !SH; SH = {}; TK.forEach(t => { if (!t.mod) t.mod = nuevo ? Date.now() : 1; SH[t.id] = U.nucleoTk(t); if (nuevo) SP.pend[t.id] = 1; }); lsw("tickets", TK); lsw("tkSyncH", SH); lsw("tkSyncP", SP); lsw("tkSyncV", 2); }
  TK.forEach(t => { SR[t.id] = difR(t); });
  function guardar() {
    const now = Date.now(), ids = new Set(TK.map(t => t.id));
    TK.forEach(t => { const h = U.nucleoTk(t), r = difR(t); if (SH[t.id] !== h) { SH[t.id] = h; t.mod = now; SP.pend[t.id] = 1; } else if (SR[t.id] !== r) SP.pend[t.id] = 1; SR[t.id] = r; });
    Object.keys(SH).forEach(i => { if (!ids.has(i)) { delete SH[i]; delete SR[i]; delete SP.pend[i]; if (!SP.del.includes(i)) SP.del.push(i); } });
    lsw("tickets", TK); lsw("tkSyncH", SH); lsw("tkSyncP", SP); clearTimeout(syncT); syncT = setTimeout(subir, 4000);
  }
  const estSync = (est) => { SYNC = { est, ts: Date.now() }; lsw("tkSyncE", SYNC); };
  const despachar = async (tok, wf, inputs) => { const r = await fetch("https://api.github.com/repos/" + USR + "/ludoprops-robot/actions/workflows/" + wf + "/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs }) });
    if (r.status == 401 || r.status == 403 || r.status == 404) throw new Error("token"); if (!r.ok) throw new Error("GitHub " + r.status); };
  const mandar = async (tok, wf, o) => despachar(tok, wf, { cambios: JSON.stringify(await FBR.cifrarPara(CFG.vapid, o)) }); // el registro de GitHub es público: viaja cifrado
  /* ❄️ Si la línea del under estaba abierta: va por el mismo camino que los tickets */
  async function solo(a) { const tok = ls("ghTok", ""); if (!tok || !a.length) return false; try { await mandar(tok, "nba-tickets.yml", { up: [], del: [], solo: a }); return true; } catch (e) { return false; } }
  /* Llave para leer tus datos: es la misma de la app de fútbol. Cada dispositivo la pide una vez con el token y el robot se la deja cifrada */
  async function miPar() { let d = ls("fb_dev", null); if (!d) { d = Object.assign({ id: Math.random().toString(36).slice(2, 12).padEnd(8, "0") }, await FBR.par()); lsw("fb_dev", d); } return d; }
  let LLT = 0;
  async function llave() {
    const k = ls("fb_llave", null); if (k) return FBR.de64(k);
    const d = await miPar(), L = await fetch(RAW("llaves.json"), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
    if (L && L[d.id]) { const x = await FBR.abrirMio(d.jwk, L[d.id]); lsw("fb_llave", x.k); return FBR.de64(x.k); }
    const tok = ls("ghTok", ""); if (!tok) return null;
    if (Date.now() - ls("fb_devPed", 0) > 10 * 60000) { lsw("fb_devPed", Date.now()); await mandar(tok, "futbol-reg.yml", { dev: { id: d.id, pub: d.pub } }); }
    estSync("habilitando"); clearTimeout(LLT); LLT = setTimeout(bajar, 20000); return null;
  }
  async function privado(n) { const r = await fetch(RAW(n), { cache: "no-store" }); if (!r.ok) return null; const X = await r.json(); if (!X.cif) return X; const k = await llave(); if (!k) return null; try { return await FBR.abrir(k, X); } catch (e) { lsw("fb_llave", null); lsw("fb_devPed", 0); return null; } }
  let SUB = 0; const FREN = {}; // lo recién borrado espera unos segundos antes de irse de la nube, por si tocás Deshacer
  async function subir() {
    const tok = ls("ghTok", ""); if (!tok) { estSync("sin token"); return; }
    if (SUB) { clearTimeout(syncT); syncT = setTimeout(subir, 5000); return; }
    // Un cambio deja de estar pendiente recién cuando lo veo guardado (bajar): si el robot falla, se manda de nuevo a los 4 minutos
    const E = SP.env = SP.env || {}, tarde = t => !t || Date.now() - t > 4 * 60000, firma = x => { let h = 0; for (const c of SR[x.id] || "") h = (h * 31 + c.charCodeAt(0)) | 0; return (x.mod || 0) + "·" + h; };
    const up = Object.keys(SP.pend).map(i => TK.find(x => x.id === i)).filter(x => x && (!E[x.id] || E[x.id].f !== firma(x) || tarde(E[x.id].t))), del = SP.del.filter(i => !(FREN[i] > Date.now()) && (!E["-" + i] || tarde(E["-" + i].t)));
    if (!up.length && !del.length) return;
    const pesa = o => new Blob([JSON.stringify(o)]).size, tandas = []; let t = { up: [], del }; for (const x of up) { t.up.push(x); if (pesa(t) > 42000 && t.up.length > 1) { t.up.pop(); tandas.push(t); t = { up: [x], del: [] }; } } tandas.push(t);
    SUB = 1;
    try { for (const c of tandas) { await mandar(tok, "nba-tickets.yml", c); c.up.forEach(x => { E[x.id] = { f: firma(x), t: Date.now() }; }); c.del.forEach(i => { E["-" + i] = { t: Date.now() }; }); } estSync("ok"); clearTimeout(syncT); syncT = setTimeout(bajar, 70000); }
    catch (e) { COMUN.anota("subir", e); estSync(e.message == "token" ? "token rechazado" : "error"); clearTimeout(syncT); syncT = setTimeout(subir, 90000); }
    finally { SUB = 0; lsw("tkSyncP", SP); }
    pintarSync();
  }
  async function bajar() {
    if (!CFG.gist) return;
    if (window.CAJA) CAJA.bajar(privado);
    try {
      const X = await privado("tkc.json"); if (!X || !X.t) { pintarSync(); return; } // sin leer la nube no sé qué falta subir
      let cambio = 0;
      for (const d of Object.keys(X.del || {})) { const i = TK.findIndex(x => x.id === d); if (i >= 0 && (TK[i].mod || 0) <= X.del[d]) { TK.splice(i, 1); delete SH[d]; delete SR[d]; delete SP.pend[d]; cambio++; } }
      for (const x of Object.values(X.t)) { if (SP.del.includes(x.id)) continue; const i = TK.findIndex(y => y.id === x.id), u = i < 0 ? x : U.unirTk(x, TK[i]);
        if (i < 0) TK.push(u); else if (U.canonTk(u) !== U.canonTk(TK[i])) TK[i] = u; else continue; SH[x.id] = U.nucleoTk(u); SR[x.id] = difR(u); cambio++; }
      SP.env = SP.env || {}; SP.pend = {};
      for (const x of TK) { const y = X.t[x.id]; if (!y || U.canonTk(U.unirTk(y, x)) !== U.canonTk(y)) SP.pend[x.id] = 1; else delete SP.env[x.id]; }
      SP.del = SP.del.filter(i => { if (X.t[i]) return true; delete SP.env["-" + i]; return false; });
      lsw("tkSyncH", SH); lsw("tkSyncP", SP); if (SYNC.est == "habilitando") estSync("ok");
      if (cambio) { lsw("tickets", TK); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); } else pintarSync();
      if (Object.keys(SP.pend).length || SP.del.length) subir();
    } catch (e) { COMUN.anota("bajar", e); if (Object.keys(SP.pend).length || SP.del.length) { estSync("error"); pintarSync(); } }
  }
  function syncHtml() {
    const tok = ls("ghTok", ""), pend = Object.keys(SP.pend).length + SP.del.length;
    if (LLENO) return '<div class="sync al">⚠️ Este dispositivo se quedó sin lugar y no puede guardar los tickets acá. Los que ya se sincronizaron están a salvo en la nube.</div>';
    if (SYNC.est == "habilitando") return '<div class="sync"><span class="sub">'+IC.cand+' Habilitando este dispositivo para leer tus tickets cifrados (≈ 1 minuto)…</span></div>';
    if (!tok) return '<div class="sync"><span class="sub">'+IC.sinc+' Para ver tus tickets también en la PC (y recibir avisos de ellos), conectá el robot:</span><input type="password" id="tkTok" placeholder="github_pat_… (el token de cron-job.org)"><button class="btn s" id="tkTokOk">Conectar</button></div>';
    if (SYNC.est == "token rechazado") return '<div class="sync al">'+IC.sinc+' GitHub rechazó el token (venció o le falta el permiso Actions). <button class="btn s" id="tkTokX">Cambiar token</button></div>';
    if (SYNC.est == "error" && pend) return '<div class="viejo-c sin-nube"><span>' + IC.ojo + '</span><span><b>Sin guardar en la nube: ' + pend + (pend == 1 ? " cambio" : " cambios") + '.</b> En este celular están a salvo.</span><button class="btn s" id="tkReint">Reintentar</button></div>';
    return '<div class="sync"><span class="sub">'+IC.sinc+' ' + (pend ? "Guardando en la nube…" : IC.cand + " Cifrado y sincronizado entre tus dispositivos") + '</span></div>';
  }
  function pintarSync() { const e = document.querySelector("#tickets .sync,#tickets .sin-nube"); if (e) e.outerHTML = syncHtml(); bindSync(); }
  function bindSync() {
    if ($("tkReint")) $("tkReint").onclick = () => { estSync(""); SP.env = {}; pintarSync(); subir(); bajar(); };
    if ($("tkTokOk")) $("tkTokOk").onclick = () => { const v = $("tkTok").value.trim(); if (!COMUN.tokenOk(v)) { $("tkTok").value = ""; $("tkTok").placeholder = "Tiene que empezar con github_pat_ (los ghp_ abren todo)"; return; } lsw("ghTok", v); estSync(""); subir(); bajar(); pintarSync(); };
    if ($("tkTokX")) $("tkTokX").onclick = () => { lsw("ghTok", ""); estSync(""); pintarSync(); };
  }
  setTimeout(bajar, 2000); setInterval(bajar, 3 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(bajar, 500); });
  (function migrar() { let c = 0; TK.forEach(t => { if (t.fecha) return; const ts = parseInt(t.id, 36); if (!(ts > 1.7e12 && ts < 2.2e12)) return; const d = new Date(ts - 6 * 3600000), f = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); if (t.fecha != f) { t.fecha = f; c++; } }); if (c) guardar(); })();
  // Partidos de 00:00 a 05:59 son de la jornada anterior: si el ticket quedó con la fecha del calendario pero sus partidos son de anoche, lo corrijo
  function jornada(t, ts) { const d = new Date(ts); if (d.getHours() >= 6) return t; const dd = x => x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2), J = dd(new Date(ts - 6 * 3600000)); if (t.fecha != dd(d)) return t;
    const st = A().st(), R = st.REM; if (!R || R.fecha != J) return t; const G = (R.g || []).filter(g => { const s = window.LP.startOf(J, g[2]); return !s || +s + 3 * 3600000 > ts; }), j = (st.JUG || {}).j || {};
    const eq = p => /^eq_/.test(p.pk) ? U.triDe(p.n) : ((st.data || []).find(x => x.n == p.n) || {}).eq || j[p.n]; if (t.patas.length && t.patas.every(p => { const e = eq(p); return e && G.some(g => g[0] == e || g[1] == e); })) t.fecha = J; return t; }
  const hoy = () => { const d = new Date(Date.now() - 6 * 3600000); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

  /* ---------- Pantalla: Mis tickets ---------- */
  const CASAS = ["Betano", "bet365", "Stake", "Betsson"];
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-casa]"); if (!b || !$("tkCasa")) return; $("tkCasa").value = b.dataset.casa; b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x == b)); });
  function editor() {
    const b = BORR, N = nombres();
    return '<div class="glass card" style="margin-top:10px;border:1px solid var(--acc)">' + (b.id ? '<b>Editar ticket</b>' : b.mano ? '<b>Cargá tu ticket</b>' : '<b>Revisá lo que leí</b><div class="sub">Corregí lo que haga falta. Las marcadas con ⚠ no las pude leer bien.</div>') +
      '<div class="casas-e" role="group" aria-label="Casa">' + CASAS.concat(b.casa && !CASAS.some(c => c.toLowerCase() == b.casa.toLowerCase()) ? [b.casa] : []).map(c => '<button type="button" data-casa="' + esc(c) + '"' + (c.toLowerCase() == String(b.casa || "").toLowerCase() ? ' class="on"' : '') + '>' + esc(c) + '</button>').join("") + '</div><input type="hidden" id="tkCasa" value="' + esc(b.casa || "") + '"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><span><label class="sub">Cuota</label><input id="tkCuota" inputmode="decimal" value="' + esc(b.cuota || "") + '"></span><span><label class="sub">Monto $</label><input id="tkMonto" inputmode="decimal" value="' + esc(b.monto ? b.monto.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "") + '"></span></div>' +
      '<label class="sub" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tkBono"' + (b.bono ? " checked" : "") + ' style="width:auto"> Apostado con bono (no es plata tuya: solo cuenta la ganancia)</label><label class="sub" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tkAseg"' + (b.aseg ? " checked" : "") + ' style="width:auto"> Apuesta asegurada (si pierde, la casa te devuelve)</label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px"><span><label class="sub">De quién</label><select id="tkAj" style="width:100%"><option value="">🙋 Mío</option><option value="1"' + (b.aj ? " selected" : "") + '>👥 Ajeno (solo estadística)</option></select></span><span><label class="sub">Jornada</label><input type="date" id="tkFecha" value="' + esc(b.fecha || hoy()) + '"></span></div>' +
      (b.patas.some(p => p.anul) ? '<div style="margin-top:6px"><label class="sub">Cobraste $ (si la casa recalculó por una pata anulada)</label><input id="tkCobro" inputmode="decimal" value="' + esc(b.cobro ? b.cobro.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "") + '"></div>' : '') +
      '<div class="sub" style="margin-top:4px">¿Ticket viejo o ya pagado? Poné la fecha del partido: el robot lo corrige solo con los resultados (también los de 1º cuarto). Los ajenos no tocan tu balance.</div>' +
      '<datalist id="tkNombres">' + N.map(n => '<option value="' + esc(n) + '">').join("") + '</datalist>' +
      b.patas.map((p, i) => '<div style="display:grid;grid-template-columns:1.6fr 1.4fr .7fr auto;gap:6px;margin-top:8px;align-items:center">' +
        '<input data-tk="n" data-i="' + i + '" list="tkNombres" value="' + esc(p.n) + '" placeholder="Jugador">' +
        '<select data-tk="pk" data-i="' + i + '">' + MERC.map(m => '<option value="' + m[0] + '"' + (m[0] == p.pk ? " selected" : "") + '>' + m[1] + '</option>').join("") + '</select>' +
        '<input data-tk="l" data-i="' + i + '" inputmode="numeric" value="' + (SN(p) ? "Sí" : p.pk == "eq_hcp" ? hcTxt(p.l) : p.u ? Math.floor(p.l) : Math.floor(p.l) + 1) + '" title="' + (p.u ? 'Under: 4 = 4 o menos' : 'Cuánto necesita (5 = 5+)') + '">' +
        '<button class="btn s" data-tkdel="' + i + '" style="margin:0">' + (p.dudosa ? "⚠✕" : "✕") + '</button>' +
        '<label class="sub" style="grid-column:1/-1;display:flex;gap:6px;align-items:center;margin-top:-2px"><input type="checkbox" data-tkan="' + i + '"' + (p.anul ? " checked" : "") + ' style="width:auto"> Pata anulada (no cuenta)</label><label class="sub" style="grid-column:1/-1;display:flex;gap:6px;align-items:center;margin-top:-6px"><input type="checkbox" data-tku="' + i + '"' + (p.u ? " checked" : "") + ' style="width:auto"> Under: menos de ese número</label></div>').join("") +
      '<div class="sub" style="margin-top:4px">El número es lo que necesita: 5 = "5+" = "más de 4,5".</div>' +
      '<button class="btn s" id="tkAdd">➕ Agregar pata</button><button class="btn" id="tkSave">Guardar ticket</button><button class="btn s" id="tkCancel">Cancelar</button></div>';
  }
  function leerEditor() {
    const b = BORR; b.casa = $("tkCasa").value.trim(); b.cuota = parseFloat(String($("tkCuota").value).replace(",", ".")) || null; if (b.cuota && b.cuota > 1e6) b.cuota = null; b.monto = plata($("tkMonto").value); if ($("tkCobro")) { const c = plata($("tkCobro").value); if (c > 0) b.cobro = c; else delete b.cobro; } if ($("tkBono").checked) b.bono = 1; else delete b.bono; if ($("tkAseg").checked) b.aseg = 1; else delete b.aseg; if ($("tkAj") && $("tkAj").value) b.aj = 1; else delete b.aj; if ($("tkFecha") && /^\d{4}-\d\d-\d\d$/.test($("tkFecha").value)) b.fecha = $("tkFecha").value;
    document.querySelectorAll("[data-tk]").forEach(el => { const p = b.patas[+el.dataset.i], k = el.dataset.tk; if (!p) return;
      if (k == "n") p.n = el.value.trim(); else if (k == "pk") p.pk = el.value; else if (p.pk == "eq_hcp") { const v = parseFloat(el.value.replace(",", ".")); if (!isNaN(v)) p.l = -v; } else { const v = parseInt(el.value), u = !!(document.querySelector('[data-tku="' + el.dataset.i + '"]') || {}).checked; p.l = isNaN(v) ? 0.5 : u ? v + 0.5 : v - 0.5; } });
    document.querySelectorAll("[data-tku]").forEach(el => { const p = b.patas[+el.dataset.tku]; if (p) { if (el.checked) p.u = 1; else delete p.u; } });
    document.querySelectorAll("[data-tkan]").forEach(el => { const p = b.patas[+el.dataset.tkan]; if (p) { if (el.checked) p.anul = 1; else delete p.anul; } });
  }
  // El equipo sale de las líneas de hoy y, si el jugador no tiene línea, del plantel. f = jornada de la pata: no la mezclo con los partidos de otro día
  function juegoDe(n, f) {
    const st = A().st(), live = liveDe(st), G = (f && st.REM && st.REM.fecha && f != st.REM.fecha ? [] : (st.REM && st.REM.g) || []).map(g => ({ k: g[3] || g[0] + g[1], a: g[0], b: g[1], hora: g[2], id: g[3] }));
    const row = (st.data || []).find(x => x.n == n), eqd = row ? row.eq : U.triDe(n) || A().eqDe(n); let g = eqd && G.find(x => x.a == eqd || x.b == eqd);
    if (!g && live) for (const lg of live.games) if (lg.a == eqd || lg.b == eqd || (lg.tablas || []).some(tb => (tb.rows || []).some(r => window.LP.sameName(r[0], n)))) { g = G.find(x => x.id == lg.id) || { k: lg.id, a: lg.a, b: lg.b, id: lg.id }; break; }
    return g || null;
  }
  // Etiqueta de la casa con sus colores (como en la app de fútbol)
  function casaTag(c) { c = c || "Ticket"; const k = c.toLowerCase().replace(/\W/g, "");
    const txt = k == "bet365" ? 'bet<span style="color:#ffe115">365</span>' : k == "betsson" ? "betsson" : k == "stake" ? "Stake" : esc(c);
    return '<span class="casa-t c-' + k + '">' + txt + '</span>'; }
  /* Reloj de puntitos, como el tablero de un estadio */
  const LED = { 0: "69999996", 1: "26222227", 2: "6911248F", 3: "69161196", 4: "999F1111", 5: "F88E1196", 6: "68E99996", 7: "F1122444", 8: "69969996", 9: "69997116" };
  function relojLed(t) { let x = 0, on = "", off = ""; const H = 8, pt = (a, b) => "M" + (a * 3 + 1.5) + " " + (b * 3 + 1.5) + "h0";
    for (const c of t) { if (LED[c]) { for (let r = 0; r < H; r++) for (let k = 0; k < 4; k++) (parseInt(LED[c][r], 16) >> (3 - k) & 1) ? on += pt(x + k, r) : off += pt(x + k, r); x += 5; } else { for (let r = 0; r < H; r++) (c == ":" ? r == 2 || r == 5 : r == 7) ? on += pt(x, r) : off += pt(x, r); x += 2; } }
    const w = (x - 1) * 3; return '<svg class="led" viewBox="0 0 ' + w + ' 24" style="width:' + (w * 1.02).toFixed(1) + 'px" aria-hidden="true"><path class="of" d="' + off + '"/><path d="' + on + '"/></svg>'; }
  const detLed = d => { const m = String(d).match(/^(.*?)\s*(\d+:\d\d|\d+\.\d)$/); return m ? '<span class="ledt">' + esc(m[1]) + ' <span class="vh">' + esc(m[2]) + '</span></span>' + relojLed(m[2]) : '<span>' + esc(d) + '</span>'; };
  function cajaJuego(g) {
    if (!g) return "";
    const live = liveDe(A().st()), lg0 = live && live.games.find(x => (g.id && x.id == g.id) || (x.a == g.a && x.b == g.b)), mm = lg0 && A().marcador(lg0), lg = lg0 && (!mm || !mm.a || [g.a, g.b].includes(mm.a) || [g.a, g.b].includes(mm.b)) ? lg0 : null;
    const T = window.LP.TEAM || {}, nom = x => esc(x) + ' <span class="sub">' + esc(window.LP.corto ? window.LP.corto(x) : "") + '</span>';
    if (lg) { const m = A().marcador(lg), fin = /final/i.test(m.est || lg.cabeza || ""), det = String(m.det || "").replace(/º cuarto · /, "º C ").replace(/cuarto/, "C");
      const lado = (x, pt, r) => '<span class="gl' + (r ? ' r' : '') + '">' + A().logo(x, "s") + '<span><small>' + esc(U.corto(x)) + '</small><b data-nk="g' + esc(g.id) + esc(x) + '">' + esc(pt) + '</b></span></span>';
      const CO = window.LP.COL; return '<div class="gbar" style="--c1:' + (CO[m.a || g.a] || "#456") + ';--c2:' + (CO[m.b || g.b] || "#654") + '">' + lado(m.a || g.a, m.pa) + '<span class="gm0">' + (fin ? '<span class="sub">Final</span>' : A().sinSenal && A().sinSenal() ? '<span class="sub">Sin señal</span>' : (lg.pausa ? '<span class="pausa">' + esc(lg.pausa) + '</span>' : '') + (/Entretiempo/.test(lg.pausa || "") ? '<span class="sub">terminó el 2º cuarto</span>' : /Fin del/.test(lg.pausa || "") ? '' : detLed(det))) + '</span>' + lado(m.b || g.b, m.pb, 1) + '</div>'; }
    return '<div class="gprev">'+IC.hora+' <b>' + esc(U.salto(g.hora)) + '</b> · ' + esc(window.LP.corto(g.a)) + ' vs ' + esc(window.LP.corto(g.b)) + '</div>';
  }
  function slider(n, v, est, lineaTxt) {
    const has = v != null, max = Math.max(n / 0.88, (has ? v : 0) * 1.04, 1), pc = has ? Math.min(100, v / max * 100) : 0, lp = Math.min(96, n / max * 100);
    const c = est == "✅" ? "var(--ok)" : est == "❌" ? "var(--ko)" : "var(--tx)";
    return '<div class="sl"><div class="trk"><i style="width:' + pc + '%;background:' + c + '"></i><span class="tick" style="left:' + lp + '%"><em>' + esc(lineaTxt) + '</em></span>' +
      (has ? '<b class="bub" style="left:' + Math.max(6, Math.min(94, pc)) + '%;' + (est == "✅" ? "background:var(--ok);color:#fff" : est == "❌" ? "background:var(--ko);color:#fff" : "") + '">' + v + '</b>' : "") + '</div></div>';
  }
  /* Estado de hoy según las noticias, al lado del nombre: no juega, en duda o va al banco */
  const novDe = n => { const x = (A().st().data || []).find(q => window.LP.sameName(q.n, n)), t = x && (x.les || (/suplente hoy/.test(x.mn || "") ? "va al banco" : "")); return t ? ' <span style="font-weight:600;font-size:var(--fs1);white-space:nowrap;color:' + (/no juega/.test(t) ? "var(--ko)" : "var(--am)") + '">'+IC.amb+' ' + esc(t.slice(0, 26)) + '</span>' : ""; };
  /* Está por cumplir: le falta 1 (o hasta 2 si son muchos puntos) y todavía juega */
  const cerca = (p, E) => { const f = E.n - E.v; return !p.u && !SN(p) && p.pk != "eq_hcp" && E.v > 0 && !est0(E) && !E.fin && !E.anul && f > 0 && f <= (E.n >= 12 ? 2 : 1) ? f : 0; };
  const est0 = E => E.e == "✅" || E.e == "❌";
  const nvTxt = (p, E) => { if (p.u || est0(E) || E.fin || !A().ausente) return ""; const x = A().ausente(p.n); return x ? (x.k == "no" ? "🚑 No vuelve" : "🚑 Puede no volver (" + Math.round(x.pr * 100) + "%)") : ""; };
  /* Under: la barra es el margen que queda. Arranca llena y se vacía a medida que el jugador suma */
  const margen = (p, E) => { if (!p.u || E.v == null || SN(p)) return null; const tot = Math.floor(p.l) + 1, r = Math.max(0, tot - 1 - E.v), justo = r == 0 && tot > 1 || r / tot <= .25 && tot > 1 || E.e == "🔴"; return { r, pc: Math.max(6, Math.round((tot - E.v) / tot * 100)), col: justo ? "var(--am)" : "var(--un)", txt: r ? (r == 1 ? "le queda" : "le quedan") : "al límite" }; };
  const hcTxt = l => (l < 0 ? "+" : "-") + coma(Math.abs(l)); // l guarda el hándicap con el signo cambiado
  function pataHtml(p, E, fecha) {
    if (E.anul) return '<div class="pt an"><div class="ptn"><b>' + esc(p.n) + ' - ' + (SN(p) ? MN[p.pk] : E.n + "+ " + esc((MN[p.pk] || p.pk).toLowerCase())) + '</b><span class="pe anl">' + (p.dnp ? "No jugó" : p.dev ? "Devuelta, justo en la línea" : "Anulada") + '</span></div></div>';
    if (p.pk == "otro") { const r = p.res; return '<div class="pt ' + (r == "g" ? "ok" : r == "p" ? "ko" : "") + '"><div class="ptn"><b>' + esc(p.n) + (p.txt ? ' - ' + esc(p.txt) : '') + '</b><span class="pe">' + (r ? (r == "g" ? '<span style="color:var(--ok)">✓ Cumplida</span>' : '<span style="color:var(--ko)">✕ No llegó</span>') : '') + '</span></div><div class="sub">Esta pata no la puedo seguir sola: marcala vos. <button class="btn s" data-man="g" data-k="' + esc(U.pataK(p)) + '">✓ Salió</button><button class="btn s" data-man="p" data-k="' + esc(U.pataK(p)) + '">✕ No salió</button></div></div>'; }
    if (p.noe && !p.res) return '<div class="pt"><div class="ptn"><b>' + esc(p.n) + ' - ' + (SN(p) ? MN[p.pk] : (p.u ? "menos de " + coma(p.l) : E.n + "+") + " " + esc((MN[p.pk] || p.pk).toLowerCase())) + '</b></div><div class="sub">No lo encuentro en la planilla de ESPN: marcala vos. <button class="btn s" data-man="g" data-k="' + esc(U.pataK(p)) + '">✓ Salió</button><button class="btn s" data-man="p" data-k="' + esc(U.pataK(p)) + '">✕ No salió</button><button class="btn s" data-man="n" data-k="' + esc(U.pataK(p)) + '">No jugó</button></div></div>';
    const dot = E.e == "✅" ? "ok" : E.e == "❌" ? "ko" : E.v != null ? "on" : "";
    const T3 = triDe(p, E), HC = p.pk == "eq_hcp", mk = esc((MN[p.pk] || p.pk).toLowerCase().replace(/^1º cuarto: (.*)$/, "$1 1ºC")), tit = SN(p) ? MN[p.pk] + (T3 && T3.falta ? (/^1 [a-z]+$/.test(T3.falta) ? " · falta " : " · faltan ") + T3.falta : "") : HC ? "hándicap " + hcTxt(p.l) + (E.v == null ? "" : E.v > 0 ? " · gana por " + E.v : E.v < 0 ? " · pierde por " + -E.v : " · empatado") : p.u ? "menos de " + coma(p.l) + " " + mk : E.n + "+ " + mk;
    const shirt = /^eq_/.test(p.pk) ? "" : A().cami(p.n, "", "s", fecha);
    if (E.v == null && !est0(E)) return '<div class="pt fut"><div class="ptn">' + shirt + '<span class="in"><b>' + esc(p.n) + novDe(p.n) + '</b><span class="sub">' + (p.u ? '<em class="uf">▼</em> ' : '') + tit + (shirt && A().eqDe(p.n) ? ' · ' + esc(U.corto(A().eqDe(p.n))) : '') + '</span></span></div></div>'; // todavía no empezó: un renglón, sin barra
    const mu = !est0(E) && margen(p, E); if (mu) return '<div class="pt on unp"><div class="ptn">' + shirt + '<span class="in"><b>' + esc(p.n) + (E.enc == 1 ? ' <i class="ec" title="En cancha"></i>' : E.enc === 0 ? ' <i class="ec no" title="En el banco"></i>' : '') + '</b><span class="sub"><em class="uf">▼</em> ' + tit + ' · lleva ' + E.v + '</span><span class="br"><i data-bk="u' + esc(p.n + p.pk + p.l) + '" style="color:' + mu.col + ';width:' + mu.pc + '%;background:' + mu.col + '"></i></span></span><span class="nv um" style="color:' + mu.col + '"><span data-nk="u' + esc(p.n + p.pk + p.l) + '" style="display:inline-block">' + mu.r + '</span><small>' + mu.txt + '</small></span></div></div>';
    // Solo lo esencial: cuánto lleva sobre cuánto necesita, y el color recién cuando ya jugó un rato
    const c = E.c || E.e, col = { "✅": "var(--ok)", "🟢": "var(--ok)", "🟡": "var(--am)", "🔴": "var(--ko)", "❌": "var(--ko)" }[c] || "", tope = p.u ? Math.floor(p.l) : E.n, av = String(E.t || "").split(" · ").filter(x => /⚠/.test(x)).join(" · ") || nvTxt(p, E);
    const val = SN(p) ? (E.e == "✅" ? "Sí" : E.e == "❌" ? "No" : T3 ? T3.hay : "—") : E.v == null ? "—" : HC && E.v > 0 ? "+" + E.v : E.v, pc = HC ? Math.max(0, Math.min(100, 50 + (E.v - p.l) * 2.5)) : Math.min(100, (E.v || 0) / (tope || 1) * 100);
    const ce = cerca(p, E); return '<div class="pt ' + dot + (ce ? " ya-casi" : "") + '"><div class="ptn">' + shirt + '<span class="in"><b>' + esc(p.n) + (E.fin ? '' : E.enc == 1 ? ' <i class="ec" title="En cancha"></i>' : E.enc === 0 ? ' <i class="ec no" title="En el banco"></i>' : '') + '</b><span class="sub">' + tit + (ce ? ' · <em class="fal">le ' + (ce == 1 ? "falta 1" : "faltan " + ce) + '</em>' : '') + (av ? ' · <span style="color:var(--am)">' + esc(av).replace("🚑", IC.amb) + '</span>' : '') + '</span>' +
      (T3 ? '<span class="tri">' + T3.X.map(x => { const c = x.v >= 10 ? "var(--ok)" : "var(--am)"; return '<span><span class="br">' + (x.v ? '<i data-bk="t' + esc(p.n + p.pk + x.u) + '" style="color:' + c + ';width:' + Math.min(100, x.v * 10) + '%;background:' + c + '"></i>' : '') + '</span><small' + (x.v >= 10 ? ' class="ok"' : '') + '><b>' + x.v + '</b>/10 ' + x.u + '</small></span>'; }).join("") + '</span>' : E.v == null || SN(p) ? "" : '<span class="br"><i data-bk="b' + esc(p.n + p.pk + p.l) + '" style="color:' + (col || "var(--mu)") + ';width:' + pc + '%;background:' + (col || "var(--tx)") + '"></i></span>') + '</span><span class="nv"' + (col ? ' style="color:' + col + '"' : '') + '>' + (E.e == "✅" ? '<i>✓</i>' : E.e == "❌" ? '<i>✕</i>' : "") + '<span data-nk="v' + esc(p.n + p.pk + p.l) + '" style="display:inline-block">' + val + '</span>' + (T3 ? '<small>/' + T3.k + '</small>' : SN(p) || HC ? "" : '<small>/' + tope + '</small>') + '</span></div></div>';
  }
  const abierto = t => t.cash == null && !t.patas.every(p => p.res || p.anul) && !t.patas.some(p => p.res == "p" && !p.anul);
  function jugRepetidos(nuevo) { const N = new Set(nuevo.patas.map(p => p.n)), r = new Set();
    TK.filter(t => t.id != nuevo.id && abierto(t)).forEach(t => t.patas.forEach(p => { if (!p.res && !p.anul && N.has(p.n)) r.add(p.n); })); return [...r]; }
  let PEST = ls("tkPest", ""); // pestaña de la lista de tickets
  let EXPO = 0, MNU = ""; document.addEventListener("toggle", e => { const mn = e.target.dataset && e.target.dataset.mnu; if (mn) MNU = e.target.open ? mn : MNU == mn ? "" : MNU; if (mn && e.target.open) e.target.scrollIntoView({ block: "nearest" }); if (e.target.closest && e.target.closest(".expo")) EXPO = e.target.open ? 1 : 0; }, true);
  function exposicion() { const c = {}; TK.filter(t => abierto(t) && !t.aj).forEach(t => { new Set(t.patas.filter(p => !p.res && !p.anul).map(p => p.n)).forEach(n => { c[n] = (c[n] || 0) + 1; }); });
    const r = Object.entries(c).filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]);
    if (!r.length) return ""; const eq = n => { const x = (A().st().data || []).find(p => p.n == n); return x ? " (" + esc(window.LP.corto ? window.LP.corto(x.eq) : x.eq) + ")" : ""; };
    const l = ([n, k]) => '<b>' + esc(n) + '</b>' + eq(n) + ' en ' + k;
    return '<div class="sub expo">'+IC.gente+' Los que más se repiten: ' + r.slice(0, 3).map(l).join(" · ") + ' tickets.' + (r.length > 3 ? '<details class="mas"' + (EXPO ? ' open' : '') + '><summary>Ver los ' + r.length + '</summary><div class="sub">' + r.slice(3).map(l).join(" · ") + '</div></details>' : '') + '</div>'; }
  /* 💵 Ofertas de cash out: guardo cada una con lo que la app calculaba en ese momento, para medir después cuánto recorta la casa */
  let OFT = 0;
  function anotarOferta(t, v, sinGuardar) { const p = premio(t), O = t.of || [], u = O[O.length - 1]; if (!(v > 0) || v > p * 1.05 || (u && u.v == v && Date.now() - u.t < 10 * 60000)) return;
    const s = estadoTicket(t); t.of = O.concat({ t: Date.now(), v, p: Math.round(p), ch: +chance(s, t).toFixed(4), g: s.g }).slice(-30); if (!sinGuardar) guardar(); }
  function ofertasHtml(t) { const O = (t.of || []).slice(-4); return O.length ? '<div class="sub" style="margin-top:5px">Anteriores: ' + O.map(o => new Date(o.t).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false }) + ' $' + Math.round(o.v).toLocaleString("es-AR") + ' (' + pcCh(o.v / o.p).replace("≈", "") + ')').join(" · ") + '</div>' : ""; }
  /* Deslizar para confirmar: hay que llevarlo hasta el final, un toque suelto no hace nada */
  function desliza(c, puede, hecho) { const b = c.querySelector("button"); let x0 = null, x = 0, W = 0, fin = 0; const pon = (v, t) => { x = v; c.classList.toggle("suelto", !!t); c.style.setProperty("--x", v + "px"); c.style.setProperty("--a", W ? v / W : 0); };
    const ok = () => { fin = 1; pon(W, 1); c.classList.add("ya"); c.querySelector("span").textContent = "Anotado"; b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>'; setTimeout(hecho, 520); };
    const mide = () => W = c.clientWidth - b.offsetWidth - 8;
    b.onpointerdown = e => { if (fin) return; mide(); window.VID.desliza(1); x0 = e.clientX; try { b.setPointerCapture(e.pointerId); } catch (_) { COMUN.anota("mide", _) } };
    b.onpointermove = e => { if (x0 != null && !fin) pon(Math.max(0, Math.min(W, e.clientX - x0))); };
    b.onpointerup = b.onpointercancel = e => { if (x0 == null || fin) return; x0 = null; window.VID.desliza(0); if (e.type == "pointerup" && x > W * .86 && puede()) ok(); else pon(0, 1); };
    b.onclick = e => { if (e.detail === 0 && !fin) { mide(); if (puede()) ok(); } }; /* teclado y lector de pantalla */ }
  /* Al abrir la pila los tickets salen de a uno; solo con el toque, no cuando la lista se actualiza */
  document.addEventListener("click", e => { const m = e.target.closest && e.target.closest("summary"), d = m && m.parentNode; if (!d || d.open || !d.matches("details.pila")) return; [...d.querySelectorAll(":scope>.tkt")].slice(0, 9).forEach((x, i) => x.style.setProperty("--i", i)); d.classList.add("abre"); setTimeout(() => d.classList.remove("abre"), 720); });
  let CLA = null;
  document.addEventListener("mantuvo", e => { const id = e.target.dataset.tkx; if (!id) return; const t = TK.find(x => x.id == id); if (!t) return; TK = TK.filter(x => x.id != id); MNU = null; FREN[id] = Date.now() + 6500; guardar(); clearTimeout(syncT); syncT = setTimeout(subir, 7000); ticketsCard(); A().tabsUpd && A().tabsUpd();
    COMUN.aviso("Ticket borrado", "Deshacer", () => { delete FREN[id]; SP.del = SP.del.filter(i => i != id); if (SP.env) delete SP.env["-" + id]; if (!TK.some(x => x.id == id)) TK.push(t); guardar(); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }); });
  /* Si llegó un dato mientras tenía el dedo puesto, la lista se dibuja recién al soltar */
  let PENDE = 0; document.addEventListener("libre", () => { if (PENDE && !BORR && !CASHED && !window.VID.ocupado()) { PENDE = 0; ticketsCard(); } });
  /* Ticket recién completado: después del festejo se queda unos segundos en vivo, con una vuelta de luz, y recién ahí pasa a Terminados */
  const REC = {}, redib = ms => setTimeout(() => { if (!BORR && !CASHED) ticketsCard(); }, ms);
  const verRec = id => { A().irTab("tk"); if (REC[id]) { PEST = "viv"; REC[id].luz = Date.now(); REC[id].hasta = Date.now() + 9000; } else PEST = "fin"; if (!BORR && !CASHED) ticketsCard(); redib(2600); redib(9100); const d = document.querySelector('.tkt[data-tid="' + id + '"]'); if (d) d.scrollIntoView({ block: "center" }); };
  const luzRec = (id, tit, pago, tot) => { const R = REC[id]; if (!R) return; R.luz = Date.now(); R.hasta = Date.now() + 9000; window.VID.isla(tit, "¡Ticket completo! Cobrás " + pago, tot, tot, () => verRec(id)); redib(0); redib(2600); redib(9100); };
  let PREV = null, PATOK = null;
  function ticketsCard() {
    const e = $("tickets"); if (!e) return; if (window.VID && window.VID.ocupado && window.VID.ocupado()) { PENDE = 1; return; }
    const cerrado = t => t.cash != null || t.patas.every(p => p.res || p.anul) || estadoTicket(t).fin == "perdido";
    const $m = x => "$" + Math.round(x).toLocaleString("es-AR");
    const act = TK.filter(t => !cerrado(t)), hist = TK.filter(cerrado);
    vis = act;
    const ST = {}; TK.forEach(t => { const s = estadoTicket(t); s.ch = chance(s, t); ST[t.id] = s; });
    const cuenta = L => { L = L.filter(t => !t.aj); let ap = 0, co = 0; const fil = L.map(t => { const s = ST[t.id], st = t.bono ? 0 : (t.monto || 0);
        const c = s.fin == "cash" ? t.cash : s.fin == "devuelto" ? st : s.fin == "ganado" ? premio(t) - (t.bono ? (t.monto || 0) : 0) : 0; ap += st; co += c;
        return '<div class="cl"><span>' + esc(t.casa || "Ticket") + (t.cuota ? ' @' + cuo(t.cuota) : '') + (t.bono ? ' <span class="sub">(bono)</span>' : '') + '<br><span class="sub">' + (s.fin == "cash" ? "cash out" : s.fin == "devuelto" ? "devuelto" : s.fin == "ganado" ? "ganado" + (faltaCobro(t) ? ", falta cuánto cobraste" : "") : "perdido") + '</span></span><span>' + $m(st) + '</span><span>' + $m(c) + '</span><span style="color:' + (c - st >= 0 ? "var(--ok)" : "var(--ko)") + '">' + (c - st >= 0 ? "+" : "−") + $m(Math.abs(c - st)) + '</span></div>'; });
      return { ap, co, res: co - ap, fil }; };
    const resTxt = r => '<b style="color:' + (r > 0 ? "var(--ok)" : r < 0 ? "var(--ko)" : "inherit") + '">' + (r > 0 ? "+" : r < 0 ? "−" : "") + $m(Math.abs(r)) + '</b>';
    const jor = hist.filter(t => t.fecha == hoy()), CJ = cuenta(jor);
    let apO = 0, potO = 0; act.forEach(t => { if (t.monto && !t.aj) { apO += t.bono ? 0 : t.monto; potO += t.cuota ? premio(t) : 0; } });
    const bal = (jor.length || act.length) ? '<div class="bal" style="--kb:' + (CJ.res < 0 ? "var(--ko)" : "var(--ok)") + '">' + (jor.length ? '<span class="sub">Resultado de hoy</span><span class="gr" data-nk="bal">' + (CJ.res < 0 ? "−" : "+") + $m(Math.abs(CJ.res)) + '</span><div class="dos"><span><span class="sub">Apostado</span><b>' + $m(CJ.ap) + '</b></span><span><span class="sub">Cobrado</span><b>' + $m(CJ.co) + '</b></span></div>' +
        '<details class="cta"><summary class="sub">Ver la cuenta ticket por ticket</summary><div class="cl ch"><span>Ticket</span><span>Apostado</span><span>Cobrado</span><span>Resultado</span></div>' + CJ.fil.join("") + '<div class="sub" style="margin-top:6px">Si un monto no coincide, editá ese ticket. Las apuestas con bono no cuentan como plata apostada.</div></details>'
        : '<span class="sub" style="grid-column:1/-1">Todavía no terminó ningún ticket de esta jornada.</span>') +
      (act.length ? '<span class="sub balo">En juego: ' + $m(apO) + ' en ' + act.length + (act.length == 1 ? ' ticket' : ' tickets') + (potO ? ' · si salen todos cobrás ' + $m(potO) : '') + (jor.length && apO ? '<br>Si se pierde todo lo abierto, el día cierra en ' + resTxt(CJ.res - apO) : '') + '</span>' : '') + '</div>' : "";
    if (window.CAJA && $("caja")) { const c = CAJA.propia("nba", TK.map(t => CAJA.deNba(t, ST[t.id].fin))), k = $("caja"); if (TK.length && k._h !== c) { k._h = c; k.innerHTML = c; } }
    CLA = () => { const q = $("cla"), x = claudeHtml(); if (q && q._h !== x) { q._h = x; q.innerHTML = x; } };
    let h = '<div class="glass card"><div class="estado"><b>'+IC.tk+' Mis tickets</b><span class="sub">' + (TK.length ? TK.length + " guardados" : "") + '</span></div>' +
      (TK.length ? '' : '<div class="sub">Subí la captura de tu apuesta (Betano, bet365, Stake…) y la sigo en vivo.</div>') +
      syncHtml() + '<div class="subz' + (LB && (LB.e == "mando" || LB.e == "leo") ? " lee" : "") + '"><div id="lecbC">' + lecbHtml() + '</div><div class="subir"><label class="btn"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.500A2.500 2.500 0 0 1 6.500 6H8l1.500-2h5L16 6h1.500A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.300" r="3.500"/></svg>Subir ticket<input type="file" id="tkFile" accept="image/*,video/*" multiple hidden></label><button class="btn s" id="tkManual">A mano</button></div><div class="sub" id="tkMsg">' + esc(LECT) + '</div></div>' + bal +
      (() => { const L = A().st().LIVE, rt = L && L.rt && Date.now() - L.ts < 90000, hay = L && L.games && L.games.length && Date.now() - L.ts < 6 * 3600000;
        return '<div class="tkbar">' + (hay ? '<span class="sub">' + (rt ? '<b style="color:var(--ok)">'+IC.rayo+' Tiempo real</b> · ESPN · cada 20 s' : 'Datos del robot de ' + A().hace(L.ts)) + '</span>' : '<span></span>') +
          (act.length ? '<button class="btn s" id="tkAll">' + (act.some(t => OPN[t.id]) ? "Contraer todo" : "Expandir todo") + '</button>' : "") + '</div>'; })();
    if (BORR) h += editor();
    // ¿Algún partido del ticket se está jugando ahora? → arriba, en "En vivo"
    const LV = liveDe(A().st()), juegaAhora = t => t.patas.some(p => { if (p.res || p.anul) return false; const g = juegoDe(p.n, p.f || t.fecha); if (!g || !LV) return false;
      const lg = LV.games.find(x => (g.id && x.id == g.id) || (x.a == g.a && x.b == g.b)); if (!lg) return false; const m = A().marcador(lg); return !/final/i.test(m.est || lg.cabeza || "") && !/previa/i.test(m.est || ""); });
    // Hora del próximo partido que falta: los que ya se cumplieron no cuentan
    const hora = t => { const pe = t.patas.filter(p => !p.res && !p.anul), hs = (pe.length ? pe : t.patas).map(p => (juegoDe(p.n, p.f || t.fecha) || {}).hora).filter(Boolean).sort((a, b) => oH(a) < oH(b) ? -1 : 1); return hs[0] || "99"; };
    const oH = h => h && +h.split(":")[0] < 6 ? "3" + h : h || "99"; // 00:00 va después de 23:30
    const porCh = (a, b) => (b.aseg || 0) - (a.aseg || 0) || (ST[b.id].ch - ST[a.id].ch) || (ST[a.id].tot - ST[a.id].g) - (ST[b.id].tot - ST[b.id].g) || (b.id > a.id ? 1 : -1);
    const VIV = act.filter(juegaAhora).sort(porCh), PRX = act.filter(t => !juegaAhora(t)).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0) || (oH(hora(a)) < oH(hora(b)) ? -1 : oH(hora(a)) > oH(hora(b)) ? 1 : 0) || porCh(a, b));
    const orden = VIV.concat(PRX), vivoSet = new Set(VIV.map(t => t.id));
    const pausaDe = t => { for (const p of t.patas) { if (p.res || p.anul) continue; const g = juegoDe(p.n, p.f || t.fecha); const lg = g && LV && LV.games.find(x => (g.id && x.id == g.id) || (x.a == g.a && x.b == g.b)); if (lg && lg.pausa) return lg.pausa; } return ""; };
    // Etiqueta de los tickets que son todos "menos"
    const underTag = t => !t.patas.length ? "" : (t.patas.every(p => /^1q_/.test(p.pk)) ? '<span class="utag q1">1º cuarto</span>' : "") + (t.patas.every(p => p.u) ? '<span class="utag">Under</span>' : "") + (t.cl ? '<span class="utag cl">' + (t.cl == 1 ? "Armó Claude" : "Recomendó Claude") + '</span>' : "");
    /* Lo que armó o recomendó Claude, separado de lo tuyo. Se compara desde el primer ticket marcado */
    const claudeHtml = () => { const M = TK.filter(t => t.cl && !t.aj); if (!M.length) return ""; const d0 = M.reduce((a, t) => t.fecha < a ? t.fecha : a, "9999"), fd = d0.slice(8) + "/" + d0.slice(5, 7);
      const fila = (tt, L) => { if (!L.length) return ""; const o = { n: 0, g: 0, c: 0, ap: 0, co: 0, ej: 0, na: 0 }; L.forEach(t => { const f = ST[t.id].fin, x = CAJA.deNba(t, f); if (!x) return; if (x.ej != null) { o.ej += x.ej; o.na++; return; } o.n++; o.ap += x.ap; o.co += x.co; if (f == "ganado") o.g++; if (f == "cash") o.c++; }); const r = o.co - o.ap;
        return '<div class="r"><b>' + tt + '</b>' + (o.n ? resTxt(r) : '<b>–</b>') + '<span class="sub">' + (o.n ? 'Salieron ' + o.g + ' de ' + o.n + (o.c ? ' y cerraste ' + o.c : '') + '. Pusiste ' + $m(o.ap) + (o.ap ? ': por cada $100 volvieron $' + Math.round(o.co / o.ap * 100) : '') : 'Todavía no terminó ninguno') + (o.na ? '. En juego: ' + $m(o.ej) + ' en ' + o.na : '') + '</span></div>'; };
      const D = TK.filter(t => t.fecha >= d0 && !t.aj), n = M.filter(t => ST[t.id].fin).length;
      return '<div class="glass card cla"><b>Con Claude y por tu cuenta</b><div class="sub">Desde el ' + fd + '</div>' + fila("Los que armó Claude", D.filter(t => t.cl == 1)) + fila("Los que te recomendó", D.filter(t => t.cl == 2)) + fila("Por tu cuenta", D.filter(t => !t.cl)) + (n < 30 ? '<div class="sub" style="margin-top:8px">Van ' + n + ' terminados con Claude: son pocos para sacar conclusiones. Con 30 ya dice algo.</div>' : '') + '</div>'; };
    // Las patas juntas por partido y en orden de horario: así las ve la lista y así van también las barritas
    const gruposDe = (t, s) => { const G = [], idx = {}; t.patas.forEach((p, i) => { const g = juegoDe(p.n, p.f || t.fecha), k = g ? g.k : "?"; if (idx[k] == null) { idx[k] = G.length; G.push({ g, patas: [] }); } G[idx[k]].patas.push([p, s.E[i]]); });
      return G.sort((a, b) => oH(a.g && a.g.hora) < oH(b.g && b.g.hora) ? -1 : oH(a.g && a.g.hora) > oH(b.g && b.g.hora) ? 1 : 0); };
    // Una luz por pata: se llena con lo que lleva y queda encendida cuando cumple
    const segsDe = (t, s) => s.E.length > 12 ? "" : '<div class="segs">' + gruposDe(t, s).flatMap((G, gi) => G.patas.map(([p, e], i) => { const j = gi && !i, ok = e.e == "✅", ko = e.e == "❌", hc = p.pk == "eq_hcp", t3 = triDe(p, e), ux = !ok && !ko && !e.anul && margen(p, e); if (ux) return '<i class="un' + (j ? ' j' : '') + '" style="--q:' + ux.pc + '%;--kq:' + ux.col + '"></i>'; return '<i' + (ok || j ? ' class="' + (ok ? 'ok' : '') + (j ? ' j' : '') + '"' : '') + ' style="--q:' + (ok || ko ? 100 : t3 ? t3.pc : e.v == null ? 0 : hc ? (e.e == "🟢" ? 70 : 25) : e.n && e.v ? Math.max(6, Math.min(100, e.v / e.n * 100)) : 0) + '%;--kq:' + (ok ? "var(--ok)" : ko ? "var(--ko)" : (e.c || e.e) == "🔴" ? "var(--ko)" : (e.c || e.e) == "🟢" ? "var(--ok)" : "var(--am)") + '"></i>'; })).join("") + '</div>';
    // Cerrado ocupa dos renglones: casa, cuota, cómo va y la chance. Abierto se ve entero
    // Qué tan cerca quedó un perdido, sin tener que abrirlo
    const pelo = (t, s) => { if (s.fin != "perdido") return ""; const M = t.patas.map((p, i) => [p, s.E[i]]).filter(([p, e]) => e.e == "❌" && !p.anul); if (!M.length) return ""; const ap = p => p.n.split(" ").slice(-1)[0].replace(/^(Jr\.?|III|II)$/, p.n.split(" ").slice(-2)[0]), num = (p, e) => e.v != null && !SN(p) && p.pk != "eq_hcp" && p.pk != "otro", fa = ([p, e]) => num(p, e) ? (p.u ? e.v - Math.floor(p.l) : e.n - e.v) : 9;
      return '<div class="pelo">' + (M.length == 1 ? fa(M[0]) == 1 ? "Por un pelo: " : "Se cayó por una: " : "No salieron: ") + M.slice(0, 3).map(([p, e]) => esc(ap(p)) + (num(p, e) ? " " + e.v + (p.u ? ", era menos de " + coma(p.l) : " de " + e.n) : "")).join(" · ") + (M.length > 3 ? " y " + (M.length - 3) + " más" : "") + '</div>'; };
    const compacto = (t, s, dots, pend, pago, chTxt) => { const act1 = !s.fin && t.cash == null, neto = (s.fin == "cash" ? t.cash : s.fin == "devuelto" ? (t.bono ? 0 : t.monto || 0) : s.fin == "ganado" ? premio(t) - (t.bono ? t.monto || 0 : 0) : 0) - (t.bono ? 0 : t.monto || 0);
      const der = act1 ? (vivoSet.has(t.id) ? (s.tot - s.g <= 2 && pend ? pend : s.g + " de " + s.tot) : hora(t) != "99" ? IC.hora + " " + esc(U.salto(hora(t))) : "") : { cash: "cash out", ganado: faltaCobro(t) ? "falta cuánto cobraste" : "ganado", perdido: "perdido", devuelto: "devuelto" }[s.fin] || "";
      const segs = segsDe(t, s);
      return '<div class="tkc"><div class="iz"><div>' + casaTag(t.casa) + underTag(t) + (t.aseg ? '<span class="asg">Asegurada</span>' : '') + '<span class="cder">' + der + '</span></div><div><b class="cu">' + cuo(t.cuota) + '</b><span class="pg">' + (t.monto ? "$" + Math.round(t.monto).toLocaleString("es-AR") + (act1 && pago ? ' a <b>' + pago + '</b>' : "") : "") + '</span></div>' + (act1 ? segs : pelo(t, s)) + '</div>' + (act1 ? aroTk(s, t) : '<span class="neto">' + (t.aj ? IC.gente : resTxt(neto)) + '</span>') + '</div>'; };
    const aroTk = (s, t) => s.fin || t.cash != null ? '' : '<span class="aro" style="--p:' + Math.max(1, Math.round(s.ch * 100)) + ';--k:' + (s.ch >= .5 ? "var(--ok)" : s.ch >= .2 ? "var(--am)" : "var(--ko)") + '"><b>' + pcCh(s.ch).replace("≈", "").replace("menos de ", "&lt;").replace("%", "<small>%</small>") + '</b></span>';
    for (const id in REC) if (REC[id].hasta < Date.now()) delete REC[id];
    // Festejo cuando un ticket pasa a ganado o cobrado con la app abierta
    if (PREV) for (const t of TK) { const f = ST[t.id].fin; if ((f == "ganado" || f == "cash") && PREV[t.id] === "" && !t.aj && window.VID) { const c = f == "cash" ? t.cash : premio(t); const g = c > (t.monto || 0), lu = f == "ganado" && t.monto, ult = t.patas.filter((p, i) => PATOK && PATOK[t.id + "|" + i] === 0).pop(), fin = () => { if (lu) luzRec(t.id, ult && ult.pk != "otro" && ult.pk != "eq_hcp" ? ult.n + (SN(ult) || ult.u ? "" : ", " + (Math.floor(ult.l) + 1) + "+ " + (MN[ult.pk] || ult.pk).toLowerCase().replace(/^1º cuarto: (.*)$/, "$1 1ºC")) : t.casa + " a " + cuo(t.cuota), $m(c), ST[t.id].tot); };
        if (lu) REC[t.id] = { luz: 0, hasta: Date.now() + 30000 }; if (g) window.VID.gano(c, t.casa + " a " + cuo(t.cuota) + (f == "cash" ? ", cash out" : ""), fin); else fin(); } }
    // Isla: un jugador que cumple con la app abierta. Si está en varios tickets avisa una sola vez, con el que esté más cerca
    { const N = {}, nv = {}; for (const t of act) if (vivoSet.has(t.id) && !t.aj && ST[t.id].fin != "ganado") ST[t.id].E.forEach((e, i) => { const p = t.patas[i], k = t.id + "|" + i, ok = e.e == "✅" ? 1 : 0; N[k] = ok; if (PATOK && PATOK[k] === 0 && ok && !p.anul && !p.u && p.pk != "eq_hcp") { const j = p.n + p.pk + p.l, f = ST[t.id].tot - ST[t.id].g; if (!nv[j] || f < nv[j].f) nv[j] = { f, p, t }; } });
      PATOK = N; if (window.VID && window.VID.isla) Object.values(nv).slice(0, 3).forEach(({ f, p, t }) => { const x = (A().st().data || []).find(q => window.LP.sameName(q.n, p.n)), tb = LV && LV.games.flatMap(g => g.tablas || []).find(t => t.rows.some(r => window.LP.sameName(r[0], p.n))), cod = x ? x.eq : tb && tb.eq, eq = cod ? window.LP.corto(cod) : ""; window.VID.isla(p.n + (SN(p) ? "" : ", " + (Math.floor(p.l) + 1) + "+ " + (MN[p.pk] || p.pk).toLowerCase().replace(/^1º cuarto: (.*)$/, "$1 1ºC")), (eq ? eq + " · " : "") + (f ? (f == 1 ? "Falta 1" : "Faltan " + f) + " para " + $m(premio(t)) : "¡Ticket completo!"), ST[t.id].g, ST[t.id].tot); }); }
    PREV = Object.fromEntries(TK.map(t => [t.id, ST[t.id].fin || ""]));
    const tkHtml = t => { const s = ST[t.id];
      const pago = t.monto && t.cuota ? "$" + Math.round(premio(t)).toLocaleString("es-AR") : "";
      const col = s.fin == "cash" ? "var(--ok)" : s.fin == "perdido" ? "var(--ko)" : s.fin == "ganado" ? "var(--ok)" : "var(--mu)";
      const grupos = gruposDe(t, s);
      const dots = grupos.flatMap(G => G.patas).map(([, e]) => '<i class="dt ' + (e.anul ? "an" : e.e == "✅" ? "ok" : e.e == "❌" ? "ko" : e.v != null ? "on" : "") + '"></i>').join("");
      const pend = t.cash == null && !s.fin ? t.patas.map((p, i) => [p, s.E[i]]).filter(([p, e]) => e.v != null && e.e != "✅" && e.e != "❌" && !e.anul).map(([p, e]) => esc(p.n.split(" ").slice(-1)[0].replace(/^(Jr\.?|III|II)$/, p.n.split(" ").slice(-2)[0])) + " " + (SN(p) ? (e.tri ? e.tri.join("/") : MN[p.pk].toLowerCase()) : p.pk == "eq_hcp" ? (e.v > 0 ? "gana por " + e.v : e.v < 0 ? "pierde por " + -e.v : "empatado") : e.v + "/" + e.n)).slice(0, 4).join(" · ") : "";
      const chTxt = !s.fin && t.cash == null ? '<span class="chp" style="color:' + (s.ch >= .5 ? "var(--ok)" : s.ch >= .2 ? "var(--am)" : "var(--ko)") + '">' + pcCh(s.ch) + ' de salir</span>' : "";
      return '<details class="tkt' + (vivoSet.has(t.id) ? " vivo" : "") + (t.aseg ? " aseg" : "") + (REC[t.id] && Date.now() - REC[t.id].luz < 2500 ? " gano-luz" : "") + (s.fin == "ganado" ? " salio" : !s.fin && t.cash == null && s.tot > 1 && s.tot - s.g == 1 && vivoSet.has(t.id) ? " una" : "") + '" data-tid="' + t.id + '"' + (OPN[t.id] ? " open" : "") + '><summary>' + compacto(t, s, dots, pend, pago, chTxt) + '<div class="tkh"><span><span class="chev">›</span>' + casaTag(t.casa) + underTag(t) + (vivoSet.has(t.id) ? (A().sinSenal && A().sinSenal() ? '<span class="envivo ss">Sin señal</span>' : pausaDe(t) ? '<span class="envivo pz">' + esc(pausaDe(t).toUpperCase()) + '</span>' : '<span class="envivo"><i class="rd"></i>EN VIVO</span>') : '') + (t.aj ? ' <span class="sub">'+IC.gente+' ajeno</span>' : '') + '</span><span class="q">' + cuo(t.cuota) + '</span></div>' + (t.aseg ? '<div style="margin-top:14px"><span class="asg">Asegurada</span></div>' : '') +
        '<div class="tkp"><span>' + (t.monto ? '$' + t.monto.toLocaleString("es-AR") + (t.bono ? ' bono' : '') + (pago && t.cash == null && s.fin != "perdido" ? (s.fin == "ganado" ? ' y cobraste<b>' : ' para cobrar<b>') + pago + '</b>' : '') : '') + '</span>' + aroTk(s, t) + '</div>' + (s.fin == "perdido" ? "" : segsDe(t, s)) + '<div class="dts">' + dots + '</div>' + (pend ? '<div class="sub pend">' + pend + '</div>' : '') +
        (vivoSet.has(t.id) && t.fecha == hoy() ? '' : '<div class="tks"><span style="color:' + col + ';font-weight:700">' + (!vivoSet.has(t.id) && !s.fin && t.cash == null && !s.E.some(e => e.v != null) && hora(t) != "99" ? IC.hora + " Empieza " + esc(U.salto(hora(t))) : s.txt) + (t.aseg && s.fin == "perdido" ? ' <span class="sub" style="font-weight:600">· asegurada: fijate la devolución</span>' : '') + (s.fin == "cash" ? ' <span class="sub" style="font-weight:500">· si seguía: ' + s.base.replace(/^\S+ /, "") + '</span>' : "") + '</span><span class="sub">' + (t.fecha == hoy() ? '' : t.fecha.slice(8) + "/" + t.fecha.slice(5, 7)) + '</span></div>') + '</summary>' +
        grupos.map(G => '<div class="blk">' + (cajaJuego(G.g) || "") + G.patas.map(([p, E]) => pataHtml(p, E, t.fecha)).join("") + '</div>').join("") +
        (t.cash != null ? '<div class="tkm"><span class="sub">Cobraste con cash out</span><b style="color:var(--ok)">$' + Math.round(t.cash).toLocaleString("es-AR") + (t.monto ? ' (' + (t.cash >= t.monto ? "+" : "−") + '$' + Math.abs(Math.round(t.cash - t.monto)).toLocaleString("es-AR") + ')' : "") + '</b></div>' : "") +
        (CASHED == t.id ? '<div class="cashf"><input id="cashIn" inputmode="decimal" placeholder="Cuánto te ofrecen"><div class="desl" id="cashSl"><i></i><span>Deslizá si ya cobraste</span><button id="cashOk" aria-label="Ya cobré"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.500 6l6 6-6 6"/></svg></button></div><button class="btn s" id="cashNo">Cancelar</button></div><div class="cashc" id="cashC">Poné lo que te ofrece la casa y lo comparo con lo que vale tu ticket ahora.</div>' : "") +
        '<div class="tkf">' + (t.cash != null ? '<button class="btn s" data-cashx="' + t.id + '">↩️ Quitar cash out</button>' : CASHED == t.id ? "" : '<button class="btn s" data-cash="' + t.id + '">Cash out</button>') +
        '<details class="mnu" data-mnu="' + t.id + '"' + (MNU == t.id ? " open" : "") + '><summary class="btn s" aria-label="Más opciones">⋯</summary><span><button class="btn s" data-tke="' + t.id + '">' + IC.lapiz + ' Editar</button><button class="btn s" data-tkc="' + t.id + '">' + (t.cl ? 'Quitar la marca de Claude' : 'Fue idea de Claude') + '</button><button class="btn s mant" data-tkx="' + t.id + '">' + IC.bas + '<span>Borrar</span></button></span></details></div></details>';
    };
    const secT = (t, n) => '<div class="sec tksec">' + t + ' <span class="cnt">' + n + '</span></div>';
    // Una lista por vez: en vivo, próximos o terminados
    TK.filter(t => REC[t.id] && !VIV.includes(t)).forEach(t => VIV.unshift(t));
    const PES = [["viv", "En vivo", VIV.length], ["prx", "Próximos", PRX.length], ["fin", "Terminados", hist.length]], hayP = k => (PES.find(x => x[0] == k) || [])[2] > 0;
    // 🏟️ Portada: el ticket en vivo que está más cerca de salir, con lo que falta en grande. Solo con alguna pata adentro y datos frescos
    // 💡 La cancha se prende con el ticket: cuatro reflectores en proporción a las patas que ya entraron; completo, se enciende el aro
    const esc4 = s => { const L = s.tot ? s.g / s.tot * 4 : 0, o = i => { const x = Math.max(0, Math.min(1, L - i)); return x ? (.35 + .65 * x).toFixed(2) : "0"; }; return '<div class="esc' + (s.g >= s.tot ? " lleno" : "") + '" style="--l:' + (L / 4).toFixed(2) + '" aria-hidden="true"><i class="os"></i><i class="pi"></i>' + [0, 1, 2, 3].map(i => '<i class="hz h' + (i + 1) + '" style="opacity:' + o(i) + '"></i>').join("") + '<i class="ni"></i><i class="fi"></i><i class="fl"></i><i class="fl f2"></i></div>'; };
    const portada = () => { if (BORR || CASHED || (A().sinSenal && A().sinSenal())) return ""; const R = VIV.find(t => REC[t.id] && !t.aj && t.cuota && ST[t.id].fin == "ganado"), t = R || VIV.filter(t => !t.aj && !REC[t.id] && t.cuota && ST[t.id].g > 0 && ST[t.id].tot > ST[t.id].g && ST[t.id].fin == "").sort((a, b) => ST[b.id].ch - ST[a.id].ch)[0]; if (!t || !R && ST[t.id].ch < .02) return "";
      const s = ST[t.id], f = s.tot - s.g, M = t.patas.map((p, i) => [p, s.E[i]]).filter(([p, e]) => !p.anul && !e.anul && e.e != "✅" && e.e != "❌"), num = ([p, e]) => e.v != null && !p.u && !SN(p) && p.pk != "eq_hcp" && p.pk != "otro", X = M.filter(num).sort((a, b) => b[1].v / b[1].n - a[1].v / a[1].n)[0] || M[0] || R && [t.patas[t.patas.length - 1], s.E[s.E.length - 1]]; if (!X) return "";
      const [p, e] = X, g = juegoDe(p.n, p.f || t.fecha), lg = g && LV && LV.games.find(x => (g.id && x.id == g.id) || (x.a == g.a && x.b == g.b)), m = lg && A().marcador(lg), mk = (MN[p.pk] || p.pk).toLowerCase().replace(/^1º cuarto: (.*)$/, "$1 1ºC");
      return '<section class="port" data-port="' + t.id + '" role="button" tabindex="0" aria-label="Ver el ticket que está más cerca">' + esc4(s) + '<div class="po-t"><small>' + (R ? "Salió completo" : f == 1 ? "Te falta" : "Te faltan") + '</small><b><span class="po-n">' + (R ? s.g + "/" + s.tot : f) + '</span><em>' + (R ? "" : f == 1 ? "pata" : "patas") + '</em></b><small>' + (t.monto ? (R ? "cobrás " : "para cobrar ") + $m(premio(t)) : "para los " + cuo(t.cuota)) + '</small></div><div class="po-p"><i></i><span>' + esc(p.n) + (R ? " · ✓ adentro" : num(X) ? " · <b>" + e.v + "</b> de " + e.n + " " + esc(mk) : e.tri ? " · " + e.tri[0] + " pts, " + e.tri[1] + " reb, " + e.tri[2] + " ast" : g && g.hora && !m ? " · " + esc(U.salto(g.hora)) : "") + '</span></div><div class="po-g"><div class="po-a"><span>' + (g ? esc(window.LP.corto(g.a) + " - " + window.LP.corto(g.b)) : s.tot + " patas") + '</span>' + casaTag(t.casa) + '</div><div class="po-b"><i style="width:' + Math.round(s.g / s.tot * 100) + '%"></i></div><div class="po-l"><span>' + s.g + " de " + s.tot + ' adentro</span><span>' + (m ? esc(m.det || m.est || "") : g && g.hora ? IC.hora + " " + esc(U.salto(g.hora)) : "") + '</span></div><div class="po-c"><div><span>Pusiste</span><b>' + (t.monto ? $m(t.monto) : "–") + '</b></div><div><span>Chance</span><b>' + pcCh(s.ch).replace("≈", "") + '</b></div><div><span>Cuota</span><b>' + cuo(t.cuota) + '</b></div></div></div></section>'; };
    let pes = PEST && hayP(PEST) ? PEST : (PES.find(x => x[2] > 0) || PES[0])[0];
    if (TK.length) h += '<div class="tkseg">' + PES.map(x => '<button data-pest="' + x[0] + '"' + (x[0] == pes ? ' class="on"' : '') + (x[2] ? '' : ' disabled') + '>' + x[1] + ' <b>' + x[2] + '</b></button>').join("") + '</div>';
    if (pes != "fin") { const L = pes == "viv" ? VIV : PRX; const sinCh = pes == "viv" ? L.filter(t => (ST[t.id].ch < .001 || ST[t.id].ch < .03 && ST[t.id].ch * (t.cuota || 0) < .4) && !t.aseg) : [], con = L.filter(t => !sinCh.includes(t));
      h += L.length ? con.map(tkHtml).join("") : '<div class="sub vacio">No tenés tickets en juego.</div>';
      if (sinCh.length) h += '<details class="hday pila' + (sinCh.length > 2 ? " p3" : sinCh.length > 1 ? " p2" : "") + '" data-tid="__sin"' + (OPN.__sin ? " open" : "") + '><summary><span><b>Casi sin chance</b> <span class="sub">· ' + sinCh.length + (sinCh.length == 1 ? " ticket" : " tickets") + '</span></span><span class="sub">$' + Math.round(sinCh.reduce((a, t) => a + (t.aj || t.bono ? 0 : t.monto || 0), 0)).toLocaleString("es-AR") + '</span></summary>' + sinCh.map(tkHtml).join("") + '</details>'; h += exposicion(); }
    else { const dias = {}; hist.forEach(t => (dias[t.fecha] = dias[t.fecha] || []).push(t));
      const F = Object.keys(dias).sort().reverse().slice(0, 30), DN = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
      h += F.map((f, k) => { const L = dias[f], C = cuenta(L), d = new Date(f + "T12:00:00"), ab = OPN["__d" + f] == null ? !k : OPN["__d" + f], ord = t => ST[t.id].fin == "cash" || ST[t.id].fin == "ganado" ? 0 : 1;
          return '<details class="hday" data-tid="__d' + f + '"' + (ab ? " open" : "") + '><summary><span><b>' + DN[d.getDay()] + ' ' + f.slice(8) + '/' + f.slice(5, 7) + '</b> <span class="sub">· ' + L.length + (L.length == 1 ? ' ticket' : ' tickets') + '</span></span>' + resTxt(C.res) + '</summary>' +
            L.slice().sort((a, b) => ord(a) - ord(b) || (b.id > a.id ? 1 : -1)).map(tkHtml).join("") + '</details>'; }).join(""); }
    // Mirando la lista, cambio solo lo que cambió: rehacerla cada 20 segundos achicaba la página un instante y el iPhone saltaba para arriba
    h = (pes == "viv" ? portada() : "") + h; const edita = !!(BORR || CASHED); if (!edita && !e._ed && e.firstChild) { const di = () => A().pinta(e, h + '</div>'); window.VID && window.VID.acomoda ? window.VID.acomoda(e, di) : di(); } else { e._h = null; e.innerHTML = IC.pinta(h + '</div>'); } e._ed = edita; bindSync();
    { const P = e.querySelector(".port"); if (P) { const y = () => { const alto = P.getBoundingClientRect().top + window.scrollY + (parseFloat(getComputedStyle(P).getPropertyValue("--hy")) || 0); if (alto > 0 && alto < 420) e.style.setProperty("--hyp", Math.round(alto) + "px"); }; y(); P.onclick = () => { const id = P.dataset.port, d = [...e.querySelectorAll(".tkt")].find(x => x.dataset.tid == id); if (!d) return; d.open = true; OPN[id] = 1; d.scrollIntoView({ behavior: "smooth", block: "start" }); }; P.onkeydown = ev => { if (ev.key == "Enter") P.onclick(); }; } }
    e.querySelectorAll("[data-pest]").forEach(b => b.onclick = () => { PEST = b.dataset.pest; lsw("tkPest", PEST); const y = b.getBoundingClientRect().top; ticketsCard(); const n = document.querySelector('[data-pest="' + PEST + '"]'); if (n) window.scrollBy(0, n.getBoundingClientRect().top - y); });
    const msg = t => { const m = $("tkMsg"); if (m) m.textContent = t; };
    if ($("lecX")) $("lecX").onclick = cierraLB;
    $("tkFile").onchange = async ev => { const f = [...ev.target.files]; if (!f.length) return;
      if (ls("ghTok", "")) { try { await leerConClaude(f); return; } catch (x) { LB = null; pintaLB(); msg("🤖 " + (x.message || x) + " Leo con el lector común…"); } }
      try { const G = await ocrVarios(f, msg); COLA = G.slice(1).map(r => Object.assign({ fecha: hoy() }, r)); BORR = Object.assign({ fecha: hoy() }, G[0]);
        if (!BORR.patas.length) { BORR.patas = [{ n: "", pk: "pts", l: 9.5, dudosa: true }]; msg("No reconocí jugadores: cargalos a mano abajo."); }
        else msg(G.length > 1 ? "Encontré " + G.length + " tickets distintos. Este es el 1 de " + G.length + ": guardalo y te muestro el siguiente." : "Leí " + BORR.patas.length + " patas."); ticketsCard(); }
      catch (x) { msg("No se pudo leer: " + x.message); } };
    $("tkManual").onclick = () => { BORR = { mano: 1, fecha: hoy(), casa: "", cuota: null, monto: null, patas: [{ n: "", pk: "pts", l: 9.5 }] }; ticketsCard(); };
    if (BORR) {
      $("tkAdd").onclick = () => { leerEditor(); BORR.patas.push({ n: "", pk: "pts", l: 9.5 }); ticketsCard(); };
      const siguiente = pre => { const tot = COLA.length; BORR = COLA.length ? COLA.shift() : null; ticketsCard(); if (BORR) msg((pre ? pre + " " : "") + "Siguiente ticket (quedan " + (tot - 1) + " después de este)."); else if (pre) msg(pre); };
      $("tkCancel").onclick = () => siguiente("");
      $("tkSave").onclick = () => { leerEditor(); delete BORR.mano; const prev = TK.find(x => x.id == BORR.id);
      BORR.patas = BORR.patas.filter(p => p.n).map(p => { const q = prev && prev.patas.find(x => x.n == p.n && x.pk == p.pk && x.l == p.l && !!x.u == !!p.u); // si la pata no cambió, conserva su resultado
        return Object.assign({ n: p.n, pk: p.pk, l: p.l }, p.anul ? { anul: 1 } : {}, p.u ? { u: 1 } : {}, cuotaPata(p, BORR) ? { q: cuotaPata(p, BORR) } : {}, p.f ? { f: p.f } : {}, p.txt ? { txt: p.txt } : {}, p.pk == "otro" && p.man && p.res ? { res: p.res, man: 1 } : {}, q && q.res ? { res: q.res, fin: q.fin } : {}, q && q.man ? { man: 1 } : {}, q && q.dnp ? { dnp: 1 } : {}, q && q.dev ? { dev: 1, fin: q.fin } : {}); }); if (!BORR.patas.length) { msg("Falta al menos una pata."); return; }
        BORR.id = BORR.id || Date.now().toString(36); const otros = jugRepetidos(BORR); TK = TK.filter(x => x.id != BORR.id); TK.push(BORR); guardar(); setTimeout(() => liquidar(true).catch(() => {}), 300); siguiente("✅ Ticket guardado." + (otros.length ? " Ojo: " + otros.join(", ") + (otros.length > 1 ? " ya están" : " ya está") + " en otro ticket tuyo." : "")); };
      document.querySelectorAll("[data-tkdel]").forEach(b => b.onclick = () => { leerEditor(); BORR.patas.splice(+b.dataset.tkdel, 1); ticketsCard(); });
    }
    document.querySelectorAll("details.tkt,details.hist,details.hday").forEach(d => d.ontoggle = () => { OPN[d.dataset.tid] = d.open; if (d.classList.contains("hist")) { const x = d.querySelector(":scope>summary .sub"); if (x) x.textContent = d.open ? "ocultar" : "ver"; } const b = $("tkAll"); if (b) b.textContent = act.some(t => OPN[t.id]) ? "Contraer todo" : "Expandir todo"; });
    if ($("tkAll")) $("tkAll").onclick = () => { const abrir = !act.some(t => OPN[t.id]); act.forEach(t => OPN[t.id] = abrir); ticketsCard(); };
    document.querySelectorAll("[data-cash]").forEach(b => b.onclick = () => { CASHED = b.dataset.cash; ticketsCard(); setTimeout(() => $("cashIn") && $("cashIn").focus(), 50); });
    document.querySelectorAll("[data-cashx]").forEach(b => b.onclick = () => { const t = TK.find(x => x.id == b.dataset.cashx); if (t) { delete t.cash; guardar(); ticketsCard(); A().tabsUpd && A().tabsUpd(); } });
    if ($("cashOk")) { const cobre = () => { const v = plata($("cashIn").value);
        if (!(v > 0)) { $("cashIn").placeholder = "Poné un número"; $("cashIn").value = ""; return; } const t = TK.find(x => x.id == CASHED); clearTimeout(OFT); if (t) { if (t.monto && t.cuota) anotarOferta(t, v, 1); t.cash = v; } CASHED = null; guardar(); ticketsCard(); A().tabsUpd && A().tabsUpd(); };
      desliza($("cashSl"), () => { if (plata($("cashIn").value) > 0) return true; $("cashSl").classList.remove("no"); void $("cashSl").offsetWidth; $("cashSl").classList.add("no"); $("cashIn").placeholder = "Primero poné cuánto cobraste"; $("cashIn").value = ""; }, cobre);
      $("cashIn").oninput = () => { const t = TK.find(x => x.id == CASHED), v = plata($("cashIn").value), c = $("cashC"); if (!t || !(v > 0) || !t.monto || !t.cuota) { c.textContent = !t || (t.monto && t.cuota) ? "Poné lo que te ofrece la casa y lo comparo con lo que vale tu ticket ahora." : "Para comparar, el ticket necesita monto y cuota."; return; }
        const pr = premio(t), ch = chance(estadoTicket(t), t), vale = pr * ch, $f = x => "$" + Math.round(x).toLocaleString("es-AR"), ra = v / vale, seg = t.aseg && t.monto ? t.monto * (1 - ch) * .65 : 0; // la devolución es en créditos: un crédito vale ~65% de lo mismo en plata
        c.innerHTML = (ra > 1.1 ? '<b style="color:var(--ok)">La oferta paga más que la chance que le calculo.</b>' : ra < .9 ? '<b style="color:#ff9f0a">La oferta paga menos que la chance que le calculo.</b>' : '<b>Están parejas.</b>') +
          '<div class="cmpc"><span><small>La casa paga</small><b>' + pcCh(v / pr).replace("≈", "") + '</b></span><span><small>Yo calculo</small><b>' + pcCh(ch).replace("≈", "") + '</b></span><span><small>Hoy vale</small><b>≈ ' + $f(vale) + '</b></span></div>' +
          'La oferta es el ' + pcCh(v / pr).replace("≈", "") + ' del premio' + (v < pr ? ': la casa toma lo que falta como cuota ' + coma((pr / v).toFixed(2)) : '') + '.' + (seg ? ' <b>🛡️ Asegurada:</b> contando la devolución en créditos, dejarla vale ≈ ' + $f(vale + seg) + '.' : '') + ' Es una estimación: no ve lesiones ni cambios de rotación.' + ofertasHtml(t);
        clearTimeout(OFT); OFT = setTimeout(() => anotarOferta(t, v), 2500); };
      $("cashNo").onclick = () => { const t = TK.find(x => x.id == CASHED), v = plata($("cashIn").value); clearTimeout(OFT); if (t && v > 0 && t.monto && t.cuota) anotarOferta(t, v); CASHED = null; ticketsCard(); }; }
    if (CLA) CLA();
    document.querySelectorAll("[data-tkc]").forEach(b => b.onclick = () => { const t = TK.find(x => x.id == b.dataset.tkc); if (!t) return; if (t.cl) delete t.cl; else t.cl = 2; MNU = null; guardar(); ticketsCard(); });
    document.querySelectorAll("[data-tke]").forEach(b => b.onclick = () => { const t = TK.find(x => x.id == b.dataset.tke); if (!t) return; BORR = JSON.parse(JSON.stringify(t)); BORR.patas.forEach(p => { delete p.res; delete p.fin; }); CASHED = null; ticketsCard(); $("tickets").scrollIntoView({ behavior: "smooth" }); });
    document.querySelectorAll("[data-man]").forEach(b => b.onclick = () => { const d = b.closest("[data-tid]"), t = d && TK.find(x => x.id == d.dataset.tid), p = t && t.patas.find(x => U.pataK(x) == b.dataset.k); if (!p) return; if (b.dataset.man == "n") { p.anul = 1; } else p.res = b.dataset.man; p.man = 1; delete p.noe; delete p.fin; guardar(); ticketsCard(); A().tabsUpd && A().tabsUpd(); });
  }

  /* ---------- Ideas en vivo ---------- */
  let SELI = {};
  function ideas(g) {
    const st = A().st(), m = A().marcador(g); if (/final/i.test(g.cabeza || "")) return [];
    return window.LP.ideasJuego(st.data || [], g, m);
  }
  function ideasCard() { const e = $("ideas"); if (e) e.innerHTML = ""; }
  const mismoJuego = (g, lg) => !!g && ((g.id && lg.id == g.id) || (g.a == lg.a && g.b == lg.b) || (g.a == lg.b && g.b == lg.a));
  function ideasHtml(lg) {
    const I = ideas(lg), L = A().logo;
    if (!I.length) return '<div class="sub vacio">Todavía nada: espero que cada jugador tenga 6+ minutos en cancha.</div>';
    return I.map(x => { const nm = (MN[x.pk] || x.pk).toLowerCase(), b = (o, c) => { if (!o) return ""; const id = x.n + "|" + x.pk + "|" + o.N, on = !!SELI[id];
        return '<button class="ib' + (on ? " on" : "") + '" data-idea="' + esc(id) + '" data-pr="' + o.pr.toFixed(3) + '"><b>' + c + ' ' + o.N + '+</b><span>' + Math.round(o.pr * 100) + '% · justa ' + coma((1 / o.pr).toFixed(2)) + '</span></button>'; };
      return '<div class="idea"><div class="it">' + L(x.eq, "s") + '<span class="in"><b>' + esc(x.n) + (x.s.enc == 1 ? ' <span class="enc si">● en cancha</span>' : x.s.enc === 0 ? ' <span class="enc no">● banco</span>' : '') + '</b><span class="sub">' + esc(nm) + ' · lleva <b>' + x.s.v + '</b> en ' + Math.round(x.s.min) + ' min' + (x.s.pf >= 4 ? ' · ⚠ ' + x.s.pf + ' faltas' : '') + '</span></span><span class="sub pre">antes ' + x.pre + '+</span></div><div class="ibs">' + b(x.seg, "🟢") + b(x.val, "🟡") + '</div></div>'; }).join("");
  }
  function ticketsEnJuego(lg) {
    const out = [];
    TK.forEach(t => { t.patas.forEach(p => { const g = juegoDe(p.n, p.f || t.fecha); if (g && mismoJuego(g, lg)) out.push([t, p]); }); });
    if (!out.length) return "";
    return out.map(([t, p]) => { const E = estadoPata(p, t.fecha); return '<div class="tkj"><span class="sub">' + esc(t.casa || "Ticket") + (t.cuota ? " @" + cuo(t.cuota) : "") + '</span>' + pataHtml(p, E, t.fecha) + '</div>'; }).join("");
  }
  function selHtml() {
    const sel = Object.values(SELI); if (!sel.length) return "";
    const pc = sel.reduce((a, x) => a * x.pr, 1);
    return '<div class="betv"><div class="estado"><b>🧾 Tu bet en vivo · ' + sel.length + '</b><span><b>' + Math.round(pc * 100) + '%</b> · justa <b>' + coma((1 / pc).toFixed(2)) + '</b></span></div><div class="sub">' + sel.map(x => { const [n, pk, N] = x.id.split("|"); return esc(n.split(" ").slice(-1)[0]) + ' ' + N + '+ ' + esc((MN[pk] || "").toLowerCase()); }).join(" · ") + '</div><button class="btn s" id="ideaSave">'+IC.tk+' Guardar como ticket</button><button class="btn s" id="ideaClr">Limpiar</button></div>';
  }
  function bindLive(rerender) {
    document.querySelectorAll("[data-idea]").forEach(b => b.onclick = () => { const id = b.dataset.idea, base = id.split("|").slice(0, 2).join("|");
      if (SELI[id]) delete SELI[id]; else { Object.keys(SELI).forEach(k => { if (k.split("|").slice(0, 2).join("|") == base) delete SELI[k]; }); SELI[id] = { id, pr: +b.dataset.pr }; } rerender(); });
    if ($("ideaClr")) $("ideaClr").onclick = () => { SELI = {}; rerender(); };
    if ($("ideaSave")) $("ideaSave").onclick = () => { BORR = { fecha: hoy(), casa: "En vivo", cuota: null, monto: null, patas: Object.values(SELI).map(x => { const [n, pk, N] = x.id.split("|"); return { n, pk, l: +N - .5 }; }) }; SELI = {}; rerender(); ticketsCard(); A().irTab("tk"); };
  }
  /* ---------- Cierre con box scores finales (ESPN) ---------- */
  let LIQ = 0;
  async function liquidar(forzar) {
    if (!forzar && Date.now() - LIQ < 5 * 60000) return; LIQ = Date.now();
    const pend = TK.filter(t => t.cash == null && t.patas.some(p => !p.res && !p.anul));
    const fechas = [...new Set(pend.flatMap(t => t.patas.filter(p => !p.res && !p.anul).map(p => p.f || t.fecha)))].filter(f => f <= hoy()); if (!fechas.length) return; // una pata puede ser de otro día (p.f)
    let cambio = 0;
    for (const f of fechas) {
      try {
        const sb = await COMUN.pedirJson("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=" + f.replace(/-/g, ""), { cache: "no-store" });
        const evs = sb.events || [], fin = evs.filter(e => ((((e.competitions || [])[0] || {}).status || {}).type || {}).state == "post"), todos = evs.length && fin.length == evs.length;
        const G = [], NOJ = []; // NOJ: los que ESPN lista sin jugar
        for (const ev of fin) { try { const S = await COMUN.pedirJson("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=" + ev.id, { cache: "no-store" }); G.push(A().espn(ev.id, ev, S)); for (const b of (S.boxscore || {}).players || []) for (const a of ((b.statistics || [])[0] || {}).athletes || []) if (a.didNotPlay || !a.stats || !a.stats.length) NOJ.push({ n: a.athlete.displayName }); } catch (e) { COMUN.anota("cierre ESPN", e); } }
        if (!G.length) continue;
        pend.forEach(t => t.patas.forEach(p => {
          if (p.res || p.anul || (p.f || t.fecha) != f) return;
          if (p.pk == "otro") return;
          if (/^eq_/.test(p.pk)) { const f = U.eqFind(p, G); if (f) cambio += U.cierraPata(p, f.v, 1); return; }
          if (/^1q_/.test(p.pk)) { const f = window.LP.q1Find(p, G); if (f) cambio += U.cierraPata(p, f.v, 1); return; }
          const s = window.LP.liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: G });
          if (s && s.v != null) { cambio += U.cierraPata(p, s.v, 1); delete p.noe; }
          else if (todos && G.some(g => (g.tablas || []).length)) { // solo se anula si ESPN dice que NO jugó. Si el nombre no aparece en ningún lado puede ser otro apodo: no la toco y te la dejo para marcar
            if (COMUN.elegir(p.n, NOJ, { solo: false })) { p.anul = 1; p.dnp = 1; delete p.noe; cambio++; } else if (f < hoy() && !p.noe) { p.noe = 1; cambio++; } }
        }));
      } catch (e) { COMUN.anota("liquidar", e) }
    }
    if (cambio) { guardar(); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }
  }
  setTimeout(liquidar, 1500); setInterval(liquidar, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { LIQ = 0; setTimeout(liquidar, 800); } });

  /* 🎟️ Cómo ganás vos: todos tus tickets terminados. Se calcula acá, en el dispositivo: los montos no salen de tu cifrado */
  function estiloHtml(armada) {
    const X = TK.filter(t => !t.aj && t.monto > 0 && t.cuota > 1).map(t => { const s = estadoTicket(t); if (!s.fin) return null; const pr = premio(t) - (t.bono ? t.monto : 0), viva = t.patas.filter(p => !p.anul);
      return { t, st: t.bono ? 0 : t.monto, co: s.fin == "cash" ? t.cash : s.fin == "devuelto" ? (t.bono ? 0 : t.monto) : s.fin == "ganado" ? pr : 0, q: +t.cuota, n: viva.length, cash: s.fin == "cash", dev: s.fin == "devuelto", pr, sal: viva.some(p => p.res == "p") ? 0 : viva.length && viva.every(p => p.res == "g") ? 1 : null, E: s.E }; }).filter(Boolean), Z = U.estilo(X); if (Z.n < 3) return "";
    const $ = x => "$" + Math.round(Math.abs(x)).toLocaleString("es-AR"), sg = x => '<b style="color:' + (x >= 0 ? "var(--ok)" : "var(--ko)") + '">' + (x >= 0 ? "+" : "−") + $(x) + '</b>', sin = Z.res - Z.top, V = Z.vs, d = V.co - V.si;
    const fila = g => { const r = g.co / (g.ap || 1), k = g.co >= g.ap ? "var(--ok)" : "var(--ko)"; return '<div class="rgv"><span class="no">' + g.t + '<small>' + g.n + (g.n == 1 ? " ticket" : " tickets") + (g.n < 15 ? ", pocos" : "") + '</small></span><span class="re">' + sg(g.co - g.ap) + '</span><span class="ba"><i style="width:' + Math.min(100, r * 50).toFixed(0) + '%;background-color:' + k + '"></i><u style="left:50%"></u></span><span class="pct" style="color:' + k + '">' + Math.round(r * 100) + '%</span></div>'; };
    const G = Z.mej.filter(x => x.co > x.st), carta = x => armada({ q: x.t.cuota, f: x.t.fecha, g: 0, et: x.cash ? "Cerrado en " + $(x.co) : "Cobrado " + $(x.co), p: x.t.patas.filter(p => !p.anul).map(p => ({ n: p.n, eq: A().eqDe(p.n), pk: p.pk, l: p.l, u: p.u, v: p.fin != null ? p.fin : "", hit: p.res == "g" ? 1 : p.res == "p" ? 0 : null })) }, x.t.casa || "Ticket", "pusiste " + $(x.t.monto));
    return '<details class="glass card rnd est" open><summary><span>Cómo ganás vos</span><span class="sub"></span></summary>' +
      '<div class="acu" style="--kb:' + (Z.res >= 0 ? "var(--ok)" : "var(--ko)") + '"><div class="cab"><span class="sub">' + Z.n + ' tickets terminados</span><b>' + (Z.res >= 0 ? "+" : "−") + $(Z.res) + '</b></div></div>' +
      '<div class="rk"><span><b>' + Z.cerro.v + ' de ' + Z.cerro.n + '</b><span class="sub">cerrados con ganancia</span></span><span><b>' + Z.fin.v + ' de ' + Z.fin.n + '</b><span class="sub">ganados hasta el final</span></span></div>' +
      '<div class="box ren" style="margin-top:12px">' + [["Con cash out", sg(Z.cerro.co - Z.cerro.ap)], ["Hasta el final", sg(Z.fin.co - Z.fin.ap)], ...(Z.top > 0 ? [["Todo, sin tu mejor ticket", sg(sin)]] : []), ...(Z.dev ? [["Devueltos enteros, no cuentan", Z.dev]] : [])].map(x => '<div><span>' + x[0] + '</span><span>' + x[1] + '</span></div>').join("") + '</div>' +
      (V.n ? '<div class="sec" style="margin-top:12px">¿Conviene cerrar?</div><div class="sub">En ' + V.n + (V.n == 1 ? ' ticket cerrado' : ' tickets cerrados') + ' ya se sabe cómo terminaron: habrían salido <b>' + V.sal + '</b>. Cobraste <b>' + $(V.co) + '</b> y dejándolos cobrabas <b>' + $(V.si) + '</b>. Cerrar te ' + (d >= 0 ? 'sumó ' : 'costó ') + sg(d) + '.</div>' : '') +
      '<div class="sec" style="margin-top:12px">Dónde ganás</div><div class="sub">La barra es cuánto volvió de lo apostado. La marca del medio es salir hecho.</div>' + Z.cuota.map(fila).join("") + Z.patas.map(fila).join("") +
      (G.length ? '<details class="mas"><summary>Tus tickets con ganancia: ' + G.length + '</summary><div class="cmb">' + G.slice(0, 15).map(carta).join("") + '</div></details>' : '') + '</details>';
  }
  // Qué parte de lo que vale el ticket suele ofrecer la casa, con las ofertas que cargaste (desde 15)
  function factorCasa() { let v = 0, c = 0, n = 0; TK.forEach(t => (t.of || []).forEach(o => { if (o.p > 0 && o.v > 0 && o.ch > .01 && o.ch < 1) { v += o.v / o.p; c += o.ch; n++; } })); return n >= 15 && c ? Math.max(.5, Math.min(1.1, v / c)) : null; }
  window.TK = { muestraLec: lecEst, privado, solo, estiloHtml, factorCasa, guardarSilencioso(t) { const firma = x => x.patas.map(p => p.n + "|" + p.pk + "|" + p.l).sort().join(","), f = firma(t); if (TK.some(x => x.fecha == hoy() && firma(x) == f)) return; TK.push(Object.assign({ id: Date.now().toString(36), fecha: hoy(), monto: null }, t)); guardar(); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }, nuevo(t) { BORR = Object.assign({ fecha: hoy(), monto: null }, t); ticketsCard(); setTimeout(() => { const m = $("tkMonto"); if (m) { m.scrollIntoView({ behavior: "smooth", block: "center" }); m.focus(); } }, 100); }, estadoPata, slider, ideasHtml, ticketsEnJuego, selHtml, bindLive, render() { try { if (!BORR && !CASHED) ticketsCard(); } catch (x) { console.error(x); } try { ideasCard(); } catch (x) { console.error(x); } }, leerTicket };
})();
