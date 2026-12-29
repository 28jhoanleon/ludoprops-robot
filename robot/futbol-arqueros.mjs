// Arqueros exigidos (en prueba): anota cada día los que la app marca, con las cuotas de atajadas de bet365 que haya, y
// después cuántas hizo cada uno. En 3–4 semanas dice si esas cuotas pagan. arq-prueba.json = { a: { "mid|pid": {...} }, t: totales }
import { gistId, leer, escribir, avisar } from "./lib.mjs";
const FB = globalThis.FB, id = await gistId();
const D = await leer(id, "futbol.json"), XI = await leer(id, "xi.json"), RES = ((await leer(id, "res.json")) || {}).p || {}, X = (await leer(id, "arq-prueba.json")) || { a: {} }, antes = JSON.stringify(X.a), nuevas = [];
if (D && D.v === 2) { FB.aplicarXI(D, XI || {}); const A = FB.analizar(D, {}, {});
  for (const x of (A && A.exig.lista) || []) { if (Date.parse(x.p.hora) < Date.now()) continue; const k = x.p.id + "|" + x.j.id, o = X.a[k] = X.a[k] || { n: x.j.n, eq: x.p.eq[x.j.eq].n, riv: x.p.eq[1 - x.j.eq].n, h: x.p.hora, q: {} };
    o.esp = Math.round(x.esp * 100) / 100; o.p5 = Math.round(FB.probAtaj(x.esp, 5) * 1000) / 1000; for (const q of x.lin) if (q.c) o.q[q.n] = q.c;
    const bien = x.lin.filter(q => (q.n === 5 || q.n === 6) && q.c && q.c >= q.min && !(o.av || []).includes(q.n)); if (bien.length) nuevas.push({ k, o, bien, conf: x.p.xi === "confirmed" }); } }
// Aviso al celular (solo a vos, nunca al grupo): una vez por arquero y línea, todo junto en un mensaje
if (nuevas.length) { const hs = h => new Date(h).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hour12: false }), c = v => String(Math.round(v * 100) / 100).replace(".", ",");
  const txt = nuevas.map(({ o, bien, conf }) => `${o.n} (${o.eq}) vs ${o.riv} ${hs(o.h)}: ${bien.map(q => `${q.n}+ @${c(q.c)} (mín. ${c(q.min)})`).join(", ")}${conf ? "" : " · XI sin confirmar"}`).join("\n");
  if (await avisar("🧤 Arquero exigido con cuota que alcanza", txt, "arq-exig-" + nuevas.slice(0, 6).map(x => x.k.replace("|", ".")).join(","), "./futbol/", "futbol").catch(() => false)) for (const { o, bien } of nuevas) o.av = [...(o.av || []), ...bien.map(q => q.n)]; }
for (const [k, o] of Object.entries(X.a)) { if (o.r != null || o.nj) continue; const [mid, pid] = k.split("|"), r = RES[mid]; if (!r || r.e !== "terminado" || Object.keys(r.j || {}).length < 10) continue; const j = r.j[pid]; if (!j || j.t === 0) o.nj = 1; else o.r = (j.s && j.s.atajadas && j.s.atajadas[1]) || 0; }
if (D && D.v === 2) { const C = FB.analizar(D, {}, {}).cobrar, tx = x => `${x.e.j.n} (${x.e.p.eq[x.e.j.eq].n}) ${x.e.L + 0.5}+ ${x.e.p.hora.slice(5, 16)}`; console.log(`Para cobrar: ${C.dobles.length} dobles, ${C.sueltas.length} jugadores${C.sueltas.map(x => "\n  · " + tx(x)).join("")}`); }
const T = { n: 0, h5: 0, e5: 0, cn: 0, ch: 0, cu: 0 };
for (const o of Object.values(X.a)) { if (o.r == null) continue; T.n++; T.h5 += o.r >= 5; T.e5 += o.p5 || 0; for (const n of [5, 6]) if (o.q[n]) { T.cn++; const ok = o.r >= n; T.ch += ok; T.cu += ok ? o.q[n] - 1 : -1; } }
T.cu = Math.round(T.cu * 100) / 100; T.e5 = Math.round(T.e5 * 100) / 100; X.t = T; X.ts = Date.now();
if (JSON.stringify(X.a) !== antes) await escribir(id, { "arq-prueba.json": X });
const L = Object.values(X.a); console.log(`Arqueros en prueba: ${L.length} anotados, ${L.filter(o => Object.keys(o.q).length).length} con cuota de bet365, ${T.n} con resultado.`);
for (const o of L.filter(o => Date.parse(o.h) > Date.now())) console.log(`  ${o.h.slice(0, 16)} ${o.n} (${o.eq}) vs ${o.riv} · espera ${o.esp} · ${Object.keys(o.q).length} líneas con cuota`);
