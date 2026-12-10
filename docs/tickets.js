/* Mis tickets (foto → patas → seguimiento) e Ideas en vivo */
(function () {
  const A = () => window.APP;
  const $ = id => document.getElementById(id);
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const coma = x => String(x).replace(".", ",");
  /* "1.999,97" "1999,97" "1999.97" "20.000" "20000" "$ 7.500,00" → número */
  const plata = v => { let x = String(v == null ? "" : v).replace(/[$\s]/g, ""); if (!x) return null;
    if (x.includes(",")) x = x.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, "");
    const n = parseFloat(x); return isNaN(n) ? null : n; };

  const MERC = [["pts", "Puntos"], ["reb", "Rebotes"], ["ast", "Asistencias"], ["pra", "Pts + Reb + Ast"], ["pa", "Pts + Ast"], ["pr", "Pts + Reb"], ["ra", "Reb + Ast"],
    ["fg3m", "Triples convertidos"], ["fg3a", "Triples intentados"], ["ftm", "Tiros libres convertidos"], ["fta", "Tiros libres intentados"], ["fgm", "Tiros de campo convertidos"],
    ["fga", "Tiros de campo intentados"], ["stl", "Robos"], ["blk", "Tapas"], ["tov", "Pérdidas"], ["pf", "Faltas"], ["dd", "Doble-doble"],
    ["1q_pts", "1º cuarto: puntos"], ["1q_reb", "1º cuarto: rebotes"], ["1q_ast", "1º cuarto: asistencias"]];
  const MN = Object.fromEntries(MERC);

  /* ---------- Lectura del texto del ticket ---------- */
  function mercado(s) {
    const t = norm(s);
    const q = /(1(er|º|°|o)? ?cuarto|primer cuarto|\b1q\b|1st quarter)/.test(t) ? "1q_" : "";
    if (/doble[- ]?doble|double[- ]?double/.test(t)) return "dd";
    let m = null;
    if (/(tres puntos|triples|3 puntos|3pt|de tres).*intentad|intentad.*(tres puntos|triples|3 puntos|de tres)/.test(t)) m = "fg3a";
    else if (/tres puntos|triples|3 puntos|\b3pt\b|tiros? de tres/.test(t)) m = "fg3m";
    else if (/tiros libres.*intentad|intentad.*tiros libres/.test(t)) m = "fta";
    else if (/tiros libres/.test(t)) m = "ftm";
    else if (/tiros de campo.*intentad/.test(t)) m = "fga";
    else if (/tiros de campo/.test(t)) m = "fgm";
    else {
      const P = /\bpuntos?\b|\bpts\b/.test(t), Rb = /\brebotes?\b|\breb\b/.test(t), As = /\basistencias?\b|\bast\b/.test(t);
      if (/\bpra\b|p ?\+ ?r ?\+ ?a\b/.test(t) || (P && Rb && As)) m = "pra";
      else if (P && As) m = "pa";
      else if (P && Rb) m = "pr";
      else if (Rb && As) m = "ra";
      else if (/perdida/.test(t)) m = "tov";
      else if (/robo/.test(t)) m = "stl";
      else if (/tapon|tapas|bloqueo/.test(t)) m = "blk";
      else if (/faltas/.test(t)) m = "pf";
      else if (Rb) m = "reb";
      else if (As) m = "ast";
      else if (P) m = "pts";
    }
    if (!m) return null;
    return q && /^(pts|reb|ast)$/.test(m) ? q + m : m;
  }
  function umbral(s) {
    const t = norm(s);
    let r = t.match(/mas de\s*(\d{1,2})\s*[.,]\s*5/); if (r) return +r[1] + 0.5;
    r = t.match(/(?:^|[^\d.,])(\d{1,2})\s*\+/); if (r) return +r[1] - 0.5;
    if (/^\s*(si|sí)\s*$/.test(t)) return 0.5;
    return null;
  }
  function nombres() {
    const st = A().st(), set = {};
    (st.data || []).forEach(p => { if (p.n) set[p.n] = p.eq; });
    ((st.LIVE && st.LIVE.games) || []).forEach(g => (g.tablas || []).forEach(tb => (tb.rows || []).forEach(r => {
      const n = String(r[0] || "").replace(/\s+(PG|SG|SF|PF|C|G|F)$/, "").trim(); if (n && !set[n]) set[n] = "";
    })));
    return Object.keys(set).sort((a, b) => b.length - a.length);
  }
  function encuentra(linea, N) {
    const t = " " + norm(linea).replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ") + " ";
    for (const n of N) { if (t.indexOf(" " + norm(n).replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim() + " ") >= 0) return n; }
    for (const n of N) {
      const w = norm(n).replace(/[^a-z' ]/g, " ").split(/\s+/).filter(x => x && !/^(jr|sr|ii|iii|iv)$/.test(x));
      if (w.length < 2) continue; const ape = w[w.length - 1];
      if (ape.length >= 5 && t.indexOf(" " + ape + " ") >= 0 && t.indexOf(" " + w[0].slice(0, 3)) >= 0) return n;
    }
    return null;
  }
  const dinero = s => { const r = String(s).match(/\$\s?(\d[\d. ]*(?:,\d{1,2})?)/); return r ? +r[1].replace(/[. ]/g, "").replace(",", ".") : null; };
  function leerTicket(texto) {
    const L = texto.split(/\n/).map(x => x.trim()).filter(Boolean), N = nombres(), patas = [], vistos = {};
    for (let i = 0; i < L.length; i++) {
      let n = encuentra(L[i], N), junto = false;
      if (!n && L[i + 1] && !encuentra(L[i + 1], N)) { n = encuentra(L[i] + " " + L[i + 1], N); junto = !!n; }
      if (!n) continue;
      const mismo = junto ? L[i] + " " + L[i + 1] : L[i], sig = L[i + (junto ? 2 : 1)];
      const mismoM = mismo + (sig && !encuentra(sig, N) && umbral(sig) == null && !/\d{1,2}[.,]\d{2}/.test(sig) ? " " + sig : "");
      let m = mercado(mismoM.replace(new RegExp(n.split(" ").pop(), "i"), "")), l = umbral(mismo);
      for (const j of [i - 1, i - 2, i + (junto ? 2 : 1)]) { if (m || !L[j] || encuentra(L[j], N)) continue; m = mercado(L[j]); }
      for (const j of [i - 1, i - 2, i + (junto ? 2 : 1)]) { if (l != null || !L[j]) continue; if (j < i && encuentra(L[j], N) && j != i - 1) continue; l = umbral(L[j]); }
      if (m == "dd" && l == null) l = 0.5;
      const k = n + "|" + m; if (vistos[k]) continue; vistos[k] = 1;
      patas.push({ n, pk: m || "pts", l: l == null ? 9.5 : l, dudosa: !m || l == null });
      if (junto) i++;
    }
    const tx = norm(texto);
    const casa = /betano|bet builder|creador de apuestas/.test(tx) ? "Betano" : /stake/.test(tx) ? "Stake" : /bet ?365|crear apuesta|apuesta realizada|reutilizar/.test(tx) ? "bet365" : "Otra";
    let monto = null, gan = null;
    const todos = x => [...String(x).matchAll(/\$\s?(\d[\d. ]*(?:,\d{1,2})?)/g)].map(r => +r[1].replace(/[. ]/g, "").replace(",", "."));
    L.forEach((x, i) => { const t = norm(x), aqui = todos(x), sig = todos(L[i + 1] || "");
      const ambos = /apuesta|importe|monto/.test(t) && /ganancia|pago potencial|retorno|cobro/.test(t);
      if (ambos) { const v = aqui.length >= 2 ? aqui : sig; if (v.length >= 2) { monto = monto ?? v[0]; gan = gan ?? v[1]; } return; }
      if (monto == null && /^apuesta\b|importe|monto/.test(t)) monto = (aqui.length ? aqui : sig)[0] ?? null;
      if (gan == null && /ganancia|pago potencial|retorno|cobro/.test(t)) { const v = aqui.length ? aqui : sig; gan = v.length ? v[v.length - 1] : null; } });
    if (monto && gan && gan <= monto) gan = null;
    let cuota = monto && gan ? +(gan / monto).toFixed(2) : null;
    if (!cuota) { const sub = [];
      for (const x of L) { const t = norm(x), r = x.match(/(\d{1,4}[.,]\d{2})\s*$/); if (!r) continue; const v = +r[1].replace(",", ".");
        if (/combinada|^doble|^triple|multi|parlay/.test(t)) { cuota = v; break; } if (/crear apuesta|bet builder|creador/.test(t)) sub.push(v); }
      if (!cuota && sub.length) cuota = +sub.reduce((a, b) => a * b, 1).toFixed(2); }
    return { casa, cuota, monto, patas };
  }

  /* ---------- OCR en el celular ---------- */
  let tess = null;
  function cargarTess() {
    if (tess) return tess;
    tess = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"; s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; no(new Error("no pude bajar el lector de texto")); }; document.head.appendChild(s); });
    return tess;
  }
  function prepara(file) {
    return new Promise((ok, no) => { const img = new Image(); img.onload = () => {
      const k = Math.min(3, Math.max(1, 1600 / img.width)), c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
      const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      let sum = 0; for (let i = 0; i < a.length; i += 4) sum += a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11;
      const osc = sum / (a.length / 4) < 128;
      for (let i = 0; i < a.length; i += 4) { let g = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; if (osc) g = 255 - g; g = g < 150 ? Math.max(0, g - 60) : 255; a[i] = a[i + 1] = a[i + 2] = g; }
      x.putImageData(d, 0, 0); URL.revokeObjectURL(img.src); ok(c); }; img.onerror = () => no(new Error("no pude abrir la imagen")); img.src = URL.createObjectURL(file); });
  }
  async function ocr(files, msg) {
    const T = await cargarTess(); let texto = "";
    for (let i = 0; i < files.length; i++) {
      msg("📸 Leyendo imagen " + (i + 1) + " de " + files.length + "… (la primera vez tarda un poco más)");
      const c = await prepara(files[i]); const r = await T.recognize(c, "spa+eng"); texto += "\n" + r.data.text;
    }
    return texto;
  }

  /* ---------- Estado en vivo de una pata ---------- */
  function liveDe(st) { return st.LIVE && Date.now() - st.LIVE.ts < 6 * 3600000 ? st.LIVE : null; }
  /* Detecta a un jugador que dejó de sumar minutos (¿lesión?): mismo minutaje mientras el partido avanzó 8+ minutos */
  const BANCO = {};
  function enBanco(n, s, row) {
    if (!s || s.min == null || /final/i.test(s.gm.cabeza || "")) return "";
    const gm = window.LP.minJ(A().marcador(s.gm)), k = n, o = BANCO[k];
    if (!o || s.min > o.min + .3) { BANCO[k] = { min: s.min, gm }; return ""; }
    const sin = gm - o.gm, esperado = window.LP.num(row && row.mn) || 28;
    if (s.enc === 0 && sin >= 8 && s.min < esperado - 6 && gm < 46) return "sin jugar hace " + Math.round(sin) + " min de partido (¿lesión?)";
    return "";
  }
  function estadoPata(p) {
    const st = A().st(), n = p.pk == "dd" ? 1 : Math.floor(p.l) + 1;
    if (p.anul) return { e: "⊘", t: "Anulada", n, anul: 1 };
    if (p.res) return { e: p.res == "g" ? "✅" : "❌", t: p.res == "g" ? "Cumplida" : "No llegó", v: p.fin, n, fin: 1 };
    if (/^1q_/.test(p.pk)) return { e: "⚪", t: "1º cuarto: miralo en la casa", n };
    const live = liveDe(st), row = (st.data || []).find(x => x.n == p.n);
    const q = { n: p.n, pk: p.pk, l: p.l, mn: row && row.mn };
    const s = live && window.LP.liveFind(q, live);
    if (!s) return { e: "⏳", t: "", n };
    const le = window.LP.liveEstado(q, s), fin = /final/i.test(s.gm.cabeza || "");
    if (le.e == "✅" || (fin && le.e == "❌")) { p.res = le.e == "✅" ? "g" : "p"; p.fin = s.v; guardar(); return { e: le.e, t: le.e == "✅" ? "Cumplida" : "No llegó", v: s.v, n, fin: 1 }; }
    const banco = enBanco(p.n, s, row);
    let t = (banco ? "⚠️ " + banco + " · " : "") + (s.min ? Math.round(s.min) + " min" : "") + (le.proj != null ? " · proyecta " + coma(le.proj.toFixed(1)) : "") + (s.pf >= 4 ? " · ⚠ " + s.pf + " faltas" : "");
    return { e: (s.min || 0) < 12 ? "⏳" : le.e, t, v: s.v, n, proj: le.proj, enc: fin ? null : s.enc };
  }
  function chance(s) {
    if (s.fin == "perdido") return 0; if (s.fin == "ganado") return 1;
    return s.E.reduce((a, e) => a * (e.anul || e.e == "✅" ? 1 : e.e == "❌" ? 0 : e.e == "🟢" ? .8 : e.e == "🟡" ? .5 : e.e == "🔴" ? .2 : e.v != null ? .55 : .6), 1);
  }
  function estadoTicket(t) {
    const E = t.patas.map(estadoPata), tot = E.filter(e => !e.anul).length, g = E.filter(e => e.e == "✅").length, p = E.filter(e => e.e == "❌").length;
    const base = p ? "❌ Perdido" : tot && g == tot ? "✅ Ganado" : g ? "⏳ " + g + "/" + tot + " cumplidas" : "⏳ En juego";
    const fin = t.cash != null ? "cash" : p ? "perdido" : tot && g == tot ? "ganado" : "";
    return { E, g, p, tot, base, fin, txt: t.cash != null ? "💵 Cash out $" + Math.round(t.cash).toLocaleString("es-AR") : base };
  }

  /* ---------- Guardado ---------- */
  let TK = ls("tickets", []), BORR = null, CASHED = null, OPN = {}, vis = [];
  /* ---------- Sincronización entre dispositivos (tk.json del gist, vía el robot nba-tickets) ---------- */
  let SH = ls("tkSyncH", null), SP = ls("tkSyncP", { pend: {}, del: [] }), syncT = 0, SYNC = ls("tkSyncE", { est: "", ts: 0 });
  const hashT = t => { const c = Object.assign({}, t); delete c.mod; return JSON.stringify(c); };
  if (!SH) { SH = {}; TK.forEach(t => { t.mod = t.mod || Date.now(); SH[t.id] = hashT(t); SP.pend[t.id] = 1; }); lsw("tickets", TK); lsw("tkSyncH", SH); lsw("tkSyncP", SP); }
  function guardar() {
    const now = Date.now(), ids = new Set(TK.map(t => t.id));
    TK.forEach(t => { const h = hashT(t); if (SH[t.id] !== h) { SH[t.id] = h; t.mod = now; SP.pend[t.id] = 1; } });
    Object.keys(SH).forEach(i => { if (!ids.has(i)) { delete SH[i]; delete SP.pend[i]; if (!SP.del.includes(i)) SP.del.push(i); } });
    lsw("tickets", TK); lsw("tkSyncH", SH); lsw("tkSyncP", SP); clearTimeout(syncT); syncT = setTimeout(subir, 4000);
  }
  const estSync = (est) => { SYNC = { est, ts: Date.now() }; lsw("tkSyncE", SYNC); };
  async function subir() {
    const tok = ls("ghTok", ""); if (!tok) { estSync("sin token"); return; }
    const up = Object.keys(SP.pend).map(i => TK.find(x => x.id === i)).filter(Boolean), del = SP.del.slice();
    if (!up.length && !del.length) return;
    const tandas = []; let t = { up: [], del }; for (const x of up) { t.up.push(x); if (JSON.stringify(t).length > 55000) { t.up.pop(); tandas.push(t); t = { up: [x], del: [] }; } } tandas.push(t);
    try {
      const CFG = window.LP_CONFIG || {};
      for (const c of tandas) {
        const r = await fetch("https://api.github.com/repos/" + (CFG.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/nba-tickets.yml/dispatches", { method: "POST", headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { cambios: JSON.stringify(c) } }) });
        if (r.status == 401 || r.status == 403 || r.status == 404) { estSync("token rechazado"); return; }
        if (!r.ok) throw new Error("GitHub " + r.status);
      }
      up.forEach(x => delete SP.pend[x.id]); SP.del = SP.del.filter(i => !del.includes(i)); lsw("tkSyncP", SP); estSync("ok");
    } catch (e) { estSync("error"); }
    pintarSync();
  }
  async function bajar() {
    const CFG = window.LP_CONFIG || {}; if (!CFG.gist) return;
    try {
      const r = await fetch("https://gist.githubusercontent.com/" + (CFG.user || "28jhoanleon") + "/" + CFG.gist + "/raw/tk.json?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) { if (Object.keys(SP.pend).length || SP.del.length) subir(); return; }
      const X = await r.json(); let cambio = 0;
      for (const d of Object.keys(X.del || {})) { const i = TK.findIndex(x => x.id === d); if (i >= 0 && (TK[i].mod || 0) <= X.del[d]) { TK.splice(i, 1); delete SH[d]; delete SP.pend[d]; cambio++; } }
      for (const x of Object.values(X.t || {})) { if (SP.del.includes(x.id)) continue; const i = TK.findIndex(y => y.id === x.id);
        if (i < 0) { TK.push(x); SH[x.id] = hashT(x); cambio++; } else if ((x.mod || 0) > (TK[i].mod || 0)) { TK[i] = x; SH[x.id] = hashT(x); delete SP.pend[x.id]; cambio++; } }
      for (const x of TK) { const y = X.t && X.t[x.id]; if (!y || (x.mod || 0) > (y.mod || 0)) SP.pend[x.id] = 1; }
      lsw("tkSyncH", SH); lsw("tkSyncP", SP);
      if (cambio) { lsw("tickets", TK); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }
      if (Object.keys(SP.pend).length || SP.del.length) subir();
    } catch (e) { }
  }
  function syncHtml() {
    const tok = ls("ghTok", ""), pend = Object.keys(SP.pend).length + SP.del.length;
    if (!tok) return '<div class="sync"><span class="sub">🔄 Para ver tus tickets también en la PC (y recibir avisos de ellos), conectá el robot:</span><input type="password" id="tkTok" placeholder="github_pat_… (el token de cron-job.org)"><button class="btn s" id="tkTokOk">Conectar</button></div>';
    if (SYNC.est == "token rechazado") return '<div class="sync al">🔄 GitHub rechazó el token (venció o le falta el permiso Actions). <button class="btn s" id="tkTokX">Cambiar token</button></div>';
    return '<div class="sync"><span class="sub">🔄 ' + (pend ? "Sincronizando " + pend + " cambio(s)…" : SYNC.est == "error" ? "No pude sincronizar: reintento solo." : "Sincronizado entre tus dispositivos") + '</span></div>';
  }
  function pintarSync() { const e = document.querySelector("#tickets .sync"); if (e) e.outerHTML = syncHtml(); bindSync(); }
  function bindSync() {
    if ($("tkTokOk")) $("tkTokOk").onclick = () => { const v = $("tkTok").value.trim(); if (!/^(github_pat_|ghp_)/.test(v)) { $("tkTok").value = ""; $("tkTok").placeholder = "Tiene que empezar con github_pat_"; return; } lsw("ghTok", v); estSync(""); subir(); bajar(); pintarSync(); };
    if ($("tkTokX")) $("tkTokX").onclick = () => { lsw("ghTok", ""); estSync(""); pintarSync(); };
  }
  setTimeout(bajar, 2000); setInterval(bajar, 3 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(bajar, 500); });
  (function migrar() { let c = 0; TK.forEach(t => { const ts = parseInt(t.id, 36); if (!(ts > 1.7e12 && ts < 2.2e12)) return; const d = new Date(ts - 6 * 3600000), f = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); if (t.fecha != f) { t.fecha = f; c++; } }); if (c) guardar(); })();
  const hoy = () => { const d = new Date(Date.now() - 6 * 3600000); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

  /* ---------- Pantalla: Mis tickets ---------- */
  function editor() {
    const b = BORR, N = nombres();
    return '<div class="glass card" style="margin-top:10px;border:1px solid var(--acc)"><b>Revisá lo que leí</b><div class="sub">Corregí lo que haga falta. Las marcadas con ⚠ no las pude leer bien.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px"><span><label class="sub">Casa</label><input id="tkCasa" value="' + esc(b.casa || "") + '"></span><span><label class="sub">Cuota</label><input id="tkCuota" inputmode="decimal" value="' + esc(b.cuota || "") + '"></span><span><label class="sub">Monto $</label><input id="tkMonto" inputmode="decimal" value="' + esc(b.monto ? b.monto.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "") + '"></span></div>' +
      '<label class="sub" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tkBono"' + (b.bono ? " checked" : "") + ' style="width:auto"> Apostado con bono (no es plata tuya: solo cuenta la ganancia)</label>' +
      '<datalist id="tkNombres">' + N.map(n => '<option value="' + esc(n) + '">').join("") + '</datalist>' +
      b.patas.map((p, i) => '<div style="display:grid;grid-template-columns:1.6fr 1.4fr .7fr auto;gap:6px;margin-top:8px;align-items:center">' +
        '<input data-tk="n" data-i="' + i + '" list="tkNombres" value="' + esc(p.n) + '" placeholder="Jugador">' +
        '<select data-tk="pk" data-i="' + i + '" style="font:15px inherit;padding:9px;border-radius:12px;background:var(--glass2);color:var(--tx);border:1px solid var(--edge)">' + MERC.map(m => '<option value="' + m[0] + '"' + (m[0] == p.pk ? " selected" : "") + '>' + m[1] + '</option>').join("") + '</select>' +
        '<input data-tk="l" data-i="' + i + '" inputmode="numeric" value="' + (p.pk == "dd" ? "Sí" : Math.floor(p.l) + 1) + '" title="Cuánto necesita (5 = 5+)">' +
        '<button class="btn s" data-tkdel="' + i + '" style="margin:0">' + (p.dudosa ? "⚠✕" : "✕") + '</button>' +
        '<label class="sub" style="grid-column:1/-1;display:flex;gap:6px;align-items:center;margin-top:-2px"><input type="checkbox" data-tkan="' + i + '"' + (p.anul ? " checked" : "") + ' style="width:auto"> Pata anulada (no cuenta)</label></div>').join("") +
      '<div class="sub" style="margin-top:4px">El número es lo que necesita: 5 = "5+" = "más de 4,5".</div>' +
      '<button class="btn s" id="tkAdd">➕ Agregar pata</button><button class="btn" id="tkSave">Guardar ticket</button><button class="btn s" id="tkCancel">Cancelar</button></div>';
  }
  function leerEditor() {
    const b = BORR; b.casa = $("tkCasa").value.trim(); b.cuota = parseFloat(String($("tkCuota").value).replace(",", ".")) || null; if (b.cuota && b.cuota > 1000) b.cuota = null; b.monto = plata($("tkMonto").value); if ($("tkBono").checked) b.bono = 1; else delete b.bono;
    document.querySelectorAll("[data-tk]").forEach(el => { const p = b.patas[+el.dataset.i], k = el.dataset.tk; if (!p) return;
      if (k == "n") p.n = el.value.trim(); else if (k == "pk") p.pk = el.value; else { const v = parseInt(el.value); p.l = isNaN(v) ? 0.5 : v - 0.5; } });
    document.querySelectorAll("[data-tkan]").forEach(el => { const p = b.patas[+el.dataset.tkan]; if (p) { if (el.checked) p.anul = 1; else delete p.anul; } });
  }
  function juegoDe(n) {
    const st = A().st(), live = liveDe(st), G = ((st.REM && st.REM.g) || []).map(g => ({ k: g[3] || g[0] + g[1], a: g[0], b: g[1], hora: g[2], id: g[3] }));
    const row = (st.data || []).find(x => x.n == n); let g = row && G.find(x => x.a == row.eq || x.b == row.eq);
    if (!g && live) for (const lg of live.games) if ((lg.tablas || []).some(tb => (tb.rows || []).some(r => window.LP.sameName(r[0], n)))) { g = G.find(x => x.id == lg.id) || { k: lg.id, a: lg.a, b: lg.b, id: lg.id }; break; }
    return g || null;
  }
  function cajaJuego(g) {
    if (!g) return "";
    const live = liveDe(A().st()), lg0 = live && live.games.find(x => (g.id && x.id == g.id) || (x.a == g.a && x.b == g.b)), mm = lg0 && A().marcador(lg0), lg = lg0 && (!mm || !mm.a || [g.a, g.b].includes(mm.a) || [g.a, g.b].includes(mm.b)) ? lg0 : null;
    const T = window.LP.TEAM || {}, nom = x => esc(x) + ' <span class="sub">' + esc(window.LP.corto ? window.LP.corto(x) : "") + '</span>';
    if (lg) { const m = A().marcador(lg), fin = /final/i.test(m.est || lg.cabeza || ""), det = String(m.det || "").replace(/º cuarto · /, "º C ").replace(/cuarto/, "C");
      return '<div class="gbox"><span class="gd">' + (fin ? "Final" : '<i class="rd"></i>' + esc(det)) + '</span><span class="gt">' + nom(m.a || g.a) + '</span><b>' + esc(m.pa) + '</b><span class="gt">' + nom(m.b || g.b) + '</span><b>' + esc(m.pb) + '</b></div>'; }
    return '<div class="gbox"><span class="gd">' + esc(g.hora || "") + '</span><span class="gt">' + nom(g.a) + '</span><b></b><span class="gt">' + nom(g.b) + '</span><b></b></div>';
  }
  function slider(n, v, est, lineaTxt) {
    const has = v != null, max = Math.max(n / 0.88, (has ? v : 0) * 1.04, 1), pc = has ? Math.min(100, v / max * 100) : 0, lp = Math.min(96, n / max * 100);
    const c = est == "✅" ? "#30d158" : est == "❌" ? "#ff453a" : "#f2f2f7";
    return '<div class="sl"><div class="trk"><i style="width:' + pc + '%;background:' + c + '"></i><span class="tick" style="left:' + lp + '%"><em>' + esc(lineaTxt) + '</em></span>' +
      (has ? '<b class="bub" style="left:' + Math.max(6, Math.min(94, pc)) + '%;' + (est == "✅" ? "background:#30d158;color:#fff" : est == "❌" ? "background:#ff453a;color:#fff" : "") + '">' + v + '</b>' : "") + '</div></div>';
  }
  function pataHtml(p, E) {
    if (E.anul) return '<div class="pt an"><div class="ptn"><b>' + esc(p.n) + ' - ' + (p.pk == "dd" ? "Doble-doble" : E.n + "+ " + esc((MN[p.pk] || p.pk).toLowerCase())) + '</b><span class="pe anl">' + (p.dnp ? "No jugó" : "Anulada") + '</span></div></div>';
    const dot = E.e == "✅" ? "ok" : E.e == "❌" ? "ko" : E.v != null ? "on" : "";
    const tit = p.pk == "dd" ? "Doble-doble" : E.n + "+ " + esc((MN[p.pk] || p.pk).toLowerCase());
    const est = { "🟢": '<span style="color:#30d158">Va bien</span>', "🟡": '<span style="color:#ffd60a">Justo</span>', "🔴": '<span style="color:#ff453a">Viene atrás</span>', "✅": '<span style="color:#30d158">✓ Cumplida</span>', "❌": '<span style="color:#ff453a">✕ No llegó</span>' }[E.e] || "";
    return '<div class="pt ' + dot + '"><div class="ptn"><b>' + esc(p.n) + ' - ' + tit + (E.enc == 1 ? ' <span class="enc si">● en cancha</span>' : E.enc === 0 ? ' <span class="enc no">● banco</span>' : '') + '</b>' + (est ? '<span class="pe">' + est + '</span>' : "") + '</div><div class="sub">' + esc((MN[p.pk] || "").replace(/^1º cuarto: /, "1º C ")) + (E.t && !E.fin ? " · " + esc(E.t) : "") + '</div>' +
      (E.e == "⚪" ? "" : slider(E.n, E.v, E.e, p.pk == "dd" ? "Sí" : coma(E.n - .5))) + '</div>';
  }
  const abierto = t => t.cash == null && !t.patas.every(p => p.res || p.anul) && !t.patas.some(p => p.res == "p" && !p.anul);
  function jugRepetidos(nuevo) { const N = new Set(nuevo.patas.map(p => p.n)), r = new Set();
    TK.filter(t => t.id != nuevo.id && abierto(t)).forEach(t => t.patas.forEach(p => { if (!p.res && !p.anul && N.has(p.n)) r.add(p.n); })); return [...r]; }
  function exposicion() { const c = {}; TK.filter(abierto).forEach(t => { new Set(t.patas.filter(p => !p.res && !p.anul).map(p => p.n)).forEach(n => { c[n] = (c[n] || 0) + 1; }); });
    const r = Object.entries(c).filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]);
    if (!r.length) return ""; const eq = n => { const x = (A().st().data || []).find(p => p.n == n); return x ? " (" + esc(window.LP.corto ? window.LP.corto(x.eq) : x.eq) + ")" : ""; };
    return '<div class="al expo">👥 ' + r.map(([n, k]) => '<b>' + esc(n) + '</b>' + eq(n) + ' está en ' + k + ' tickets').join(" · ") + '. Si falla, se caen todos juntos.</div>'; }
  function ticketsCard() {
    const e = $("tickets"); if (!e) return;
    const cerrado = t => t.cash != null || t.patas.every(p => p.res || p.anul) || estadoTicket(t).fin == "perdido";
    const $m = x => "$" + Math.round(x).toLocaleString("es-AR");
    const act = TK.filter(t => !cerrado(t)), hist = TK.filter(cerrado);
    vis = act;
    const ST = {}; TK.forEach(t => { const s = estadoTicket(t); s.ch = chance(s); ST[t.id] = s; });
    const cuenta = L => { let ap = 0, co = 0; const fil = L.map(t => { const s = ST[t.id], st = t.bono ? 0 : (t.monto || 0);
        const c = s.fin == "cash" ? t.cash : s.fin == "ganado" ? (t.monto || 0) * (t.cuota || 0) - (t.bono ? (t.monto || 0) : 0) : 0; ap += st; co += c;
        return '<div class="cl"><span>' + esc(t.casa || "Ticket") + (t.cuota ? ' @' + coma(t.cuota) : '') + (t.bono ? ' <span class="sub">(bono)</span>' : '') + '<br><span class="sub">' + (s.fin == "cash" ? "cash out" : s.fin == "ganado" ? "ganado" : "perdido") + '</span></span><span>' + $m(st) + '</span><span>' + $m(c) + '</span><span style="color:' + (c - st >= 0 ? "#30d158" : "#ff453a") + '">' + (c - st >= 0 ? "+" : "−") + $m(Math.abs(c - st)) + '</span></div>'; });
      return { ap, co, res: co - ap, fil }; };
    const resTxt = r => '<b style="color:' + (r > 0 ? "#30d158" : r < 0 ? "#ff453a" : "inherit") + '">' + (r > 0 ? "+" : r < 0 ? "−" : "") + $m(Math.abs(r)) + '</b>';
    const jor = hist.filter(t => t.fecha == hoy()), CJ = cuenta(jor);
    let apO = 0, potO = 0; act.forEach(t => { if (t.monto) { apO += t.bono ? 0 : t.monto; potO += t.monto * (t.cuota || 0); } });
    const bal = (jor.length || act.length) ? '<div class="bal">' + (jor.length ? '<span><span class="sub">Apostado (terminados)</span><b>' + $m(CJ.ap) + '</b></span><span><span class="sub">Cobrado</span><b>' + $m(CJ.co) + '</b></span><span><span class="sub">Resultado</span>' + resTxt(CJ.res) + '</span>' +
        '<details class="cta"><summary class="sub">Ver la cuenta ticket por ticket</summary><div class="cl ch"><span>Ticket</span><span>Apostado</span><span>Cobrado</span><span>Resultado</span></div>' + CJ.fil.join("") + '<div class="sub" style="margin-top:6px">Si un monto no coincide, editá ese ticket. Las apuestas con bono no cuentan como plata apostada.</div></details>'
        : '<span class="sub" style="grid-column:1/-1">Todavía no terminó ningún ticket de esta jornada.</span>') +
      (act.length ? '<span class="sub balo">⏳ En juego: ' + $m(apO) + ' en ' + act.length + (act.length == 1 ? ' ticket' : ' tickets') + (potO ? ' · si salen cobrás ' + $m(potO) : '') + '</span>' : '') + '</div>' : "";
    let h = '<div class="glass card"><div class="estado"><b>🎟️ Mis tickets</b><span class="sub">' + (TK.length ? TK.length + " guardados" : "") + '</span></div>' +
      '<div class="sub">Subí la captura de tu apuesta (Betano, bet365, Stake…) y la sigo en vivo. Arriba van los que tienen más chance de salir; los terminados pasan al historial.</div>' +
      syncHtml() + '<label class="btn" style="display:inline-block">📸 Subir ticket<input type="file" id="tkFile" accept="image/*" multiple hidden></label><button class="btn s" id="tkManual">✍️ Cargar a mano</button><div class="sub" id="tkMsg"></div>' + bal + exposicion() +
      (() => { const L = A().st().LIVE, rt = L && L.rt && Date.now() - L.ts < 90000, hay = L && L.games && L.games.length && Date.now() - L.ts < 6 * 3600000;
        return '<div class="tkbar">' + (hay ? '<span class="sub">' + (rt ? '<b style="color:#30d158">⚡ Tiempo real</b> · ESPN · cada 20 s' : 'Datos en vivo del robot (' + A().hace(L.ts) + ')') + '</span>' : '<span></span>') +
          (act.length ? '<button class="btn s" id="tkAll">' + (act.some(t => OPN[t.id]) ? "Contraer todo" : "Expandir todo") + '</button>' : "") + '</div>'; })();
    if (BORR) h += editor();
    const grupo = t => 0;
    const orden = act.slice().sort((a, b) => (ST[b.id].ch - ST[a.id].ch) || (ST[a.id].tot - ST[a.id].g) - (ST[b.id].tot - ST[b.id].g) || (b.id > a.id ? 1 : -1));
    const tkHtml = t => { const s = ST[t.id];
      const pago = t.monto && t.cuota ? "$" + Math.round(t.monto * t.cuota).toLocaleString("es-AR") : "";
      const col = s.fin == "cash" ? "#30d158" : s.fin == "perdido" ? "#ff453a" : s.fin == "ganado" ? "#30d158" : "var(--mu)";
      const grupos = [], idx = {};
      t.patas.forEach((p, i) => { const g = juegoDe(p.n), k = g ? g.k : "?"; if (idx[k] == null) { idx[k] = grupos.length; grupos.push({ g, patas: [] }); } grupos[idx[k]].patas.push([p, s.E[i]]); });
      const dots = s.E.map(e => '<i class="dt ' + (e.anul ? "an" : e.e == "✅" ? "ok" : e.e == "❌" ? "ko" : e.v != null ? "on" : "") + '"></i>').join("");
      const pend = t.cash == null && !s.fin ? t.patas.map((p, i) => [p, s.E[i]]).filter(([p, e]) => e.v != null && e.e != "✅" && e.e != "❌" && !e.anul).map(([p, e]) => esc(p.n.split(" ").slice(-1)[0].replace(/^(Jr\.?|III|II)$/, p.n.split(" ").slice(-2)[0])) + " " + e.v + "/" + e.n).slice(0, 4).join(" · ") : "";
      const chTxt = !s.fin && t.cash == null ? '<span class="chp" style="color:' + (s.ch >= .5 ? "#30d158" : s.ch >= .2 ? "#ffd60a" : "#ff453a") + '">≈' + Math.round(s.ch * 100) + '% de salir</span>' : "";
      return '<details class="tkt" data-tid="' + t.id + '"' + (OPN[t.id] ? " open" : "") + '><summary><div class="tkh"><span><span class="chev">›</span><b>' + esc(t.casa || "Ticket") + '</b></span><span class="q">' + (t.cuota ? coma(t.cuota) : "—") + '</span></div>' +
        '<div class="dts">' + dots + chTxt + (pago && t.cash == null ? '<span class="sub">cobrás ' + pago + '</span>' : '') + '</div>' + (pend ? '<div class="sub pend">' + pend + '</div>' : '') +
        '<div class="tks"><span style="color:' + col + ';font-weight:700">' + s.txt + (s.fin == "cash" ? ' <span class="sub" style="font-weight:500">· si seguía: ' + s.base.replace(/^\S+ /, "") + '</span>' : "") + '</span><span class="sub">' + t.fecha.slice(8) + "/" + t.fecha.slice(5, 7) + '</span></div></summary>' +
        grupos.map(G => '<div class="blk">' + G.patas.map(([p, E]) => pataHtml(p, E)).join("") + cajaJuego(G.g) + '</div>').join("") +
        (t.monto ? '<div class="tkm"><span><span class="sub">Apuesta</span><br><b>$' + t.monto.toLocaleString("es-AR") + '</b></span><span style="text-align:right"><span class="sub">Ganancias potenciales</span><br><b>' + (pago || "—") + '</b></span></div>' : "") +
        (t.cash != null ? '<div class="tkm"><span class="sub">Cobraste con cash out</span><b style="color:#30d158">$' + Math.round(t.cash).toLocaleString("es-AR") + (t.monto ? ' (' + (t.cash >= t.monto ? "+" : "−") + '$' + Math.abs(Math.round(t.cash - t.monto)).toLocaleString("es-AR") + ')' : "") + '</b></div>' : "") +
        (CASHED == t.id ? '<div class="cashf"><input id="cashIn" inputmode="decimal" placeholder="¿Cuánto cobraste? ej: 104981,74"><button class="btn" id="cashOk">Guardar</button><button class="btn s" id="cashNo">Cancelar</button></div>' : "") +
        (t.cash != null ? '<button class="btn s" data-cashx="' + t.id + '">↩️ Quitar cash out</button>' : CASHED == t.id ? "" : '<button class="btn s" data-cash="' + t.id + '">💵 Cash out</button>') +
        '<button class="btn s" data-tke="' + t.id + '">✏️ Editar</button><button class="btn s" data-tkx="' + t.id + '">🗑 Borrar</button></details>';
    };
    h += orden.length ? orden.map(tkHtml).join("") : '<div class="sub vacio">No tenés tickets en juego.</div>';
    if (hist.length) { const dias = {}; hist.forEach(t => (dias[t.fecha] = dias[t.fecha] || []).push(t));
      const F = Object.keys(dias).sort().reverse().slice(0, 30), DN = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
      h += '<details class="hist"' + (OPN.__hist ? " open" : "") + ' data-tid="__hist"><summary class="sec" style="display:flex"><span>📚 Historial <span class="cnt">' + hist.length + '</span></span><span class="sub">' + (OPN.__hist ? "ocultar" : "ver") + '</span></summary>' +
        F.map(f => { const L = dias[f], C = cuenta(L), d = new Date(f + "T12:00:00");
          return '<details class="hday" data-tid="__d' + f + '"' + (OPN["__d" + f] ? " open" : "") + '><summary><span><b>' + DN[d.getDay()] + ' ' + f.slice(8) + '/' + f.slice(5, 7) + '</b> <span class="sub">· ' + L.length + (L.length == 1 ? ' ticket' : ' tickets') + '</span></span>' + resTxt(C.res) + '</summary>' +
            L.slice().sort((a, b) => (b.id > a.id ? 1 : -1)).map(tkHtml).join("") + '</details>'; }).join("") + '</details>';
    }
    e.innerHTML = h + '</div>'; bindSync();
    const msg = t => { const m = $("tkMsg"); if (m) m.textContent = t; };
    $("tkFile").onchange = async ev => { const f = [...ev.target.files]; if (!f.length) return;
      try { const tx = await ocr(f, msg); const r = leerTicket(tx); BORR = Object.assign({ fecha: hoy() }, r); if (!r.patas.length) { BORR.patas = [{ n: "", pk: "pts", l: 9.5, dudosa: true }]; msg("No reconocí jugadores: cargalos a mano abajo."); } else msg("Leí " + r.patas.length + " patas."); ticketsCard(); }
      catch (x) { msg("No se pudo leer: " + x.message); } };
    $("tkManual").onclick = () => { BORR = { fecha: hoy(), casa: "", cuota: null, monto: null, patas: [{ n: "", pk: "pts", l: 9.5 }] }; ticketsCard(); };
    if (BORR) {
      $("tkAdd").onclick = () => { leerEditor(); BORR.patas.push({ n: "", pk: "pts", l: 9.5 }); ticketsCard(); };
      $("tkCancel").onclick = () => { BORR = null; ticketsCard(); };
      $("tkSave").onclick = () => { leerEditor(); BORR.patas = BORR.patas.filter(p => p.n).map(p => Object.assign({ n: p.n, pk: p.pk, l: p.l }, p.anul ? { anul: 1 } : {})); if (!BORR.patas.length) { msg("Falta al menos una pata."); return; }
        BORR.id = BORR.id || Date.now().toString(36); const otros = jugRepetidos(BORR); TK = TK.filter(x => x.id != BORR.id); TK.push(BORR); BORR = null; guardar(); ticketsCard(); msg("✅ Ticket guardado. Lo sigo en vivo cuando empiece." + (otros.length ? " Ojo: " + otros.join(", ") + (otros.length > 1 ? " ya están" : " ya está") + " en otro ticket tuyo." : "")); };
      document.querySelectorAll("[data-tkdel]").forEach(b => b.onclick = () => { leerEditor(); BORR.patas.splice(+b.dataset.tkdel, 1); ticketsCard(); });
    }
    document.querySelectorAll("details.tkt,details.hist,details.hday").forEach(d => d.addEventListener("toggle", () => { OPN[d.dataset.tid] = d.open; if (d.classList.contains("hist")) { const x = d.querySelector(":scope>summary .sub"); if (x) x.textContent = d.open ? "ocultar" : "ver"; } const b = $("tkAll"); if (b) b.textContent = act.some(t => OPN[t.id]) ? "Contraer todo" : "Expandir todo"; }));
    if ($("tkAll")) $("tkAll").onclick = () => { const abrir = !act.some(t => OPN[t.id]); act.forEach(t => OPN[t.id] = abrir); ticketsCard(); };
    document.querySelectorAll("[data-cash]").forEach(b => b.onclick = () => { CASHED = b.dataset.cash; ticketsCard(); setTimeout(() => $("cashIn") && $("cashIn").focus(), 50); });
    document.querySelectorAll("[data-cashx]").forEach(b => b.onclick = () => { const t = TK.find(x => x.id == b.dataset.cashx); if (t) { delete t.cash; guardar(); ticketsCard(); A().tabsUpd && A().tabsUpd(); } });
    if ($("cashOk")) { $("cashOk").onclick = () => { const v = plata($("cashIn").value);
        if (!(v >= 0)) { $("cashIn").placeholder = "Poné un número"; $("cashIn").value = ""; return; } const t = TK.find(x => x.id == CASHED); if (t) t.cash = v; CASHED = null; guardar(); ticketsCard(); A().tabsUpd && A().tabsUpd(); };
      $("cashNo").onclick = () => { CASHED = null; ticketsCard(); }; }
    document.querySelectorAll("[data-tke]").forEach(b => b.onclick = () => { const t = TK.find(x => x.id == b.dataset.tke); if (!t) return; BORR = JSON.parse(JSON.stringify(t)); BORR.patas.forEach(p => { delete p.res; delete p.fin; }); CASHED = null; ticketsCard(); $("tickets").scrollIntoView({ behavior: "smooth" }); });
    document.querySelectorAll("[data-tkx]").forEach(b => b.onclick = () => { if (!confirm("¿Borrar este ticket?")) return; TK = TK.filter(t => t.id != b.dataset.tkx); guardar(); ticketsCard(); });
  }

  /* ---------- Ideas en vivo ---------- */
  function Phi(z) { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  const CORE = { pts: 1, reb: 1, ast: 1, pra: 1, pa: 1, pr: 1, ra: 1, fg3m: 1 };
  let SELI = {};
  function ideas(g) {
    const st = A().st(), m = A().marcador(g); if (/final/i.test(g.cabeza || "")) return [];
    const per = +((String(m.det || "").match(/(\d)º/) || [])[1] || 1), dif = Math.abs((+m.pa || 0) - (+m.pb || 0));
    const vistos = {}, out = [];
    (st.data || []).forEach(p => {
      const pk = window.LP.pkOf(p); if (!CORE[pk] || (p.eq != g.a && p.eq != g.b) || !p.v || p.v.length < 8) return;
      const k = p.n + "|" + pk; if (vistos[k]) return; vistos[k] = 1;
      const s = window.LP.liveFind(Object.assign({}, p, { pk }), { games: [g] }); if (!s || s.v == null || !(s.min >= 6)) return;
      const v = p.v.filter(x => x != null), mu = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.max(1, Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length));
      const exp = Math.max(s.min + 2, window.LP.num(p.mn) || 30); let rest = Math.max(0, exp - s.min);
      if (s.pf >= 5) rest *= .6; else if (s.pf >= 4) rest *= .8; if (per >= 3 && dif >= 18) rest *= .7; if (per >= 4 && dif >= 15) rest *= .6;
      const w = Math.min(.6, s.min / 40), media = rest * (w * s.v / s.min + (1 - w) * mu / exp), desv = sd * Math.sqrt(Math.max(.05, rest / exp)) + .4;
      const P = N => 1 - Phi((N - .5 - s.v - media) / desv);
      let seg = null, val = null;
      for (let N = s.v + 1; N <= s.v + Math.ceil(media + 3 * desv) + 1; N++) { const pr = P(N); if (pr >= .8) seg = { N, pr }; else if (pr >= .55) val = { N, pr }; }
      if (!seg && !val) return;
      const pre = Math.floor(p.l) + 1;
      out.push({ n: p.n, eq: p.eq, pk, s, seg, val, pre, score: ((seg ? seg.N : val.N) - pre) / Math.max(1, pre) + (seg ? .2 : 0) });
    });
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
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
    TK.forEach(t => { t.patas.forEach(p => { const g = juegoDe(p.n); if (g && mismoJuego(g, lg)) out.push([t, p]); }); });
    if (!out.length) return "";
    return out.map(([t, p]) => { const E = estadoPata(p); return '<div class="tkj"><span class="sub">' + esc(t.casa || "Ticket") + (t.cuota ? " @" + coma(t.cuota) : "") + '</span>' + pataHtml(p, E) + '</div>'; }).join("");
  }
  function selHtml() {
    const sel = Object.values(SELI); if (!sel.length) return "";
    const pc = sel.reduce((a, x) => a * x.pr, 1);
    return '<div class="betv"><div class="estado"><b>🧾 Tu bet en vivo · ' + sel.length + '</b><span><b>' + Math.round(pc * 100) + '%</b> · justa <b>' + coma((1 / pc).toFixed(2)) + '</b></span></div><div class="sub">' + sel.map(x => { const [n, pk, N] = x.id.split("|"); return esc(n.split(" ").slice(-1)[0]) + ' ' + N + '+ ' + esc((MN[pk] || "").toLowerCase()); }).join(" · ") + '</div><button class="btn s" id="ideaSave">🎟️ Guardar como ticket</button><button class="btn s" id="ideaClr">Limpiar</button></div>';
  }
  function bindLive(rerender) {
    document.querySelectorAll("[data-idea]").forEach(b => b.onclick = () => { const id = b.dataset.idea, base = id.split("|").slice(0, 2).join("|");
      if (SELI[id]) delete SELI[id]; else { Object.keys(SELI).forEach(k => { if (k.split("|").slice(0, 2).join("|") == base) delete SELI[k]; }); SELI[id] = { id, pr: +b.dataset.pr }; } rerender(); });
    if ($("ideaClr")) $("ideaClr").onclick = () => { SELI = {}; rerender(); };
    if ($("ideaSave")) $("ideaSave").onclick = () => { BORR = { fecha: hoy(), casa: "En vivo", cuota: null, monto: null, patas: Object.values(SELI).map(x => { const [n, pk, N] = x.id.split("|"); return { n, pk, l: +N - .5 }; }) }; SELI = {}; rerender(); ticketsCard(); A().irTab("tk"); };
  }
  /* ---------- Cierre con box scores finales (ESPN) ---------- */
  let LIQ = 0;
  async function liquidar() {
    if (Date.now() - LIQ < 5 * 60000) return; LIQ = Date.now();
    const pend = TK.filter(t => t.cash == null && t.patas.some(p => !p.res && !p.anul && !/^1q_/.test(p.pk)));
    const fechas = [...new Set(pend.map(t => t.fecha))].filter(f => f <= hoy()); if (!fechas.length) return;
    let cambio = 0;
    for (const f of fechas) {
      try {
        const sb = await (await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=" + f.replace(/-/g, ""), { cache: "no-store" })).json();
        const evs = sb.events || [], fin = evs.filter(e => ((((e.competitions || [])[0] || {}).status || {}).type || {}).state == "post"), todos = evs.length && fin.length == evs.length;
        const G = [];
        for (const ev of fin) { try { const S = await (await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=" + ev.id, { cache: "no-store" })).json(); G.push(A().espn(ev.id, ev, S)); } catch (e) {} }
        if (!G.length) continue;
        pend.filter(t => t.fecha == f).forEach(t => t.patas.forEach(p => {
          if (p.res || p.anul || /^1q_/.test(p.pk)) return;
          const s = window.LP.liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: G });
          if (s && s.v != null) { p.res = s.v > p.l ? "g" : "p"; p.fin = s.v; cambio++; }
          else if (todos && G.some(g => (g.tablas || []).length)) { const dnp = !G.some(g => (g.tablas || []).some(tb => (tb.rows || []).some(r => window.LP.sameName(r[0], p.n))));
            if (dnp && f < hoy()) { p.anul = 1; p.dnp = 1; cambio++; } }
        }));
      } catch (e) {}
    }
    if (cambio) { guardar(); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }
  }
  setTimeout(liquidar, 1500); setInterval(liquidar, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { LIQ = 0; setTimeout(liquidar, 800); } });

  window.TK = { guardarSilencioso(t) { const firma = x => x.patas.map(p => p.n + "|" + p.pk + "|" + p.l).sort().join(","), f = firma(t); if (TK.some(x => x.fecha == hoy() && firma(x) == f)) return; TK.push(Object.assign({ id: Date.now().toString(36), fecha: hoy(), monto: null }, t)); guardar(); if (!BORR && !CASHED) ticketsCard(); A().tabsUpd && A().tabsUpd(); }, nuevo(t) { BORR = Object.assign({ fecha: hoy(), monto: null }, t); ticketsCard(); setTimeout(() => { const m = $("tkMonto"); if (m) { m.scrollIntoView({ behavior: "smooth", block: "center" }); m.focus(); } }, 100); }, estadoPata, slider, ideasHtml, ticketsEnJuego, selHtml, bindLive, render() { try { if (!BORR && !CASHED) ticketsCard(); } catch (x) { console.error(x); } try { ideasCard(); } catch (x) { console.error(x); } }, leerTicket };
})();
