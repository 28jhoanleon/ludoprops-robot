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
  const pr = (x, y, z) => { const dx = x - E.foco, dy = y - ALTO, dz = z - LEJOS, p = -dy * sP + dz * cP, u = dy * cP + dz * sP, f = W * (E.zm || 1.42) / Math.max(6, p); return [W / 2 + dx * f, (E.yo || W * .255) - u * f, f]; };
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
    // tribuna: público sentado, en filas
    const caT = A().color(E.g.a), cbT = A().color(E.g.b), azar = n => { const h = Math.sin(n) * 43758.5453; return h - Math.floor(h); };
    for (let f = 9; f >= 0; f--) for (let i = 0; i < 74; i++) { const r = azar(i * 12.98 + f * 78.2), r2 = azar(i * 7.13 + f * 31.7), xx = -26 + i * 2 + (f % 2) + r * .5, q = pr(xx, 5.6 + f * 2.5 + r2 * .35, 59 + f * 3.4); if (q[0] < -9 || q[0] > W + 9 || q[1] < -9) continue; if (r2 < .07) continue;
      const k = q[2], luz = (N ? .62 : .8) - f * .045, ro = r > .72 ? (xx < 47 ? caT : cbT) : r > .45 ? "#e8e6ee" : r > .2 ? "#4a5372" : "#8a6f86"; cx.globalAlpha = 1; cx.fillStyle = mez(ro, -1 + luz * .62); cx.beginPath(); cx.ellipse(q[0], q[1] + k * 1.25, k * .86, k * .98, 0, 0, 7); cx.fill(); cx.fillStyle = mez(["#e2b594", "#a8734d", "#c98f66", "#7a4d33"][Math.floor(r2 * 4)], -1 + luz * .8); cx.beginPath(); cx.arc(q[0], q[1], k * .44, 0, 7); cx.fill(); }
    { const g3 = cx.createLinearGradient(0, 0, 0, pr(E.foco, 0, 55)[1]); g3.addColorStop(0, "rgba(4,6,14,.86)"); g3.addColorStop(.75, "rgba(4,6,14,.30)"); g3.addColorStop(1, "rgba(4,6,14,.12)"); cx.fillStyle = g3; cx.fillRect(0, 0, W, H); }
    // cartel con los colores de los dos equipos
    const ca = A().color(E.g.a), cb = A().color(E.g.b);
    [[ca, -6, 47], [cb, 47, 100]].forEach(([c, x0, x1]) => { const q = [pr(x0, 3.4, 55), pr(x1, 3.4, 55), pr(x1, 0, 55), pr(x0, 0, 55)]; cx.beginPath(); q.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.fillStyle = c; cx.fill(); });
    { const b0 = pr(E.foco, 3.4, 55), b1 = pr(E.foco, 0, 55), g4 = cx.createLinearGradient(0, b0[1], 0, b1[1]); g4.addColorStop(0, "rgba(255,255,255,.30)"); g4.addColorStop(.25, "rgba(255,255,255,.04)"); g4.addColorStop(1, "rgba(0,0,0,.38)"); cx.fillStyle = g4; cx.fillRect(0, b0[1], W, b1[1] - b0[1]);
      cx.font = `900 ${(b1[1] - b0[1]) * .5}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "rgba(255,255,255,.82)"; const nA = L().corto(E.g.a).toUpperCase(), nB = L().corto(E.g.b).toUpperCase(); [6, 30].forEach(x => { const q = pr(x, 1.7, 55); cx.fillText(nA, q[0], q[1]); }); [64, 88].forEach(x => { const q = pr(x, 1.7, 55); cx.fillText(nB, q[0], q[1]); }); }
    // tablas
    poli([[-9, -7], [103, -7], [103, 55], [-9, 55]]); cx.fillStyle = N ? "#1b2340" : "#c98a4c"; cx.fill();
    for (let z = 0; z < 50; z += 2) for (let k = 0; k < 6; k++) { const o = (z * 7 % 13) + k * 19 - 13, x0 = lim(0, 94, o), x1 = lim(0, 94, o + 19); if (x1 <= x0) continue; const v = Math.abs(Math.sin(z * 3.1 + k * 5.7)); poli([[x0, z], [x1, z], [x1, z + 2.03], [x0, z + 2.03]]); cx.fillStyle = N ? `rgb(${150 + v * 20 | 0},${98 + v * 16 | 0},${54 + v * 13 | 0})` : `rgb(${236 + v * 12 | 0},${190 + v * 16 | 0},${128 + v * 22 | 0})`; cx.fill(); }
    const lin = N ? "#fff3e2" : "#fff", gr = Math.max(1.1, W / 260);
    [1, 0].forEach(iz => { const X = x => lado(iz, x), c = iz ? ca : cb;
      poli([[X(0), 17], [X(19), 17], [X(19), 33], [X(0), 33]]); cx.fillStyle = c; cx.globalAlpha = .86; cx.fill(); cx.globalAlpha = 1;
      cx.strokeStyle = lin; cx.lineWidth = gr; cx.lineJoin = "round"; cx.stroke();
      const t3 = arco(5.25, 25, 23.75, -1.19, 1.19, 40).map(p => [X(p[0]), p[1]]); poli([[X(0), 3], ...t3, [X(0), 47]]); cx.stroke();
      poli(arco(19, 25, 6, 0, 6.29, 30).map(p => [X(p[0]), p[1]])); cx.stroke();
      poli(arco(5.25, 25, 4, -1.57, 1.57, 14).map(p => [X(p[0]), p[1]])); cx.stroke(); });
    cx.strokeStyle = lin; cx.lineWidth = gr; poli([[0, 0], [94, 0], [94, 50], [0, 50], [0, 0]]); cx.stroke(); poli([[47, 0], [47, 50]]); cx.stroke(); poli(arco(47, 25, 6, 0, 6.29, 30)); cx.stroke();
    // luz sobre el parquet
    const q = pr(E.foco, 0, 22), l = cx.createRadialGradient(q[0], q[1], 0, q[0], q[1], W * .62); l.addColorStop(0, N ? "rgba(255,236,205,.30)" : "rgba(255,255,255,.30)"); l.addColorStop(1, "rgba(255,236,205,0)"); cx.fillStyle = l; cx.fillRect(0, 0, W, H);
    // el fondo se refleja en el parquet
    { const o = pr(E.foco, 0, 50), g2 = cx.createLinearGradient(0, o[1], 0, o[1] + W * .2); g2.addColorStop(0, N ? "rgba(255,240,215,.20)" : "rgba(255,255,255,.34)"); g2.addColorStop(1, "rgba(255,240,215,0)"); cx.fillStyle = g2; cx.fillRect(0, o[1], W, W * .2); }
    const v = cx.createRadialGradient(W / 2, H * .56, W * .24, W / 2, H * .56, W * .74); v.addColorStop(0, "rgba(4,6,14,0)"); v.addColorStop(1, N ? "rgba(4,6,14,.66)" : "rgba(20,10,4,.30)"); cx.fillStyle = v; cx.fillRect(0, 0, W, H);
  }
  // El piso son cientos de tablas: con la cámara quieta se copia de una imagen guardada
  const PG = { c: null, k: "" };
  function fondo(N) {
    if (Math.abs(E.foco - (E.fx == null ? 1e9 : E.fx)) < .04) E.foco = E.fx; const k = [E.foco.toFixed(3), (E.zm || 0).toFixed(3), (E.yo || 0).toFixed(1), N, W, DPR, E.g.a, E.g.b].join(), igual = k === PG.ant; PG.ant = k; cx.setTransform(1, 0, 0, 1, 0, 0);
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
  /* ---------- Jugador con cuerpo ---------- */
  // Aspecto de cada uno: piel (a clara … e oscura), pelo (0 rapado, 1 corto, 2 con volumen, 3 largo o trenzas), color (n negro, c castaño, r rubio, p colorado) y barba (0 a 9). El que no está sale genérico.
  const PIELES = { a: "#e8bb9c", b: "#cd9870", c: "#a87049", d: "#83502f", e: "#6a4029" }, PELOS = { n: "#17100c", c: "#5e3d27", r: "#b98d57", p: "#96502c" };
  const ASPECTO = Object.fromEntries((`Derrick White b0n9,Jaylen Brown d1n7,Jayson Tatum c1n8,Neemias Queta d1n7,Payton Pritchard a1c7,Baylor Scheierman a2c4,Sam Hauser a1c4,Anfernee Simons c1n2,Jordan Walsh d1n2,Hugo Gonzalez b2c0,
Bam Adebayo d1n5,Tyler Herro a1c2,Andrew Wiggins d1n4,Giannis Antetokounmpo d1n4,Norman Powell d1n7,Davion Mitchell d1n5,Jaime Jaquez Jr. b2n4,Nikola Jovic a1c3,Kel'el Ware d2n1,
Cade Cunningham c1n5,Jalen Duren d1n4,Ausar Thompson c2n1,Tobias Harris c0n7,Duncan Robinson a1c6,Kevin Huerter a2p4,Isaiah Stewart e1n6,Caris LeVert c1n6,
Shai Gilgeous-Alexander c3n3,Chet Holmgren a1c3,Jalen Williams d1n5,Isaiah Hartenstein a3c9,Luguentz Dort d1n7,Alex Caruso a0c7,Cason Wallace d1n3,Isaiah Joe c1n3,
Kevin Durant d1n5,Alperen Sengun a1n8,Amen Thompson c2n1,Jabari Smith Jr. d1n3,Fred VanVleet c1n7,Steven Adams a3c9,
Luka Doncic a1c5,Austin Reaves a2c5,LeBron James d0n9,Deandre Ayton d1n5,Marcus Smart d1n7,Rui Hachimura c1n4,Maxi Kleber a1r6,
Nikola Jokic a1c4,Jamal Murray b1n5,Aaron Gordon d1n7,Christian Braun a2c2,Cameron Johnson b1c5,Jonas Valanciunas a1c9,
Stephen Curry b1c6,Jimmy Butler III d1n6,Jimmy Butler d1n6,Draymond Green d1n8,Brandin Podziemski a1c3,Al Horford c1n7,Jonathan Kuminga d1n3,Buddy Hield d1n7,
Cooper Flagg a2c1,Anthony Davis d1n8,Kyrie Irving c1n8,Klay Thompson b1n7,Daniel Gafford d1n6,P.J. Washington c1n6,
Paolo Banchero c1n5,Franz Wagner a2r3,Jalen Suggs c2n4,Desmond Bane b1n8,Wendell Carter Jr. d1n5,Moritz Wagner a1r6,Goga Bitadze a1n7,Tristan da Silva b1n2,
Scottie Barnes d1n4,Brandon Ingram c2n5,RJ Barrett c1n6,Immanuel Quickley c1n4,Jakob Poeltl a1c7,Gradey Dick a2c0,
Jalen Brunson c1n7,Karl-Anthony Towns c1n7,Josh Hart c1n6,Mikal Bridges d1n5,OG Anunoby d1n6,Jordan Clarkson c2n6,
Victor Wembanyama d2n2,De'Aaron Fox d1n5,Luke Kornet a1c5,Kelly Olynyk a3c7,Keldon Johnson c1n5,
Devin Booker b1n6,Jalen Green c2n3,Dillon Brooks d1n7,Grayson Allen a1c3,Collin Gillespie a1c5,Royce O'Neale c1n7,
Kawhi Leonard d3n8,James Harden d2n9,Ivica Zubac a1c6,Bogdan Bogdanovic a1c8,Brook Lopez a2c8,Bradley Beal d1n7,John Collins c1n5,
Anthony Edwards d1n5,Julius Randle d1n7,Rudy Gobert c1n6,Jaden McDaniels c2n2,Donte DiVincenzo a1p6,Naz Reid c1n7,Mike Conley c1n5,
Donovan Mitchell d1n5,Darius Garland b2n3,Evan Mobley d1n2,Jarrett Allen d2n8,Max Strus a1c5,Sam Merrill a1c6,
Trae Young b2c4,Jalen Johnson c1n3,Dyson Daniels b1n3,Onyeka Okongwu d1n5,Kristaps Porzingis a1r4,Zaccharie Risacher b2n1,Luke Kennard a1c4,Nickeil Alexander-Walker c3n5,
Bobby Portis d1n7,Bobby Portis Jr. d1n7,Myles Turner c1n6,Kyle Kuzma b1n6,AJ Green a1c4,Kevin Porter Jr. c3n4,
Joel Embiid d1n7,Tyrese Maxey d1n4,Paul George c1n7,VJ Edgecombe d1n1,Kelly Oubre Jr. c3n5,Andre Drummond c1n7,
Josh Giddey a2c3,Nikola Vucevic a1n8,Coby White c2n5,Matas Buzelis a2c0,Zach Collins a1c8,Ayo Dosunmu d1n4,
LaMelo Ball b2c3,Brandon Miller d1n3,Miles Bridges c1n7,Kon Knueppel a1r1,Collin Sexton c2n5,Ryan Kalkbrenner a1c3,Pat Connaughton a1c5,
Pascal Siakam d1n5,Tyrese Haliburton c1n3,Andrew Nembhard b1n5,Aaron Nesmith d3n6,T.J. McConnell a1c4,Bennedict Mathurin d1n4,Obi Toppin d1n4,
Ja Morant c3n4,Jaren Jackson Jr. d1n5,Zach Edey b1n3,Santi Aldama a2c5,Cam Spencer a1c5,Jock Landale a1c5,Kentavious Caldwell-Pope d1n6,
Lauri Markkanen a2r5,Walker Kessler a1c5,Keyonte George c3n3,Jusuf Nurkic a1c8,Kevin Love b1n8,Kyle Filipowski a2r3,Ace Bailey d1n1,
Domantas Sabonis a1c7,Zach LaVine b1n6,DeMar DeRozan d1n7,Russell Westbrook d1n6,Keegan Murray c1n4,Malik Monk c1n5,
Zion Williamson d1n6,Trey Murphy III c1n5,Herbert Jones d1n3,Jordan Poole c1n5,
Nic Claxton d1n5,Michael Porter Jr. b1n6,Cam Thomas d1n4,Egor Demin a2r0,Danny Wolf a2c3,
Deni Avdija a2c6,Donovan Clingan a1c5,Shaedon Sharpe d1n2,Jerami Grant d1n6,Jrue Holiday c1n7,Toumani Camara c3n5,Damian Lillard d1n8,
CJ McCollum d1n7,Alex Sarr d2n1,Khris Middleton c1n7,Kyshawn George c2n3`).replace(/\n/g, "").split(",").map(x => { const k = x.lastIndexOf(" "), c = x.slice(k + 1); return [x.slice(0, k), [PIELES[c[0]], +c[1], PELOS[c[2]], c[3] / 10]]; })), NADIE = [PIELES.c, 1, PELOS.n, 0];
  // Altura (pulgadas) y peso (libras) de los planteles de ESPN; se guardan una semana en el teléfono
  const FIS = {}, FISP = {}, ESP = { GSW: "gs", NOP: "no", NYK: "ny", SAS: "sa", UTA: "utah", WAS: "wsh" };
  function fisico(eq) { if (!eq || FISP[eq]) return; FISP[eq] = 1; const k = "fis:" + eq; try { const g = JSON.parse(localStorage.getItem(k)); if (g && Date.now() - g.t < 6048e5) return void Object.assign(FIS, g.j); } catch (e) { COMUN.anota("fisico", e) }
    fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${ESP[eq] || eq.toLowerCase()}/roster`).then(r => r.ok ? r.json() : null).then(R => { const j = {}; ((R || {}).athletes || []).forEach(a => { if (a.height > 60 && a.weight > 120) j[a.displayName] = [a.height, a.weight]; }); if (!Object.keys(j).length) return; Object.assign(FIS, j); try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), j })); } catch (e) { COMUN.anota("fisico", e) } }).catch(() => {}); }
  const mez = (h, k) => { const n = parseInt(String(h).replace("#", "").replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16) || 0, c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)); return `rgb(${c})`; };
  const V = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], suave = t => { t = lim(0, 1, t); return t * t * (3 - 2 * t); };
  // Codo o rodilla: dos huesos entre A y B, doblando hacia D
  function doble(A1, B, l1, l2, D) { const d = [B[0] - A1[0], B[1] - A1[1], B[2] - A1[2]], L0 = Math.hypot(...d) || .01, L1 = Math.min(L0, (l1 + l2) * .999), u = d.map(v => v / L0), c = (l1 * l1 - l2 * l2 + L1 * L1) / (2 * L1), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), k = D[0] * u[0] + D[1] * u[1] + D[2] * u[2], n = D.map((v, i) => v - k * u[i]), m = Math.hypot(...n) || 1; return [A1.map((v, i) => v + u[i] * c + n[i] / m * h), A1.map((v, i) => v + u[i] * L1)]; }
  // Posturas [costado, alto, adelante] en pies: cadera, manos, pies, salto e inclinación
  const POSE = {
    base: { cad: 3.25, inc: .16, md: [.95, 3.5, .95], mi: [-.95, 3.5, .95], pd: [.62, 0, -.25], pi: [-.62, 0, .3], y: 0 },
    pica: { cad: 2.85, inc: .34, md: [.75, 3.1, 1.35], mi: [-1.05, 3.5, 1.1], pd: [.7, 0, -.75], pi: [-.65, 0, .75], y: 0 },
    carga: { cad: 2.55, inc: .30, md: [.36, 4.0, 1.15], mi: [-.30, 3.95, 1.2], pd: [.5, 0, -.1], pi: [-.5, 0, .2], y: 0 },
    sube: { cad: 3.45, inc: .02, md: [.34, 6.9, .75], mi: [-.38, 6.75, .8], pd: [.42, -.1, -.15], pi: [-.42, -.1, .1], y: .9 },
    suelta: { cad: 3.5, inc: -.02, md: [.3, 7.75, 1.15], mi: [-.55, 6.6, .85], pd: [.4, -.25, -.35], pi: [-.4, -.2, -.05], y: 1.1 },
    mira: { cad: 3.3, inc: .03, md: [.35, 7.45, 1.35], mi: [-.85, 4.4, .9], pd: [.5, 0, -.2], pi: [-.5, 0, .25], y: 0 },
    salta: { cad: 3.5, inc: .02, md: [.42, 7.9, .55], mi: [-.42, 7.9, .55], pd: [.45, -.1, -.55], pi: [-.45, .15, -.1], y: 1.0 },
    pecho: { cad: 3.0, inc: .22, md: [.42, 4.5, 1.05], mi: [-.42, 4.5, 1.05], pd: [.85, 0, -.2], pi: [-.85, 0, .2], y: 0 }
  };
  const entre = (a, b, t) => { t = suave(t); const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? V(a[k], b[k], t) : a[k] + (b[k] - a[k]) * t; return o; };
  function postura(j) {
    const J = E.J, e = J ? E.el : 1e6, P = POSE, q = (E.t || 0) / 1000, vive = p => { const o = Object.assign({}, p); o.cad += Math.sin(q * 3.1) * .05; return o; };
    if (j.k == "tiro") { const T = 1180; if (e < T - 400) return entre(P.pica, P.pica, 0); if (e < T - 210) return entre(P.pica, P.carga, (e - T + 400) / 190); if (e < T - 70) return entre(P.carga, P.sube, (e - T + 210) / 140); if (e < T + 60) return entre(P.sube, P.suelta, (e - T + 70) / 130); if (e < T + 420) return entre(P.suelta, P.mira, (e - T - 60) / 360); if (e < T + 1300) return vive(P.mira); return entre(P.mira, vive(P.base), (e - T - 1300) / 420); }
    if (j.k == "libre") { const T = 1000; if (e < 380) return entre(P.pica, P.pica, 0); if (e < T - 220) return entre(P.pica, P.carga, (e - 380) / 300); if (e < T - 60) return entre(P.carga, { ...P.sube, y: 0 }, (e - T + 220) / 160); if (e < T + 60) return entre({ ...P.sube, y: 0 }, { ...P.suelta, y: .12 }, (e - T + 60) / 120); if (e < T + 1300) return entre({ ...P.suelta, y: .12 }, vive(P.mira), (e - T - 60) / 300); return entre(P.mira, vive(P.base), (e - T - 1300) / 420); }
    if (j.k == "reb") { if (e < 330) return entre(P.carga, P.salta, e / 330); if (e < 760) return entre(P.salta, P.pecho, (e - 330) / 430); return vive(P.pecho); }
    return vive(j.k == "per" || j.k == "fal" ? P.base : P.pecho);
  }
  function jugador(j, x, z, a, mia) {
    if (a <= 0) return; const p = postura(j), AS = ASPECTO[j.n] || NADIE, FI = FIS[j.n] || [78, 215], S = 1.34 * lim(.86, 1.16, 1 + (FI[0] / 78 - 1) * 1.35), GR = lim(.86, 1.2, 1 + (FI[1] / FI[0] / 2.75 - 1) * 1.3), [ax, az] = j.k == "reb" ? [47, 25] : aro(j.eq), izq = ax < x, an = Math.atan2(az - z, ax - x) * .82 + (izq ? (az - z >= 0 ? .28 : -.28) : -.30), F = [Math.cos(an), Math.sin(an)], c = A().colCami(j.eq), num = A().num(j.n), PIEL = AS[0];
    const M = l => [x + (F[0] * l[2] - F[1] * l[0]) * S, (l[1] + p.y) * S, z + (F[1] * l[2] + F[0] * l[0]) * S], hon = l => pr(...l), dep = l => l[2] * cP - l[1] * sP, B = [];
    // esqueleto en coordenadas propias (costado, alto, adelante)
    const inc = p.inc, cad = p.cad, pe = [0, cad + 1.75 * Math.cos(inc), 1.75 * Math.sin(inc) * 1.1], cu = [0, pe[1] + .42, pe[2] + .06], ca = [0, pe[1] + .86, pe[2] + .16], hd = [.72, pe[1] + .02, pe[2]], hi = [-.72, pe[1] + .02, pe[2]], cd = [.33, cad, 0], ci = [-.33, cad, 0];
    const bz = (h, m, l) => doble(h, m, 1.28, 1.42, [l * .75, m[1] > h[1] ? .1 : -.75, m[1] > h[1] ? .9 : -.55]), pz = (h, m, l) => doble(h, [m[0], m[1] + .22, m[2]], 1.62, 1.72, [l * .12, 0, 1]);
    const [Cd, Md] = bz(hd, p.md, 1), [Ci, Mi] = bz(hi, p.mi, -1), [Rd, Td] = pz(cd, p.pd, 1), [Ri, Ti] = pz(ci, p.pi, -1);
    const cap = (a1, b1, r1, r2, col, br) => B.push([Math.max(dep(M(a1)), dep(M(b1))) , () => { const P = hon(M(a1)), Q = hon(M(b1)), k = P[2] * S, R1 = r1 * k * GR, R2 = r2 * k * GR, d = Math.atan2(Q[1] - P[1], Q[0] - P[0]); const paso = (ox, oy, m, col) => { cx.fillStyle = col; cx.beginPath(); cx.arc(P[0] + ox * R1, P[1] + oy * R1, R1 * m, d + 1.57, d + 4.71); cx.arc(Q[0] + ox * R2, Q[1] + oy * R2, R2 * m, d - 1.57, d + 1.57); cx.closePath(); cx.fill(); }; paso(0, 0, 1, mez(col, -.42)); paso(-.13, -.12, .84, col); paso(-.33, -.3, .4, mez(col, br || .22)); }]);
    cap(cd, Rd, .47, .41, c[0]); cap(ci, Ri, .47, .41, c[0]); // short sobre el muslo
    [[Rd, Td, p.pd], [Ri, Ti, p.pi]].forEach(([r0, t0, q]) => { cap(V(r0, t0, -.1), t0, .29, .19, PIEL); cap(V(r0, t0, .62), t0, .21, .19, "#f1f1f1"); cap([q[0], q[1] + .13, q[2] - .22], [q[0] * 1.06, q[1] + .1, q[2] + .62], .22, .19, "#f4f5f8", .6); });
    [[hd, Cd, Md], [hi, Ci, Mi]].forEach(([h, e, m]) => { cap(h, e, .31, .23, PIEL); cap(e, m, .225, .15, PIEL); cap(m, V(e, m, 1.17), .17, .14, PIEL); });
    B.push([dep(M([0, cad + .9, .1])), () => { // tronco
      const T = [[.56, pe[1] - .02, pe[2]], [-.56, pe[1] - .02, pe[2]], [-.36, cad - .02, 0], [.36, cad - .02, 0]].map(l => hon(M(l))), k = T[0][2] * S, X = T.map(q => q[0]), g = cx.createLinearGradient(Math.min(...X) - .3 * k, 0, Math.max(...X) + .3 * k, 0); g.addColorStop(0, mez(c[0], .2)); g.addColorStop(.42, c[0]); g.addColorStop(1, mez(c[0], -.46));
      const path = () => { cx.beginPath(); T.forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath(); }; cx.lineJoin = "round"; path(); cx.strokeStyle = g; cx.fillStyle = g; cx.lineWidth = .78 * k * GR; cx.stroke(); cx.fill();
      const fr = -F[1] < 0 ? 1 : 1, ve = Math.abs(F[1]), q = hon(M([0, cad + 1.05, inc * 1.0 + (F[1] < 0 ? .34 : -.34)])); if (ve > .16) { cx.save(); cx.translate(q[0], q[1]); cx.scale(lim(.3, 1, ve * 1.5), 1); cx.fillStyle = c[1]; cx.font = `900 ${k * .82}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(num, 0, 0); cx.restore(); }
      const u = hon(M([.36, cad - .3, 0])), w = hon(M([-.36, cad - .3, 0])); cx.strokeStyle = c[1]; cx.lineWidth = .1 * k; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(u[0], u[1] - .22 * k); cx.lineTo(w[0], w[1] - .22 * k); cx.stroke(); }]);
    cap([0, pe[1] + .1, pe[2]], cu, .27, .25, PIEL);
    B.push([dep(M(ca)) - .02, () => { const q = hon(M(ca)), k = q[2] * S, R0 = .53 * k, g = cx.createRadialGradient(q[0] - R0 * .4, q[1] - R0 * .4, R0 * .1, q[0], q[1], R0 * 1.12); g.addColorStop(0, mez(PIEL, .3)); g.addColorStop(.55, PIEL); g.addColorStop(1, mez(PIEL, -.5)); cx.fillStyle = g; cx.beginPath(); cx.ellipse(q[0], q[1], R0 * .9, R0 * 1.08, 0, 0, 7); cx.fill();
      const at = hon(M([0, ca[1] + .17, ca[2] - .16])); const pe0 = AS[1], pv = [.86, .9, 1.06, .96][pe0]; cx.fillStyle = pe0 ? AS[2] : mez(PIEL, -.45); if (pe0 == 3) { const nu = hon(M([0, ca[1] - .62, ca[2] - .34])); cx.beginPath(); cx.moveTo(at[0] - R0 * .8, at[1]); cx.quadraticCurveTo(nu[0] - R0 * .85, nu[1], nu[0] - R0 * .5, nu[1] + R0 * .25); cx.lineTo(nu[0] + R0 * .5, nu[1] + R0 * .25); cx.quadraticCurveTo(nu[0] + R0 * .85, nu[1], at[0] + R0 * .8, at[1]); cx.fill(); } cx.beginPath(); cx.ellipse(at[0], at[1] + (pe0 ? 0 : R0 * .1), R0 * pv, R0 * pv * .95, 0, 0, 7); cx.fill(); const br = hon(M([0, ca[1] + .02, ca[2] + .2])); cx.fillStyle = g; cx.beginPath(); cx.ellipse(br[0], br[1] + R0 * .1, R0 * .72, R0 * .84, 0, 0, 7); cx.fill();
      if (AS[3]) { const bx = br[0], by = br[1] + R0 * .1; cx.save(); cx.beginPath(); cx.ellipse(bx, by, R0 * .74, R0 * .92, 0, 0, 7); cx.clip(); cx.globalAlpha *= AS[3]; cx.fillStyle = AS[2]; cx.beginPath(); cx.moveTo(bx - R0, by - R0 * .05); cx.quadraticCurveTo(bx, by + R0 * .72, bx + R0, by - R0 * .05); cx.lineTo(bx + R0, by + R0 * 1.2); cx.lineTo(bx - R0, by + R0 * 1.2); cx.fill(); cx.restore(); }
      if (F[1] > .05 || F[1] < -.05) { const oy = br[1] - R0 * .02, ox = br[0] + (br[0] - at[0]) * .35; cx.fillStyle = "#17100c"; [-.24, .24].forEach(d => { cx.beginPath(); cx.arc(ox + d * R0, oy, R0 * .075, 0, 7); cx.fill(); }); } }]);
    B.sort((m, n) => n[0] - m[0]);
    const s = pr(x, 0, z), ab = lim(0, 1, a * 1.4), k = s[2] * S;
    cx.save(); cx.globalAlpha = ab;
    if (mia) { cx.save(); cx.strokeStyle = "#ffc93c"; cx.lineWidth = Math.max(2, k * .16); cx.shadowColor = "#ffc93c"; cx.shadowBlur = k * 1.4; cx.beginPath(); cx.ellipse(s[0], s[1], k * 1.55, k * .55, 0, 0, 7); cx.stroke(); cx.restore(); }
    // reflejo en el parquet
    cx.save(); cx.globalAlpha = ab * .13; cx.translate(0, s[1] * 2 + k * .1); cx.scale(1, -1); B.forEach(b => b[1]()); cx.restore();
    const so = lim(.35, 1, 1 - p.y * .28), gs = cx.createRadialGradient(0, 0, 0, 0, 0, 1); gs.addColorStop(0, `rgba(0,0,0,${.55 * so})`); gs.addColorStop(1, "rgba(0,0,0,0)"); cx.save(); cx.translate(s[0] + k * .25, s[1]); cx.scale(k * 1.5, k * .5); cx.fillStyle = gs; cx.beginPath(); cx.arc(0, 0, 1, 0, 7); cx.fill(); cx.restore();
    B.forEach(b => b[1]()); cx.restore();
    // pelota en la mano: picando antes del tiro, o agarrada
    const J = E.J, el = J ? E.el : 1e6, md = M(V(Cd, Md, 1.32)), alz = suave((p.md[1] - 4.2) / 2.4), tip = M(V(Cd, Md, 1.2)), mm = V(V(M(Md), M(Mi), .5), [tip[0], tip[1] + .15, tip[2]], j.k == "reb" ? alz * .5 : alz), T0 = j.k == "libre" ? 1000 : 1180, fin = j.k == "libre" ? 380 : T0 - 400;
    if ((j.k == "tiro" || j.k == "libre") && el < fin) { const h = md[1] - .5, fz = (el % 390) / 390, y = .5 + (h - .5) * Math.abs(1 - 2 * fz) ** .75; E.mano = [md[0], y, md[2]]; E.giro = el / 90; } else { E.mano = [mm[0] + F[0] * .25 * S, mm[1] + (j.k == "tiro" || j.k == "libre" ? .5 * S : 0), mm[2] + F[1] * .25 * S]; E.giro = 0; if (J) E.sale = [j.id, E.mano]; }
    // número en un circulito arriba y nombre abajo
    const to = hon(M([0, Math.max(ca[1] + .75, Math.min(p.md[1], pe[1] + 2.6) + .5) + .55, ca[2]])), r0 = Math.max(8, W / 44); to[1] -= r0; if (num === "" || num == null) to[0] = -999; cx.save(); cx.globalAlpha = lim(0, 1, a * 1.6 - .5); cx.beginPath(); cx.arc(to[0], to[1], r0, 0, 7); cx.fillStyle = c[0]; cx.shadowColor = "rgba(0,0,0,.5)"; cx.shadowBlur = 6; cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 2; cx.strokeStyle = mia ? "#ffc93c" : "#fff"; cx.stroke(); cx.fillStyle = c[1]; cx.font = `850 ${r0 * 1.12}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(num, to[0], to[1] + .5);
    cx.font = `750 ${Math.max(11, W / 32)}px Archivo,system-ui,sans-serif`; const tx = ap(j.n), w = cx.measureText(tx).width + 14, ny = s[1] + k * .55 + Math.max(17, W / 21) * .62, h = Math.max(17, W / 21), nx = lim(w / 2 + 6, W - w / 2 - 6, s[0]); cx.fillStyle = mia ? "#ffc93c" : "rgba(8,12,24,.82)"; cx.beginPath(); cx.roundRect(nx - w / 2, ny - h / 2, w, h, h / 2); cx.fill(); cx.fillStyle = mia ? "#231700" : "#fff"; cx.fillText(tx, nx, ny + .5); cx.restore();
  }
  function marca(j, a, chica) { const [x, z] = enCancha(j), q = pr(x, 0, z), r = Math.max(chica ? 3.2 : 4.2, q[2] * (chica ? .62 : .8)); cx.save(); cx.globalAlpha = a; cx.lineWidth = Math.max(1.6, r * .42); cx.translate(q[0], q[1]); cx.scale(1, .62); if (j.ok) { cx.fillStyle = "#1fd06b"; cx.strokeStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.lineWidth = 1.2; cx.stroke(); } else { cx.strokeStyle = "#ff3f50"; cx.beginPath(); cx.moveTo(-r, -r); cx.lineTo(r, r); cx.moveTo(r, -r); cx.lineTo(-r, r); cx.stroke(); } cx.restore(); }

  /* ---------- Tus patas ---------- */
  // Solo tickets sin cerrar ni perdidos, y patas de hoy. hechas = las que ya se cumplieron
  function mias(hechas) { try { const V = [], hoy = ((A().st().REM || {}).fecha) || ""; for (const t of JSON.parse(localStorage.getItem("tickets") || "[]")) { if (t.cash != null || (t.patas || []).some(p => p.res == "p" && !p.anul)) continue; for (const p of t.patas || []) { if (p.anul || /^(otro|eq_)/.test(p.pk) || (hoy && (p.f || t.fecha) && (p.f || t.fecha) != hoy)) continue; if (hechas ? p.res == "g" : !p.res) V.push(Object.assign({}, p, { cs: t.casa })); } } return V; } catch (e) { return []; } }
  const sin1 = pk => String(pk).replace("1q_", ""), es1 = p => /^1q_/.test(p.pk);
  const PKJ = { tiro: ["pts", "pra", "pa", "pr"], reb: ["reb", "pra", "pr", "ra"], ast: ["ast", "pra", "pa", "ra"], rob: ["stl"], tap: ["blk"], per: ["tov"], fal: ["pf"] };
  function pataDe(n, tipo, j) { const P = E.mias.filter(p => L().sameName(p.n, n)); if (!P.length) return null; const pk = (PKJ[tipo] || []).concat(tipo == "tiro" ? [j.pts == 3 ? "fg3m" : "fg2m"] : []); return P.find(p => es1(p) ? j.per == 1 && pk.includes(sin1(p.pk)) : pk.includes(p.pk)) || null; }
  const SUM = { pra: ["pts", "reb", "ast"], pr: ["pts", "reb"], pa: ["pts", "ast"], ra: ["reb", "ast"] };
  function avance(p, id) { const o = tot(p.n, id), K = SUM[p.pk] || [sin1(p.pk)], s = K.every(k => o[k] != null) ? { v: K.reduce((a, k) => a + o[k], 0) } : L().liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: [E.g] }); if (!s || s.v == null) return ""; const n = Math.floor(p.l) + 1, m = nom(p).toLowerCase(); return p.u ? (s.v > p.l ? "❌ se pasó: " + s.v + " " + m : m + ": lleva " + s.v + ", tope " + Math.floor(p.l)) : s.v >= n ? "✅ " + n + "+ " + m + " cumplida" : m + ": " + s.v + " de " + n; }

  /* ---------- "Tus jugadas": qué necesitás de cada uno, siempre a la vista ---------- */
  const nom = p => L().mName(p) || { dd: "Doble-doble", td: "Triple-doble" }[p.pk] || String(p.pk);
  const pide = p => { if (/^[dt]d$/.test(p.pk)) return (p.u ? "sin " : "") + nom(p).toLowerCase(); const m = nom(Object.assign({}, p, { pk: sin1(p.pk) })).toLowerCase().replace(" convertidos", "").replace("asistencias", "asist.").replace("pts + reb + ast", "p+r+a").replace("puntos", "pts").replace("pérdidas", "pérd."), n = Math.floor(p.l); return (p.u ? "menos " + String(p.l).replace(".", ",") : (n + 1) + "+") + " " + (n + 1 == 1 && !p.u ? { triples: "triple", rebotes: "rebote", robos: "robo", tapones: "tapón" }[m] || m : m) + (es1(p) ? " 1ºC" : ""); };
  // ¿Está jugando ahora? 1 en cancha, 0 en el banco, null si no se sabe
  const dentro = n => { for (const t of E.g.tablas || []) { if (!t.enc || !t.enc.some(x => x === 1)) continue; const i = t.rows.findIndex(r => L().sameName(r[0], n)); if (i >= 0) return t.enc[i] === 1 ? 1 : 0; } return null; };
  // En qué casa está puesta: un sello chico al lado de la jugada (si está en varias, van todos)
  const SELLO = { b365: ["365", "bet365"], bano: ["B", "Betano"], bsson: ["Bs", "Betsson"], stk: ["S", "Stake"] }, sello = c => /365/.test(c || "") ? "b365" : /betano/i.test(c || "") ? "bano" : /betsson/i.test(c || "") ? "bsson" : /stake/i.test(c || "") ? "stk" : "";
  function tuyas() {
    const G = E.g, juega = n => (G.tablas || []).find(t => t.rows.some(r => L().sameName(r[0], n))), vis = {}, k = p => p.n + "|" + p.pk + "|" + p.l + "|" + (p.u || 0);
    const una = (V, lista) => V.forEach(p => { try { pide(p); } catch (e) { return; } const t = juega(p.n); if (!t) return; const c = sello(p.cs), ya = vis[k(p)]; if (ya) { if (c && !ya.includes(c)) ya.push(c); return; } const cs = vis[k(p)] = c ? [c] : []; const f = es1(p) ? L().q1Find(p, [G]) : L().liveFind({ n: p.n, pk: p.pk, l: p.l }, { games: [G] }), v = f && f.v != null ? +f.v : 0, n = Math.floor(p.l) + 1; lista.push({ p, cs, eq: t.eq, v, n, ok: !p.u && v >= n, mal: p.u ? v > p.l : v < n && (/final/i.test((G.m || {}).est || "") || (es1(p) && G.per > 1)) }); });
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
  const DUR = { tiro: 3800, libre: 2750, reb: 1700, per: 2000, fal: 1700 };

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
  // Cámara: se acerca y encuadra al jugador con el aro
  function camara(v, tiros, izq, fx) {
    if (tiros || !v || !v.n) return [fx, 1.42, W * .255]; let x, z; const [ax] = aro(v.k == "reb" && !v.of ? (v.eq === E.g.a ? E.g.b : E.g.a) : v.eq); if (v.k == "libre") { x = lado(v.eq === E.g.a, 19); z = 25; } else if (v.k == "reb") { x = ax + (ax < 47 ? 4.5 : -4.5); z = 22; } else if (v.x == null) { x = lado(v.eq === E.g.a, 32); z = 21; } else [x, z] = enCancha(v);
    const D = Math.abs(x - ax), zq = lim(1.6, 2.25, 2.55 - D * .034), G = (y, zz) => { const dy = y - ALTO, dz = zz - LEJOS; return (dy * cP + dz * sP) * W / (-dy * sP + dz * cP); }, alto = G(13.4, 25) - G(0, z), zm = Math.min(zq, H * .70 / Math.max(.01, alto)), F = (y, zz) => G(y, zz) * zm; const hay = v.k != "per" && v.k != "fal";
    return [hay ? (x + ax) / 2 : x + (ax - x) * .3, zm, Math.min(H - W * .085 + F(0, z), H * .53 + (F(0, z) + (hay ? F(14.6, 25) : F(9, z))) / 2)]; }
  function cuadro(t) {
    if (!E.g || !W) return; const N = document.documentElement.dataset.modo == "noche", J = E.act, el = J ? (t - J.t0) * J.vel : 0, tiros = E.modo == "tiros";
    const w0 = J || (E.cola.length ? E.cola[0] : E.ult), izqda = tiros ? E.eqT === E.g.a : w0 && (w0.k == "reb" && !w0.of ? w0.eq !== E.g.a : w0.eq === E.g.a), fx = tiros || w0 ? (izqda ? 21 : 73) : 47; E.J = J; E.el = el; E.t = t; const cam = camara(w0, tiros, izqda, fx); const dt = Math.min(60, t - (E.reloj || t)); E.reloj = t; E.fx = cam[0]; const kk = lim(0, 1, 1 - Math.pow(.012, dt / 1000)); E.foco += (cam[0] - E.foco) * kk; E.zm = (E.zm || 1.42) + (cam[1] - (E.zm || 1.42)) * kk; const yo = W * .255 + (cam[2] - W * .255); E.yo = (E.yo || W * .255) + (yo - (E.yo || W * .255)) * kk;
    if (Math.abs(E.zm - cam[1]) < .002) E.zm = cam[1]; if (Math.abs(E.yo - cam[2]) < .1) E.yo = cam[2]; if (J) { fisico(E.g.a); fisico(E.g.b); }
    fondo(N);
    if (tiros) { const T = E.g.pl.filter(j => j.k == "tiro" && j.eq === E.eqT && (!E.jug || j.n === E.jug)); T.forEach(j => marca(j, .95)); tablero(1, N); tablero(0, N); return; }
    E.puntos.forEach((j, i) => marca(j, .22 + .1 * i, 1));
    // Tiempo muerto o descanso: el último sale caminando hacia el banco y la cancha queda vacía
    const par = !J && !E.cola.length && !!E.g.pausa; if (par && !E.sal) { E.sal = t; E.quieto = Math.max(E.quieto || 0, t + 1700); } if (!par) E.sal = 0; const ida = par ? (t - E.sal) / 900 : 0;
    const v = ida >= 1 ? null : J || E.ult; let red = 0, bola = null, jg = null;
    if (v && (v.k == "tiro" || v.k == "libre")) {
      const [x, z] = v.k == "libre" ? [lado(v.eq === E.g.a, 19), 25] : enCancha(v), [ax, az] = aro(v.eq), D = Math.hypot(x - ax, z - az), a0 = v.k == "libre" ? 1000 : 1180, vu = 640 + D * 17, f = J ? (el - a0) / vu : 9, sale = Math.sin(v.id * 7.3) * 1.3;
      jg = [v, x, z, J ? ease(el / 300) : 1];
      const RH = 9.9, ma = E.sale && E.sale[0] == v.id ? E.sale[1] : [x, RH, z], tray = q => [ma[0] + (ax - ma[0]) * q, ma[1] + (10.2 - ma[1]) * q + 4 * (2.6 + D * .2) * q * (1 - q), ma[2] + (az - ma[2]) * q];
      if (v.tap && f > .28) { const c = (el - a0 - vu * .28) / 1000, p = tray(.28), m = ax < 47 ? 1 : -1; bola = J ? [p[0] + m * 13 * c, Math.max(.8, p[1] + 5 * c - 17 * c * c), p[2] - 7 * c, c * 12] : null; }
      else if (f <= 0) bola = "mano";
      else if (f < 1) { bola = [...tray(f), f * 9]; cx.save(); for (let i = 1; i < 16; i++) { const q = f - i * .035; if (q < 0) break; const p = pr(...tray(q)); cx.globalAlpha = .5 * (1 - i / 16); cx.fillStyle = v.ok ? "#ffd27a" : "#ffe9d2"; cx.beginPath(); cx.arc(p[0], p[1], p[2] * .5 * (1 - i / 20), 0, 7); cx.fill(); } cx.restore(); }
      else if (v.ok) { const c = (el - a0 - vu) / 1000; red = J ? Math.max(0, Math.sin(Math.min(1, c / .45) * 3.14)) : 0; const y = Math.max(.8, 10.2 - 26 * c * c - 3 * c); bola = J ? [ax, y, az, 9] : null;
        if (J && c < 1.3) { const p = pr(ax + (ax < 47 ? 7 : -7), 9 + c * 2, az); flota("+" + v.pts, "#38f08c", p[0], Math.max(p[1], W / 9 + 2), W / 9.5, 2.6 - c * 2.2); } }
      else if (J) { const c = (el - a0 - vu) / 1000, m = lado(v.eq === E.g.a, 1) < 47 ? 1 : -1; bola = [ax + m * 6 * c, Math.max(.8, 10.2 + 9 * c - 16 * c * c), az + sale * 6 * c, 9 + c * 8]; }
    } else if (v && v.k == "reb") { const eqAro = v.of ? v.eq : v.eq === E.g.a ? E.g.b : E.g.a, [ax] = aro(eqAro), m = ax < 47 ? 1 : -1, x = ax + m * 4.5, z = 22; const a = J ? ease(el / 280) : 1; jg = [v, x, z, a]; if (J && el < 330) { const u = el / 330, h = E.sale && E.sale[0] == v.id ? E.sale[1] : [x, 12, z]; bola = [ax + (h[0] - ax) * u, 10.6 + 9 * u * (1 - u) + (h[1] - 10.6) * u, 25 + (h[2] - 25) * u, el / 80]; } else bola = "mano"; }
    else if (v && v.n) { const [x, z] = v.x == null ? [lado(v.eq === E.g.a, 32), 21] : enCancha(v); jg = [v, x, z, J ? ease(el / 280) : 1]; }
    if (jg && ida > 0) { const p = ida * ida; jg[2] += (54 - jg[2]) * p; jg[3] = 1 - p; bola = null; }
    if (par) { const q = pr(E.foco, 0, 25), a = lim(0, 1, (t - E.sal - 500) / 500); cx.save(); cx.globalAlpha = a * .92; cx.font = `850 ${W / 19}px Archivo,system-ui,sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; const tx = E.g.pausa.replace("⏸ ", ""), w = cx.measureText(tx).width + W / 13; cx.fillStyle = "rgba(8,12,24,.72)"; cx.beginPath(); cx.roundRect(q[0] - w / 2, q[1] - W / 23, w, W / 11.5, W / 23); cx.fill(); cx.fillStyle = "#ffc93c"; cx.fillText(tx, q[0], q[1] + 1); cx.restore(); }
    const cerca = jg && jg[2] < 25; if (!cerca && jg) jugador(...jg, !!v.mia);
    tablero(1, N, v && v.eq === E.g.a ? red : 0); tablero(0, N, v && v.eq === E.g.b ? red : 0);
    if (cerca) jugador(...jg, !!v.mia);
    if (bola === "mano") bola = E.mano ? [...E.mano, E.giro || 0] : null; if (bola) pelota(...bola);
    if (v && jg && !par) { const S = suma(v), D = v.k == "tiro" ? 1180 + 640 + Math.hypot(jg[1] - aro(v.eq)[0], jg[2] - 25) * 17 : 0;
      if (J && !["tiro", "libre"].includes(v.k) && S[0]) { const q = pr(jg[1], 0, jg[2]), c = Math.max(0, el - (v.k == "reb" ? 620 : 0)) / 1000; flota(S[0][3], S[0][4], q[0], Math.max(W / 5.6, q[1] - q[2] * 13.4) - c * 5, W / 19, Math.min(c * 6, 4.4 - c * 2.4)); }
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
  function mide() { const r = cv.parentElement.getBoundingClientRect(); if (!r.width || Math.abs(r.width - W) < 1) return; W = r.width; H = Math.round(W * .6); DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.height = H + "px"; anda(); }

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
    let TJ = ""; try { TJ = tuyas(); } catch (e) { COMUN.anota("poner", e) } A().pinta(caja.querySelector(".cnp"), TJ); cinco(); if (E.modo == "tiros") mapa(); anda();
  }
  window.CANCHA = { poner, film: t => { MANUAL = t || 1; cuadro(t); }, est: E };
})();
