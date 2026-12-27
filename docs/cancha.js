/* 🏀 La cancha en vivo: anima cada jugada que publica ESPN (tiro desde donde salió, rebote, robo…). No inventa movimientos: solo dibuja lo que pasó.
   Local ataca a la derecha y visitante a la izquierda. Medidas en pies: 94 x 50, aro a 5,25 de la línea de fondo y a 10 de alto. */
(function () {
  const A = () => window.APP, L = () => window.LP, esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CAM = new Path2D("M9.8 2.5 15 1.8c.9 7 9.100 7 10 0l5.2.7c-.3 6.7 1.5 10.2 5.3 12.3V37a1.8 1.8 0 0 1-1.5 1.7c-9 1.5-19 1.5-28 0A1.8 1.8 0 0 1 4.5 37V14.8C8.3 12.7 10.1 9.2 9.8 2.5Z");
  const CUE = new Path2D("M14.6 2.2c1 8.2 9.8 8.2 10.8 0");
  const E = { g: null, cola: [], act: null, vis: {}, foco: 47, modo: "vivo", jug: "", pend: 0, reloj: 0, ult: null, puntos: [] };
  let caja, cv, cx, W = 0, H = 0, DPR = 1, raf = 0, MANUAL = 0;
  const ap = n => { const x = String(n || "").split(" "); return /^(Jr\.?|Sr\.?|II|III|IV)$/.test(x[x.length - 1]) ? x.slice(-2).join(" ") : x.slice(1).join(" ") || x[0]; };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3), lim = (a, b, x) => Math.max(a, Math.min(b, x));

  /* ---------- Cámara ---------- */
  const ALTO = 31, LEJOS = -46, PIT = Math.atan2(25, 71), sP = Math.sin(PIT), cP = Math.cos(PIT);
  const pr = (x, y, z) => { const dx = x - E.foco, dy = y - ALTO, dz = z - LEJOS, p = -dy * sP + dz * cP, u = dy * cP + dz * sP, f = W * 1.14 / Math.max(6, p); return [W / 2 + dx * f, W * .205 - u * f, f]; };
  const poli = (P, y) => { cx.beginPath(); P.forEach((p, i) => { const q = pr(p[0], y || 0, p[1]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); };
  const arco = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + r * Math.cos(t), z + r * Math.sin(t)]; });
  const lado = (izq, x) => izq ? x : 94 - x; // espeja la mitad
  const enCancha = j => { const izq = j.eq === E.g.a; return [lado(izq, 5.25 + (j.y == null ? 18 : j.y)), izq ? 50 - (j.x == null ? 25 : j.x) : (j.x == null ? 25 : j.x)]; };
  const aro = eq => [lado(eq === E.g.a, 5.25), 25];

  /* ---------- Piso, líneas y aros ---------- */
  function piso(N) {
    const g = cx.createLinearGradient(0, 0, 0, H * .42);
    N ? (g.addColorStop(0, "#04060d"), g.addColorStop(1, "#111a33")) : (g.addColorStop(0, "#2b2340"), g.addColorStop(1, "#6b4a3c"));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    // tribuna: puntos fijos que se mueven con la cámara
    for (let f = 0; f < 6; f++) for (let i = 0; i < 70; i++) { const h = Math.sin(i * 12.98 + f * 78.2) * 43758.5, r = h - Math.floor(h), q = pr(-20 + i * 1.95 + r, 6 + f * 3.1, 58 + f * 5); if (q[0] < -4 || q[0] > W + 4) continue; cx.fillStyle = `rgba(${r > .5 ? "255,214,170" : "150,175,255"},${(N ? .10 : .13) + r * .12})`; cx.beginPath(); cx.arc(q[0], q[1], q[2] * .55, 0, 7); cx.fill(); }
    // cartel con los colores de los dos equipos
    const ca = A().color(E.g.a), cb = A().color(E.g.b);
    [[ca, -6, 47], [cb, 47, 100]].forEach(([c, x0, x1]) => { const q = [pr(x0, 3.4, 55), pr(x1, 3.4, 55), pr(x1, 0, 55), pr(x0, 0, 55)]; cx.beginPath(); q.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.fillStyle = c; cx.globalAlpha = .85; cx.fill(); cx.globalAlpha = 1; });
    // tablas
    poli([[-9, -7], [103, -7], [103, 55], [-9, 55]]); cx.fillStyle = N ? "#101831" : "#d39a5c"; cx.fill();
    for (let z = 0; z < 50; z += 2) for (let k = 0; k < 6; k++) { const o = (z * 7 % 13) + k * 19 - 13, x0 = lim(0, 94, o), x1 = lim(0, 94, o + 19); if (x1 <= x0) continue; const v = Math.abs(Math.sin(z * 3.1 + k * 5.7)); poli([[x0, z], [x1, z], [x1, z + 2.03], [x0, z + 2.03]]); cx.fillStyle = N ? `rgb(${24 + v * 9 | 0},${34 + v * 10 | 0},${64 + v * 14 | 0})` : `rgb(${236 + v * 12 | 0},${190 + v * 16 | 0},${128 + v * 22 | 0})`; cx.fill(); }
    const lin = N ? "#ffb27a" : "#fff", gr = Math.max(1.1, W / 260);
    [1, 0].forEach(iz => { const X = x => lado(iz, x), c = iz ? ca : cb;
      poli([[X(0), 17], [X(19), 17], [X(19), 33], [X(0), 33]]); cx.fillStyle = c; cx.globalAlpha = N ? .5 : .78; cx.fill(); cx.globalAlpha = 1;
      cx.strokeStyle = lin; cx.lineWidth = gr; cx.lineJoin = "round"; cx.stroke();
      const t3 = arco(5.25, 25, 23.75, -1.19, 1.19, 40).map(p => [X(p[0]), p[1]]); poli([[X(0), 3], ...t3, [X(0), 47]]); cx.stroke();
      poli(arco(19, 25, 6, 0, 6.29, 30).map(p => [X(p[0]), p[1]])); cx.stroke();
      poli(arco(5.25, 25, 4, -1.57, 1.57, 14).map(p => [X(p[0]), p[1]])); cx.stroke(); });
    cx.strokeStyle = lin; cx.lineWidth = gr; poli([[0, 0], [94, 0], [94, 50], [0, 50], [0, 0]]); cx.stroke(); poli([[47, 0], [47, 50]]); cx.stroke(); poli(arco(47, 25, 6, 0, 6.29, 30)); cx.stroke();
    // luz sobre el parquet
    const q = pr(E.foco, 0, 22), l = cx.createRadialGradient(q[0], q[1], 0, q[0], q[1], W * .62); l.addColorStop(0, N ? "rgba(140,175,255,.17)" : "rgba(255,255,255,.26)"); l.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = l; cx.fillRect(0, 0, W, H);
  }
  // El piso son cientos de tablas: con la cámara quieta se copia de una imagen guardada
  const PG = { c: null, k: "" };
  function fondo(N) {
    if (Math.abs(E.foco - (E.fx == null ? 1e9 : E.fx)) < .04) E.foco = E.fx; const k = [E.foco.toFixed(3), N, W, DPR, E.g.a, E.g.b].join(), igual = k === PG.ant; PG.ant = k; cx.setTransform(1, 0, 0, 1, 0, 0);
    if (PG.k === k) return cx.drawImage(PG.c, 0, 0), cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); piso(N);
    if (igual) { PG.c = PG.c || document.createElement("canvas"); if (PG.c.width !== cv.width || PG.c.height !== cv.height) { PG.c.width = cv.width; PG.c.height = cv.height; } PG.c.getContext("2d").drawImage(cv, 0, 0); PG.k = k; }
  }
  function tablero(iz, N, red) {
    const X = x => lado(iz, x), b = X(4), linea = (P, c, w) => { cx.beginPath(); P.forEach((p, i) => { const q = pr(...p); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); cx.strokeStyle = c; cx.lineWidth = w; cx.stroke(); }, k = pr(b, 10, 25)[2];
    linea([[X(-5), 0, 25], [X(-5), 9, 25], [b, 11, 25]], N ? "#3a4568" : "#5b5f73", k * .7);
    cx.beginPath(); [[b, 9.2, 22], [b, 9.2, 28], [b, 13, 28], [b, 13, 22]].forEach((p, i) => { const q = pr(...p); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); cx.closePath(); cx.fillStyle = "rgba(225,238,255,.30)"; cx.fill(); cx.strokeStyle = "#fff"; cx.lineWidth = Math.max(1.4, k * .22); cx.stroke();
    linea([[b, 10, 25], [X(4.5), 10, 25]], "#ff5a1f", k * .3);
    const R = Array.from({ length: 19 }, (_, i) => [X(5.25) + .78 * Math.cos(i / 3), 10, 25 + .78 * Math.sin(i / 3)]);
    // red: se hincha cuando entra
    const s = red || 0; for (let i = 0; i < 10; i++) { const a = i * .63, m = .78 * (1 + s * .25), f = .42 + s * .32; linea([[X(5.25) + .78 * Math.cos(a), 10, 25 + .78 * Math.sin(a)], [X(5.25) + m * .8 * Math.cos(a + .25), 9.2 - s * .3, 25 + m * .8 * Math.sin(a + .25)], [X(5.25) + f * Math.cos(a + .5), 8.4 - s * .7, 25 + f * Math.sin(a + .5)]], "rgba(255,255,255,.85)", Math.max(.6, k * .07)); }
    linea(R, "#ff5a1f", Math.max(1.8, k * .24));
  }
  function pelota(x, y, z, giro) {
    const q = pr(x, y, z), s = pr(x, 0, z), r = Math.max(4, q[2] * .82);
    cx.fillStyle = `rgba(0,0,0,${lim(.08, .34, .34 - y * .011)})`; cx.beginPath(); cx.ellipse(s[0], s[1], r * 1.05, r * .36, 0, 0, 7); cx.fill();
    const g = cx.createRadialGradient(q[0] - r * .35, q[1] - r * .4, r * .1, q[0], q[1], r); g.addColorStop(0, "#ffb163"); g.addColorStop(.6, "#ee7420"); g.addColorStop(1, "#a43f08"); cx.fillStyle = g; cx.beginPath(); cx.arc(q[0], q[1], r, 0, 7); cx.fill();
    cx.save(); cx.translate(q[0], q[1]); cx.rotate(giro || 0); cx.strokeStyle = "rgba(60,20,0,.75)"; cx.lineWidth = Math.max(.7, r * .11); cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.moveTo(-r, 0); cx.lineTo(r, 0); cx.moveTo(0, -r); cx.lineTo(0, r); cx.stroke(); cx.restore();
  }
  function jugador(j, x, z, a, mia) {
    if (a <= 0) return; const s = pr(x, 0, z), t = Math.max(29, s[2] * 5.4) * (.6 + .4 * a), c = A().colCami(j.eq), y = s[1] - t * 1.12, num = A().num(j.n);
    cx.save(); cx.globalAlpha = lim(0, 1, a * 1.4);
    if (mia) { cx.strokeStyle = "#ffc93c"; cx.lineWidth = Math.max(2, t * .07); cx.shadowColor = "#ffc93c"; cx.shadowBlur = t * .4; cx.beginPath(); cx.ellipse(s[0], s[1], t * .52, t * .19, 0, 0, 7); cx.stroke(); cx.shadowBlur = 0; }
    cx.fillStyle = "rgba(0,0,0,.32)"; cx.beginPath(); cx.ellipse(s[0], s[1], t * .36, t * .12, 0, 0, 7); cx.fill();
    cx.translate(s[0] - t / 2, y); cx.scale(t / 40, t / 40); cx.fillStyle = c[0]; cx.fill(CAM); cx.strokeStyle = c[1]; cx.lineWidth = 1.9; cx.stroke(CUE); cx.strokeStyle = "rgba(255,255,255,.55)"; cx.lineWidth = .9; cx.stroke(CAM);
    cx.fillStyle = c[1]; cx.font = "800 17px Archivo,system-ui,sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(num, 20, 24.5); cx.restore();
    // nombre
    cx.save(); cx.globalAlpha = lim(0, 1, a * 1.6 - .5); cx.font = `750 ${Math.max(11, W / 32)}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; const tx = ap(j.n), w = cx.measureText(tx).width + 14, ny = s[1] + t * .3, h = Math.max(17, W / 21), nx = lim(w / 2 + 6, W - w / 2 - 6, s[0]); cx.fillStyle = mia ? "#ffc93c" : "rgba(8,12,24,.82)"; cx.beginPath(); cx.roundRect(nx - w / 2, ny - h / 2, w, h, h / 2); cx.fill(); cx.fillStyle = mia ? "#231700" : "#fff"; cx.fillText(tx, nx, ny + .5); cx.restore();
  }
  function marca(j, a, chica) { const [x, z] = enCancha(j), q = pr(x, 0, z), r = Math.max(chica ? 3.2 : 4.2, q[2] * (chica ? .62 : .8)); cx.save(); cx.globalAlpha = a; cx.lineWidth = Math.max(1.6, r * .42); cx.translate(q[0], q[1]); cx.scale(1, .62); if (j.ok) { cx.fillStyle = "#1fd06b"; cx.strokeStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.lineWidth = 1.2; cx.stroke(); } else { cx.strokeStyle = "#ff3f50"; cx.beginPath(); cx.moveTo(-r, -r); cx.lineTo(r, r); cx.moveTo(r, -r); cx.lineTo(-r, r); cx.stroke(); } cx.restore(); }

  /* ---------- Tus patas ---------- */
  // Solo tickets sin cerrar ni perdidos, y patas de hoy. hechas = las que ya se cumplieron
  function mias(hechas) { try { const V = [], hoy = ((A().st().REM || {}).fecha) || ""; for (const t of JSON.parse(localStorage.getItem("tickets") || "[]")) { if (t.cash != null || (t.patas || []).some(p => p.res == "p" && !p.anul)) continue; for (const p of t.patas || []) { if (p.anul || /^(otro|eq_)/.test(p.pk) || (hoy && (p.f || t.fecha) && (p.f || t.fecha) != hoy)) continue; if (hechas ? p.res == "g" : !p.res) V.push(Object.assign({}, p, { cs: t.casa })); } } return V; } catch (e) { return []; } }
  const sin1 = pk => String(pk).replace("1q_", ""), es1 = p => /^1q_/.test(p.pk);
  const PKJ = { tiro: ["pts", "pra", "pa", "pr"], reb: ["reb", "pra", "pr", "ra"], ast: ["ast", "pra", "pa", "ra"], rob: ["stl"], tap: ["blk"], per: ["tov"], fal: ["pf"] };
  function pataDe(n, tipo, j) { const P = E.mias.filter(p => L().sameName(p.n, n)); if (!P.length) return null; const pk = (PKJ[tipo] || []).concat(tipo == "tiro" ? [j.pts == 3 ? "fg3m" : "fg2m"] : []); return P.find(p => es1(p) ? j.per == 1 && pk.includes(sin1(p.pk)) : pk.includes(p.pk)) || null; }
  const SUM = { pra: ["pts", "reb", "ast"], pr: ["pts", "reb"], pa: ["pts", "ast"], ra: ["reb", "ast"] };
  function avance(p, id) { const o = tot(p.n, id), K = SUM[p.pk] || [sin1(p.pk)], s = K.every(k => o[k] != null) ? { v: K.reduce((a, k) => a + o[k], 0) } : L().liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: [E.g] }); if (!s || s.v == null) return ""; const n = Math.floor(p.l) + 1, m = L().mName(p).toLowerCase(); return p.u ? (s.v > p.l ? "❌ se pasó: " + s.v + " " + m : m + ": lleva " + s.v + ", tope " + Math.floor(p.l)) : s.v >= n ? "✅ " + n + "+ " + m + " cumplida" : m + ": " + s.v + " de " + n; }

  /* ---------- "Tus jugadas": qué necesitás de cada uno, siempre a la vista ---------- */
  const pide = p => { const m = L().mName(Object.assign({}, p, { pk: sin1(p.pk) })).toLowerCase().replace(" convertidos", "").replace("asistencias", "asist.").replace("pts + reb + ast", "p+r+a").replace("puntos", "pts"), n = Math.floor(p.l); return (p.u ? "menos de " + String(p.l).replace(".", ",") : (n + 1) + "+") + " " + (n + 1 == 1 && !p.u ? { triples: "triple", rebotes: "rebote", robos: "robo", tapones: "tapón" }[m] || m : m) + (es1(p) ? " 1ºC" : ""); };
  // ¿Está jugando ahora? 1 en cancha, 0 en el banco, null si no se sabe
  const dentro = n => { for (const t of E.g.tablas || []) { if (!t.enc || !t.enc.some(x => x === 1)) continue; const i = t.rows.findIndex(r => L().sameName(r[0], n)); if (i >= 0) return t.enc[i] === 1 ? 1 : 0; } return null; };
  // En qué casa está puesta: un sello chico al lado de la jugada (si está en varias, van todos)
  const SELLO = { b365: ["365", "bet365"], bano: ["B", "Betano"], bsson: ["Bs", "Betsson"], stk: ["S", "Stake"] }, sello = c => /365/.test(c || "") ? "b365" : /betano/i.test(c || "") ? "bano" : /betsson/i.test(c || "") ? "bsson" : /stake/i.test(c || "") ? "stk" : "";
  function tuyas() {
    const G = E.g, juega = n => (G.tablas || []).find(t => t.rows.some(r => L().sameName(r[0], n))), vis = {}, k = p => p.n + "|" + p.pk + "|" + p.l + "|" + (p.u || 0);
    const una = (V, lista) => V.forEach(p => { const t = juega(p.n); if (!t) return; const c = sello(p.cs), ya = vis[k(p)]; if (ya) { if (c && !ya.includes(c)) ya.push(c); return; } const cs = vis[k(p)] = c ? [c] : []; const f = es1(p) ? L().q1Find(p, [G]) : L().liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: [G] }), v = f && f.v != null ? +f.v : 0, n = Math.floor(p.l) + 1; lista.push({ p, cs, eq: t.eq, v, n, ok: !p.u && v >= n, mal: p.u ? v > p.l : v < n && (/final/i.test((G.m || {}).est || "") || (es1(p) && G.per > 1)) }); });
    const F = [], H = []; una(E.mias, F); una(mias(1), H); H.forEach(x => { x.ok = 1; x.mal = 0; });
    const ya = F.filter(x => x.ok).concat(H), falta = F.filter(x => !x.ok).sort((a, b) => (a.mal ? 1 : 0) - (b.mal ? 1 : 0) || (es1(b.p) ? 1 : 0) - (es1(a.p) ? 1 : 0) || (a.n - a.v) - (b.n - b.v));
    if (!ya.length && !falta.length) return "";
    const ficha = x => { const st = x.ok ? "✅" : x.mal ? "❌" : x.v + (x.p.u ? "" : "<small>/" + x.n + "</small>"), pc = x.ok ? 100 : Math.min(100, x.v / (x.p.u ? Math.max(.5, x.p.l) : x.n) * 100);
      const d = x.ok || x.mal ? null : dentro(x.p.n);
      return '<div class="cnpf' + (x.ok ? " ok" : x.mal ? " mal" : d == null ? "" : d ? " den" : " ban") + '"' + (d == null ? "" : ' title="' + (d ? "En cancha" : "En el banco") + '"') + '>' + A().cami(x.p.n, x.eq, "s") + '<span class="in"><b>' + esc(ap(x.p.n)) + '</b><span>' + esc(pide(x.p)) + '</span></span><b class="cnpv">' + st + '</b><span class="cnsb"><i><u style="width:' + pc + '%"></u></i>' + x.cs.slice().sort().map(c => '<s class="cnc ' + c + '" title="' + SELLO[c][1] + '">' + SELLO[c][0] + '</s>').join("") + '</span></div>'; };
    // Las cerradas ya no se miran: van chiquitas, en una línea, abajo de las que faltan
    const sellos = x => x.cs.slice().sort().map(c => '<s class="cnc ' + c + '" title="' + SELLO[c][1] + '">' + SELLO[c][0] + '</s>').join(""), chica = x => '<span class="cnhe' + (x.mal ? " mal" : "") + '">' + (x.mal ? "❌" : "✅") + ' <b>' + esc(ap(x.p.n)) + '</b> <em>' + esc(pide(x.p)) + '</em>' + sellos(x) + '</span>';
    const abiertas = falta.filter(x => !x.mal), cerradas = ya.concat(falta.filter(x => x.mal));
    return '<div class="cnpt">★ Tus jugadas</div>' + (abiertas.length ? '<div class="cnpg">' + abiertas.map(ficha).join("") + '</div>' : '') + (cerradas.length ? '<div class="cnhs">' + cerradas.map(chica).join("") + '</div>' : '');
  }

  /* ---------- Texto de cada jugada ---------- */
  const mts = d => (d * .3048).toFixed(d * .3048 < 9.95 ? 1 : 0).replace(".", ",") + " m";
  function texto(j) {
    const n = ap(j.n), d = j.d >= 3 ? " desde " + mts(j.d) : "";
    if (j.k == "tiro") { const q = (j.t3 ? "triple" : j.vol ? "volcada" : j.ban ? "bandeja" : "doble") + d; return j.ok ? ["+" + j.pts, n, q[0].toUpperCase() + q.slice(1) + (j.n2 ? ", pase de " + ap(j.n2) : "")] : ["✕", n, (j.tap ? "Tapón de " + ap(j.tap) + " a un" : "Erró un") + (j.t3 || !(j.vol || j.ban) ? " " : "a ") + q]; }
    if (j.k == "libre") return [j.ok ? "+1" : "✕", n, j.ok ? "Tiro libre adentro" : "Erró el tiro libre"];
    if (j.k == "reb") return ["R", n, "Rebote " + (j.of ? "ofensivo" : "defensivo")];
    if (j.k == "per") return ["P", n, "Pérdida" + (j.n2 ? ", la robó " + ap(j.n2) : "")];
    if (j.k == "fal") return ["F", n, "Falta"];
    return ["·", n || "", j.tx || ""];
  }
  const DUR = { tiro: 2900, libre: 1900, reb: 1700, per: 2000, fal: 1700 };

  const VAN = { pts: "pts", reb: "reb", ast: "ast", fg3m: "tri", stl: "rob", blk: "tap", tov: "pér", pf: "fal" };
  const tot = (n, id) => L().totalesDe(E.g.pl, nomPl(n), id);
  const nomPl = n => { for (const j of E.g.pl) for (const x of [j.n, j.n2, j.tap]) if (x && L().sameName(x, n)) return x; return n; };
  // Lo que suma cada jugada: [quién, equipo, mercado, texto, color]. El segundo es el compañero que asistió, robó o tapó
  const rival = e => e === E.g.a ? E.g.b : E.g.a;
  function suma(j) {
    if (j.k == "tiro") return [j.ok ? [j.n, j.eq, "pts", "+" + j.pts, "#38f08c"] : null, j.ok && j.n2 ? [j.n2, j.eq, "ast", "+1 asistencia", "#6cb8ff"] : j.tap ? [j.tap, rival(j.eq), "blk", "+1 tapón", "#c79bff"] : null];
    if (j.k == "libre") return [j.ok ? [j.n, j.eq, "pts", "+1", "#38f08c"] : null, null];
    if (j.k == "reb") return [[j.n, j.eq, "reb", "+1 rebote", "#ffbe55"], null];
    if (j.k == "per") return [[j.n, j.eq, "tov", "+1 pérdida", "#ff6b78"], j.n2 ? [j.n2, rival(j.eq), "stl", "+1 robo", "#c79bff"] : null];
    return [[j.n, j.eq, "pf", "+1 falta", "#ffe14d"], null];
  }
  function flota(tx, col, x, y, t, a) { cx.save(); cx.globalAlpha = lim(0, 1, a); cx.font = `900 ${t}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.lineJoin = "round"; cx.lineWidth = t / 7; cx.strokeStyle = "rgba(6,9,20,.8)"; const m = cx.measureText(tx).width / 2 + 8; x = lim(m, W - m, x); cx.strokeText(tx, x, y); cx.fillStyle = col; cx.fillText(tx, x, y); cx.restore(); }
  // Cartelito del que asistió, robó o tapó: no se sabe dónde estaba parado, así que va aparte de la cancha
  function chapa(S, id, a, izq) {
    if (!S || a <= 0) return; const e = ease(a), w = Math.min(W * .47, 190), h = W * .115, x = izq ? W - w - 8 + (1 - e) * 26 : 8 - (1 - e) * 26, y = H - h - 8, c = A().colCami(S[1]), t = h * .8;
    cx.save(); cx.globalAlpha = lim(0, 1, e); cx.fillStyle = "rgba(8,12,24,.86)"; cx.strokeStyle = S[4]; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(x, y, w, h, h * .32); cx.fill(); cx.stroke();
    cx.save(); cx.translate(x + 7, y + (h - t) / 2); cx.scale(t / 40, t / 40); cx.fillStyle = c[0]; cx.fill(CAM); cx.strokeStyle = "rgba(255,255,255,.6)"; cx.lineWidth = 1; cx.stroke(CAM); cx.fillStyle = c[1]; cx.font = "800 17px Archivo,system-ui,sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(A().num(S[0]), 20, 24.5); cx.restore();
    const tx = x + t + 14, mx = w - t - 22; cx.textAlign = "left"; cx.textBaseline = "alphabetic"; cx.fillStyle = S[4]; cx.font = `850 ${h * .33}px Archivo,system-ui,sans-serif`; cx.fillText(S[3], tx, y + h * .44, mx); cx.fillStyle = "#fff"; cx.font = `650 ${h * .28}px Archivo,system-ui,sans-serif`; cx.fillText(ap(S[0]) + ", lleva " + tot(S[0], id)[S[2]], tx, y + h * .79, mx); cx.restore();
  }

  /* ---------- Un cuadro ---------- */
  function cuadro(t) {
    if (!E.g || !W) return; const N = document.documentElement.dataset.modo == "noche", J = E.act, el = J ? (t - J.t0) * J.vel : 0, tiros = E.modo == "tiros";
    const w0 = J || E.ult, izqda = tiros ? E.eqT === E.g.a : w0 && (w0.k == "reb" && !w0.of ? w0.eq !== E.g.a : w0.eq === E.g.a), fx = tiros || w0 ? (izqda ? 22.5 : 71.5) : 47; const dt = Math.min(60, t - (E.reloj || t)); E.reloj = t; E.fx = fx; E.foco += (fx - E.foco) * (1 - Math.pow(.0022, dt / 1000));
    fondo(N);
    if (tiros) { const T = E.g.pl.filter(j => j.k == "tiro" && j.eq === E.eqT && (!E.jug || j.n === E.jug)); T.forEach(j => marca(j, .95)); tablero(1, N); tablero(0, N); return; }
    E.puntos.forEach((j, i) => marca(j, .22 + .1 * i, 1));
    // Tiempo muerto o descanso: el último sale caminando hacia el banco y la cancha queda vacía
    const par = !J && !E.cola.length && !!E.g.pausa; if (par && !E.sal) { E.sal = t; E.quieto = Math.max(E.quieto || 0, t + 1700); } if (!par) E.sal = 0; const ida = par ? (t - E.sal) / 900 : 0;
    const v = ida >= 1 ? null : J || E.ult; let red = 0, bola = null, jg = null;
    if (v && (v.k == "tiro" || v.k == "libre")) {
      const [x, z] = v.k == "libre" ? [lado(v.eq === E.g.a, 19), 25] : enCancha(v), [ax, az] = aro(v.eq), D = Math.hypot(x - ax, z - az), a0 = v.k == "libre" ? 200 : 420, vu = 620 + D * 17, f = J ? (el - a0) / vu : 9, sale = Math.sin(v.id * 7.3) * 1.3;
      jg = [v, x, z, J ? ease(el / 300) : 1];
      const tray = q => [x + (ax - x) * q, 7.5 + (10.2 - 7.5) * q + 4 * (3.4 + D * .24) * q * (1 - q), z + (az - z) * q];
      if (v.tap && f > .28) { const c = (el - a0 - vu * .28) / 1000, p = tray(.28), m = ax < 47 ? 1 : -1; bola = J ? [p[0] + m * 13 * c, Math.max(.8, p[1] + 5 * c - 17 * c * c), p[2] - 7 * c, c * 12] : null; }
      else if (f <= 0) bola = [x + .9, 7.2, z - .2, 0];
      else if (f < 1) { bola = [...tray(f), f * 9]; cx.save(); for (let i = 1; i < 16; i++) { const q = f - i * .035; if (q < 0) break; const p = pr(...tray(q)); cx.globalAlpha = .5 * (1 - i / 16); cx.fillStyle = v.ok ? "#ffd27a" : "#ffe9d2"; cx.beginPath(); cx.arc(p[0], p[1], p[2] * .5 * (1 - i / 20), 0, 7); cx.fill(); } cx.restore(); }
      else if (v.ok) { const c = (el - a0 - vu) / 1000; red = J ? Math.max(0, Math.sin(Math.min(1, c / .45) * 3.14)) : 0; const y = Math.max(.8, 10.2 - 26 * c * c - 3 * c); bola = J ? [ax, y, az, 9] : null;
        if (J && c < 1.3) { const p = pr(ax + (ax < 47 ? 7 : -7), 9 + c * 2, az); flota("+" + v.pts, "#38f08c", p[0], Math.max(p[1], W / 9 + 2), W / 9.5, 2.6 - c * 2.2); } }
      else if (J) { const c = (el - a0 - vu) / 1000, m = lado(v.eq === E.g.a, 1) < 47 ? 1 : -1; bola = [ax + m * 6 * c, Math.max(.8, 10.2 + 9 * c - 16 * c * c), az + sale * 6 * c, 9 + c * 8]; }
    } else if (v && v.k == "reb") { const eqAro = v.of ? v.eq : v.eq === E.g.a ? E.g.b : E.g.a, [ax] = aro(eqAro), m = ax < 47 ? 1 : -1, x = ax + m * 4.5, z = 22; const a = J ? ease(el / 280) : 1; jg = [v, x, z, a]; bola = [x + .6, J && el < 420 ? 10.2 - 2.4 * ease(el / 420) : 7.6, z - .6, 0]; }
    else if (v && v.n) { const [x, z] = v.x == null ? [lado(v.eq === E.g.a, 32), 21] : enCancha(v); jg = [v, x, z, J ? ease(el / 280) : 1]; }
    if (jg && ida > 0) { const p = ida * ida; jg[2] += (54 - jg[2]) * p; jg[3] = 1 - p; bola = null; }
    if (par) { const q = pr(E.foco, 0, 25), a = lim(0, 1, (t - E.sal - 500) / 500); cx.save(); cx.globalAlpha = a * .92; cx.font = `850 ${W / 19}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; const tx = E.g.pausa.replace("⏸ ", ""), w = cx.measureText(tx).width + W / 13; cx.fillStyle = "rgba(8,12,24,.72)"; cx.beginPath(); cx.roundRect(q[0] - w / 2, q[1] - W / 23, w, W / 11.5, W / 23); cx.fill(); cx.fillStyle = "#ffc93c"; cx.fillText(tx, q[0], q[1] + 1); cx.restore(); }
    const cerca = jg && jg[2] < 25; if (!cerca && jg) jugador(...jg, !!v.mia);
    tablero(1, N, v && v.eq === E.g.a ? red : 0); tablero(0, N, v && v.eq === E.g.b ? red : 0);
    if (cerca) jugador(...jg, !!v.mia);
    if (bola) pelota(...bola);
    if (v && jg && !par) { const S = suma(v), D = v.k == "tiro" ? 420 + 620 + Math.hypot(jg[1] - aro(v.eq)[0], jg[2] - 25) * 17 : 0;
      if (J && !["tiro", "libre"].includes(v.k) && S[0]) { const q = pr(jg[1], 0, jg[2]), c = el / 1000; flota(S[0][3], S[0][4], q[0], q[1] - Math.max(30, q[2] * 5.4) * 1.35 - c * 9, W / 15, Math.min(c * 6, 4.4 - c * 2.4)); }
      chapa(S[1], v.id, J ? (el - (v.tap ? D * .45 : D)) / 260 : 1, izqda); }
    if (J && el > DUR[J.k]) { E.ult = J; E.act = null; if (J.k == "tiro") { E.puntos.push(J); if (E.puntos.length > 6) E.puntos.shift(); } sigue(t); if (!E.act) E.quieto = t + 900; }
  }
  function sigue(t) { const j = E.cola.shift(); if (!j) return; j.t0 = t; j.vel = E.cola.length > 7 ? 2.2 : E.cola.length > 3 ? 1.45 : 1; E.act = j; j.eq = j.eq || E.g.a; rotulo(j); }
  function bucle(t) { raf = 0; if (MANUAL) return; const ve = cv && cv.isConnected && cv.offsetParent && !document.hidden; if (!ve) return; if (t - (E.pinto || 0) >= 30) { E.pinto = t; cuadro(t); } if ((E.modo != "tiros" && (E.act || E.cola.length)) || t < (E.quieto || 0)) raf = requestAnimationFrame(bucle); }
  const anda = () => { E.reloj = 0; E.quieto = performance.now() + 900; if (!raf) raf = requestAnimationFrame(bucle); };

  /* ---------- Rótulo, los cinco y botones ---------- */
  function franja(o, sube) { return '<div class="cnx">' + Object.keys(VAN).map(k => '<span' + (k === sube ? ' class="up"' : '') + '><b>' + o[k] + '</b>' + VAN[k] + '</span>').join("") + '</div>'; }
  function rotulo(j) {
    const r = caja.querySelector(".cnr"); if (!j) { r.innerHTML = '<span class="sub">Esperando la próxima jugada…</span>'; A().pinta(caja.querySelector(".cnf"), ""); return; }
    const T = texto(j), m = j.mia, cl = j.k == "tiro" || j.k == "libre" ? (j.ok ? "si" : "no") : "";
    r.innerHTML = '<b class="cnk ' + cl + '">' + T[0] + '</b><span class="in"><b>' + esc(T[1]) + '</b><span class="sub">' + esc(T[2]) + '</span>' + (m ? '<span class="cnm">★ ' + esc(ap(m.n)) + ', ' + esc(avance(m, j.id) || "tu pata") + '</span>' : '') + '</span><span class="cnh">' + (j.per > 4 ? "PR" : j.per + "º C") + '<br>' + esc(j.clk) + '</span>';
    const S = suma(j)[0]; A().pinta(caja.querySelector(".cnf"), franja(tot(j.n, j.id), S && S[2]));
    r.classList.toggle("mia", !!m); r.style.animation = "none"; r.offsetWidth; r.style.animation = "";
  }
  function mapa() {
    const r = caja.querySelector(".cnr"), T = E.g.pl.filter(j => j.k == "tiro" && j.eq === E.eqT && (!E.jug || j.n === E.jug)), a = T.filter(j => j.ok).length, t3 = T.filter(j => j.t3), a3 = t3.filter(j => j.ok).length;
    r.classList.remove("mia"); r.innerHTML = '<b class="cnk">' + a + '/' + T.length + '</b><span class="in"><b>' + esc(E.jug ? E.jug : L().corto(E.eqT)) + '</b><span class="sub">' + (T.length ? 'Tiros de campo, ' + a3 + ' de ' + t3.length + ' en triples' : 'Todavía no tiró') + '</span></span><span class="cnh"><i class="ok"></i>adentro<br><i class="ko"></i>afuera</span>';
    A().pinta(caja.querySelector(".cnf"), E.jug ? franja(tot(E.jug, 1e9)) : "");
  }
  function cinco() {
    const q = eq => { const t = (E.g.tablas || []).find(x => x.eq === eq); if (!t || !t.enc) return ""; return t.rows.filter((_, i) => t.enc[i] === 1).slice(0, 5).map(r => { const n = r[0], m = E.mias.some(p => L().sameName(p.n, n)); return '<button class="cnj' + (m ? " mia" : "") + (E.jug && L().sameName(E.jug, n) ? " on" : "") + '" data-cj="' + esc(n) + '" data-ce="' + eq + '" aria-label="Tiros de ' + esc(n) + '">' + A().cami(n, eq, "s") + '<span' + (ap(n).length > 9 ? ' class="l"' : '') + '>' + esc(ap(n)) + '</span></button>'; }).join(""); };
    A().pinta(caja.querySelector(".cn5"), '<div>' + q(E.g.a) + '</div><div>' + q(E.g.b) + '</div>');
    caja.querySelectorAll("[data-cm]").forEach(b => b.classList.toggle("on", b.dataset.cm == E.modo));
    const s = caja.querySelector(".cne"); s.hidden = E.modo != "tiros"; s.innerHTML = [E.g.a, E.g.b].map(e => '<button data-eqt="' + e + '" class="' + (e === E.eqT ? "on" : "") + '">' + esc(L().corto(e)) + '</button>').join("");
  }
  function crear() {
    caja = document.createElement("div"); caja.className = "cn"; caja.innerHTML = '<div class="cnv"><canvas aria-label="La cancha, con cada jugada"></canvas><div class="cnb"><button data-cm="vivo">Jugadas</button><button data-cm="tiros">Tiros</button></div><div class="cne" hidden></div></div><div class="cnp"></div><div class="cnr"></div><div class="cnf"></div><div class="cn5"></div>';
    cv = caja.querySelector("canvas"); cx = cv.getContext("2d");
    caja.addEventListener("click", e => { const m = e.target.closest("[data-cm]"), q = e.target.closest("[data-eqt]"), j = e.target.closest("[data-cj]");
      if (m) { E.modo = m.dataset.cm; E.jug = ""; E.eqT = E.eqT || E.g.b; } else if (q) { E.eqT = q.dataset.eqt; E.jug = ""; } else if (j) { const n = (E.g.pl.find(x => x.n && L().sameName(x.n, j.dataset.cj)) || {}).n || j.dataset.cj, ya = E.modo == "tiros" && E.jug === n; E.modo = ya ? "vivo" : "tiros"; E.jug = ya ? "" : n; E.eqT = j.dataset.ce; } else return;
      cinco(); if (E.modo != "tiros" && E.act) E.act.t0 = performance.now(); E.modo == "tiros" ? mapa() : rotulo(E.act || E.ult); anda(); });
    new ResizeObserver(mide).observe(caja.querySelector(".cnv")); document.addEventListener("visibilitychange", () => { if (!document.hidden) anda(); });
  }
  function mide() { const r = cv.parentElement.getBoundingClientRect(); if (!r.width || Math.abs(r.width - W) < 1) return; W = r.width; H = Math.round(W * .51); DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.height = H + "px"; anda(); }

  /* ---------- Entrada: la llama la pestaña Vivo cada vez que se dibuja ---------- */
  function poner(hueco, g) {
    if (!hueco) return; if (!g || !g.pl || !g.pl.length || !CanvasRenderingContext2D.prototype.roundRect) { hueco.remove(); return; }
    if (!caja) crear(); const nuevo = !E.g || E.g.id !== g.id; E.g = g; E.mias = mias();
    if (nuevo) { Object.assign(E, { cola: [], act: null, ult: null, vis: {}, jug: "", modo: "vivo", eqT: g.b, puntos: [] }); }
    if (hueco !== caja) hueco.replaceWith(caja); mide();
    const fin = /final/i.test((g.m || {}).est || g.cabeza || ""), P = g.pl.filter(j => DUR[j.k]), sin = P.filter(j => !E.vis[j.id]); P.forEach(j => { E.vis[j.id] = 1; });
    const cola = (nuevo ? sin.slice(fin ? -1 : -4) : sin.slice(-12)).map(j => { const o = Object.assign({}, j); o.mia = pataDe(j.n, j.k == "libre" ? "tiro" : j.k, j) || (j.n2 && pataDe(j.n2, j.k == "tiro" ? "ast" : "rob", j)) || (j.tap && pataDe(j.tap, "tap", j)) || null; return o; });
    if (nuevo) E.puntos = P.filter(j => j.k == "tiro").slice(-10, -4);
    E.cola.push(...cola); if (E.cola.length > 8) E.cola = E.cola.filter((j, i, Q) => i >= Q.length - 6 || (j.mia && i >= Q.length - 20)); if (!E.act && E.cola.length) sigue(MANUAL || performance.now()); else if (!E.act && E.modo == "vivo") rotulo(E.ult);
    A().pinta(caja.querySelector(".cnp"), tuyas()); cinco(); if (E.modo == "tiros") mapa(); anda();
  }
  window.CANCHA = { poner, film: t => { MANUAL = t || 1; cuadro(t); }, est: E };
})();
