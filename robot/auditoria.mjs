// 📋 Registro: audita TODAS las líneas de una jornada contra los resultados reales (ESPN) y guarda audit.json.
// Uso: DIAS=auto (ayer y días que falten) | DIAS=todo (retroactivo con el historial del gist) | DIAS=2026-12-08,2026-12-09
import { LP, gistId, leer, leerTk, cambiarTk, escribir } from "./lib.mjs";
const COMUN = globalThis.COMUN;
import { plantillas } from "./plantillas.mjs";
import { readFileSync } from "node:fs";
try { LP.CXN.c = JSON.parse(readFileSync(new URL("../docs/conex.json", import.meta.url), "utf8")).c; } catch (e) { console.log("inicio:", e && e.message) } // las mismas conexiones que usa la app

const API = "https://api.github.com", TOKEN = process.env.GIST_TOKEN;
const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const TRI = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const js = async (u, h) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, h ? { headers: h } : undefined); if (r.ok) return await r.json(); } catch (e) { console.log("js:", e && e.message) } await new Promise(r => setTimeout(r, 1500)); } return null; };
const id = await gistId();

/* ---------- Resultados reales: box score + 1º cuarto (jugada a jugada) ---------- */
export async function resultados(fecha) {
  const sb = await js(`${B}/scoreboard?dates=${fecha.replace(/-/g, "")}`); if (!sb) throw new Error("ESPN no responde"); const ev = sb.events || [];
  const st = e => ((((e.competitions || [])[0] || {}).status || {}).type) || {}, susp = e => /postpon|cancel|suspend/i.test(st(e).name || "");
  const jugados = ev.filter(e => !susp(e)), listo = jugados.length > 0 && jugados.every(e => st(e).state === "post");
  if (!ev.length) { console.log(fecha, "→ ESPN no tiene partidos ese día"); return "sin"; }
  if (!listo) return null;
  const P = [];
  for (const e of jugados) {
    const su = await js(`${B}/summary?event=${e.id}`); if (!su) throw new Error("no pude bajar un partido de ESPN"); // un día a medias mediría mal
    const porId = {};
    for (const t of (su.boxscore?.players || [])) {
      const st = (t.statistics || [])[0] || {}, L = st.labels || [], eq = TRI[t.team.abbreviation] || t.team.abbreviation;
      for (const a of st.athletes || []) {
        if (a.didNotPlay || !a.stats || !a.stats.length) { P.push({ n: a.athlete.displayName, eq, dnp: 1 }); continue; }
        const g = k => a.stats[L.indexOf(k)], ma = k => (g(k) || "0-0").split("-").map(Number);
        const [fgm, fga] = ma("FG"), [f3m, f3a] = ma("3PT"), [ftm, fta] = ma("FT");
        const x = { n: a.athlete.displayName, eq, min: +g("MIN"), pts: +g("PTS"), reb: +g("REB"), ast: +g("AST"), stl: +g("STL"), blk: +g("BLK"), tov: +g("TO"), pf: +g("PF"), fgm, fga, fg3m: f3m, fg3a: f3a, ftm, fta, "1q_pts": 0, "1q_reb": 0, "1q_ast": 0 };
        x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; x.fg2m = fgm - f3m; x.fg2a = fga - f3a;
        x.sb = x.stl + x.blk; x.pb = x.pts + x.blk; x.prb = x.pts + x.reb + x.blk; x.dd = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 2 ? 1 : 0; x.td = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 3 ? 1 : 0;
        P.push(x); porId[a.athlete.id] = x;
      }
    }
    for (const p of su.plays || []) {
      if (p.period?.number !== 1) continue;
      const ids = (p.participants || []).map(x => x.athlete?.id), t = String(p.text || ""), ty = String(p.type?.text || ""), a = porId[ids[0]];
      if (!a) continue;
      if (p.scoringPlay) a["1q_pts"] += p.scoreValue || 0;
      if (/rebound/i.test(ty) && !/team/i.test(t)) a["1q_reb"]++;
      if (p.scoringPlay && /assist/i.test(t) && porId[ids[1]]) porId[ids[1]]["1q_ast"]++;
    }
  }
  return P;
}

/* ---------- Historial del gist: las líneas como estaban ANTES de cada partido ---------- */
let COMMITS = null;
async function commits(desde) {
  if (COMMITS) return COMMITS; COMMITS = [];
  for (let pg = 1; pg <= 60; pg++) {
    const l = await js(`${API}/gists/${id}/commits?per_page=100&page=${pg}`, H); if (!l || !l.length) break;
    COMMITS.push(...l.map(c => ({ v: c.version, t: Date.parse(c.committed_at) })));
    if (Date.parse(l[l.length - 1].committed_at) < desde) break;
  }
  COMMITS.sort((a, b) => a.t - b.t); return COMMITS;
}
async function version(v) {
  const g = await js(`${API}/gists/${id}/${v}`, H); const f = g && g.files && g.files["data.json"]; if (!f) return null;
  let txt = f.content; if (f.truncated) { const r = await fetch(f.raw_url, { headers: H }); txt = await r.text(); }
  try { return JSON.parse(txt); } catch { return null; }
}
const artUTC = (fecha, hh, mm) => Date.parse(`${fecha}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00-03:00`);
export async function lineasDelDia(fecha) {
  const C = await commits(artUTC(fecha, 0, 0) - 864e5), vistos = new Set(), snaps = [];
  for (const hh of [10, 12, 14, 16, 18, 20, 22, 23]) {
    const tope = artUTC(fecha, hh, hh == 23 ? 55 : 45); let c = null;
    for (const x of C) { if (x.t <= tope) c = x; else break; }
    if (!c || vistos.has(c.v)) continue; vistos.add(c.v);
    const d = await version(c.v); if (d && d.fecha === fecha && d.r && d.r.length >= 100 && !snaps.some(s => s.ts === d.ts)) snaps.push(d);
  }
  if (!snaps.length) return null;
  snaps.sort((a, b) => a.ts - b.ts);
  const M = new Map(), Q = new Map(), AR = new Map(), SI = new Map(), DF = new Map(), mx = {}, sx = {}, g = snaps[snaps.length - 1].g || [], hora = {};
  snaps.forEach(s => (s.g || []).forEach(x => { hora[x[0]] = hora[x[1]] = x[2]; }));
  for (const s of snaps) {
    Object.assign(mx, s.mx || {}); Object.assign(sx, s.sx || {});
    for (const p of s.r) { const st = LP.startOf(fecha, hora[p.eq]); if (st && s.ts >= +st) continue; M.set(p.n + "|" + p.pk + "|" + p.l, s.dif ? LP.conDif([p], s.dif)[0] : p); }
    { const E = {}; for (const p of s.r) E[p.id] = p.eq; for (const x of s.dif || []) { const st = E[x[0]] && LP.startOf(fecha, hora[E[x[0]]]); if (!st || s.ts >= +st) continue; DF.set(x[0] + "|" + x[1] + "|" + x[2] + "|" + x[3], x); } }
    for (const x of s.arm || []) { const st = LP.startOf(fecha, hora[x.eq]); if (st && s.ts >= +st) continue; for (const [k, y] of AR) if (y.eq == x.eq && y.ts < s.ts) AR.delete(k); AR.set(x.id + "|" + x.pk + "|" + x.l + "|" + x.u, { ...x, ts: s.ts }); } // solo el último armado antes del partido
    for (const x of s.sin || []) { const st = LP.startOf(fecha, hora[x.eq]); if (st && s.ts >= +st) continue; SI.set(x.id, x); }
    for (const x of s.q1 || []) { const st = LP.startOf(fecha, hora[x.eq]); if (st && s.ts >= +st) continue; Q.set(x.id + "|" + x.pk + "|" + x.l + "|" + x.u, x); }
  }
  return { r: [...M.values()], q1: [...Q.values()], arm: [...AR.values()], sin: [...SI.values()], dif: [...DF.values()], mx, sx, g, un: snaps[snaps.length - 1].un, n: snaps.length };
}

/* ---------- Combinadas armadas (mismas reglas que la web) ---------- */
function arma(C, max, casa) { C = C.slice().sort((a, b) => b.pr - a.pr); const out = [], jug = new Set(), pj = {};
  for (const x of C) { if (out.length >= max) break; const k = LP.juegoK(x.p); if (jug.has(x.p.n) || (pj[k] || 0) >= 2 || !LP.entraBetano(out.map(y => y.p), x.p, casa)) continue; jug.add(x.p.n); pj[k] = (pj[k] || 0) + 1; out.push(x); } return out; }

/* ---------- Auditoría de un día ---------- */
const vacio = () => ({ n: 0, g: 0, sp: 0, nq: 0, sn: 0, u: 0 });
function suma(A, x, pr) { A.n++; A.g += x.hit; A.sp += pr; if (x.q > 1) { A.nq++; A.sn += 1 / x.q; A.u += x.hit ? x.q - 1 : -1; } }
async function auditar(fecha, cal) {
  const P = await resultados(fecha); if (P === "sin") return "sin"; if (!P) { console.log(fecha, "→ los partidos no terminaron (o ESPN no responde)"); return null; }
  const D = await lineasDelDia(fecha); if (!D) { console.log(fecha, "→ no encontré líneas guardadas de ese día en el historial"); return null; }
  const R = LP.adjuntar(LP.expandir(D.r).map(p => Object.assign({}, p, { fecha, un: D.un })), D);
  // Igual que en la app: con la calibración que había ese día (solo con días anteriores, para no hacer trampa)
  for (const k of Object.keys(LP.CAL)) delete LP.CAL[k]; Object.assign(LP.CAL, cal || {});
  const AN = LP.clasificar(R, "todas"), NUE = new Set(LP.enPrueba(R)), CRU = [];
  const G = {}, Mk = {}, L = [], JUGO = [];
  const add = (obj, k, x, pr) => { (obj[k] = obj[k] || vacio()); suma(obj[k], x, pr); };
  R.forEach((p, i) => {
    const pk = LP.pkOf(p), j = P.find(y => LP.sameName(y.n, p.n) && (!p.eq || !y.eq || y.eq === p.eq)) || P.find(y => LP.sameName(y.n, p.n));
    if (!j || j.dnp || j[pk] == null || isNaN(j[pk])) return;
    const v = j[pk], a = AN[i], q = LP.cuotaDe(p), pr = LP.prob(p), pc = LP.crudo(p), x = { hit: v > p.l ? 1 : 0, q };
    const k = a.top ? "top" : a.k; JUGO.push({ p, v, hit: x.hit });
    if (a.k == "ok") { add(G, "ok", x, pr); if (a.top) add(G, "top", x, pr); if (/^1q_/.test(pk)) add(G, "q1ok", x, pr); }
    else if (a.k == "dud") { add(G, "dud", x, pr); if (/^1q_/.test(pk)) add(G, "dq1", x, pr); } else add(G, "no", x, pr);
    /* Factores nuevos: cada uno con su propia fila, para ver si de verdad aciertan más (todas las líneas con ese rasgo, sean ✅ o no) */
    const fo = LP.forma(p), sc = LP.sinComp(p), vv = p.v || []; let rch = 0; for (let k = vv.length - 1; k >= 0 && vv[k] > p.l; k--) rch++;
    if (fo && fo.alta) add(G, "fAlta", x, pr); if (fo && fo.baja) add(G, "fBaja", x, pr);
    if (sc && sc.pc >= 70 && sc.prom > p.l) add(G, "sube", x, pr); if (sc && sc.pc <= 35) add(G, "sinPeor", x, pr);
    if (p.dvp && p.dvp <= 3 && p.u >= 60) add(G, "dvp3", x, pr); if (rch >= 5) add(G, "racha5", x, pr);
    if (NUE.has(i)) { add(G, "n75", x, pr); add(G, /^1q_/.test(pk) ? "n75q" : "n75c", x, pr); L.push({ n: p.n, eq: p.eq, pk, l: p.l, v, hit: x.hit, q, pr: +pr.toFixed(3), k: "n75", cb: p.cb || 0, c3: p.c3 || 0, rv: p.rv }); }
    else if (pc >= .75 && q > 1.05 && !LP.CA[pk] && !/^1q_/.test(pk)) add(G, "n75x", x, pr); // tiros y faltas: Betano no los combina, los mido aparte
    CRU.push([p.n, p.eq, pk, p.l, v, x.hit, q, +pc.toFixed(3), k]);
    if (a.k == "ok" || a.k == "dud") { add(Mk, pk, x, pc); Mk[pk].sc = (Mk[pk].sc || 0) + pr; L.push({ n: p.n, eq: p.eq, pk, l: p.l, v, hit: x.hit, q, pr: +pr.toFixed(3), k, cb: p.cb || 0, c3: p.c3 || 0, rv: p.rv }); }
    const u = LP.anU(p); if (u.k == "ok") { const xu = { hit: v < p.l ? 1 : 0, q: 0 }; add(G, "under", xu, u.pr); L.push({ n: p.n, eq: p.eq, pk, l: p.l, v, hit: xu.hit, q: 0, pr: +u.pr.toFixed(3), k: "under" }); }
  });
  // Top 10 del día (✅ y 🟡 de partido completo, por probabilidad)
  const T10 = L.filter(x => (x.k == "ok" || x.k == "top") && !/^1q_/.test(x.pk)).sort((a, b) => b.pr - a.pr).slice(0, 10);
  G.t10 = vacio(); T10.forEach(x => suma(G.t10, x, x.pr));
  // Combinadas armadas: casa con más ✅ (💎 ×3), 💎 solo top / ✅ jugables / 🔀 mixta, 3-4-6 patas
  const okL = L.filter(x => (x.k == "ok" || x.k == "top") && !/^1q_/.test(x.pk));
  const cuenta = f => okL.reduce((s, x) => s + (f(x) > 1.05 ? (x.k == "top" ? 3 : 1) : 0), 0);
  const casa = cuenta(x => x.c3) > cuenta(x => x.cb) ? "c3" : "cb", CN = casa == "c3" ? "bet365" : "Betano";
  const C = okL.filter(x => x[casa] > 1.05 && (x.k == "top" || (LP.CORE[x.pk] && x.pk != "fg3m"))).map(x => ({ p: x, pr: x.pr })), T = C.filter(x => x.p.k == "top"), O = C.filter(x => x.p.k != "top");
  const cmb = [], firmas = new Set();
  for (const [tid, tn, pool] of [["top", "💎 Solo top", T], ["ok", "✅ Jugables", O], ["mix", "🔀 Mixta", null]]) {
    if (tid == "mix" && (!T.length || !O.length)) continue;
    for (const [lk, ln, mx] of [["s", "Doble", 2], ["m", "Triple", 3], ["t", "Techo", 5]]) {
      const usados = new Set((cmb.find(c => c.t.startsWith("✅") && c.p.length >= 3) || { p: [] }).p.map(x => x.n));
      const bet = casa == "cb" ? "betano" : "b365", Lg = tid == "mix" ? arma(T.map(x => ({ ...x, pr: x.pr + 1 })).concat(O.map(x => usados.has(x.p.n) ? { ...x, pr: x.pr - .5 } : x)), mx, bet) : arma(pool, mx, bet);
      if (Lg.length < 2) continue; const f = Lg.map(x => x.p.n + x.p.pk).sort().join(); if (firmas.has(f)) continue; firmas.add(f);
      const q = Lg.reduce((s, x) => s * x.p[casa], 1), g = Lg.every(x => x.p.hit) ? 1 : 0, su = Lg.reduce((s, x) => s + (x.p.hit ? x.p[casa] - 1 : -1), 0);
      cmb.push({ t: tn + " · " + ln, casa: CN, q: +q.toFixed(2), g, u: +(g ? q - 1 : -1).toFixed(2), su: +su.toFixed(2), p: Lg.map(x => ({ n: x.p.n, eq: x.p.eq, pk: x.p.pk, l: x.p.l, v: x.p.v, hit: x.p.hit })) });
    }
  }
  /* 🧪 Doble, triple y de 5, en Betano y en bet365: la misma función que usa la app, sobre los jugadores que jugaron */
  for (const [cs, CS, cq, suf] of [["betano", "Betano", "cb", ""], ["b365", "bet365", "c3", "3"]]) for (const c of LP.trio(JUGO.map(x => x.p), cs)) { const S = c.L.map(i => JUGO[i]), q = S.reduce((s, x) => s * x.p[cq], 1), g = S.every(x => x.hit) ? 1 : 0;
    cmb.push({ t: "🧪 " + c.nm, k: c.k + suf, casa: CS, q: +q.toFixed(2), pr: +S.reduce((s, x) => s * LP.prob(x.p), 1).toFixed(3), g, u: +(g ? q - 1 : -1).toFixed(2), su: +S.reduce((s, x) => s + (x.hit ? x.p[cq] - 1 : -1), 0).toFixed(2), p: S.map(x => ({ n: x.p.n, eq: x.p.eq, pk: LP.pkOf(x.p), l: x.p.l, v: x.v, hit: x.hit })) }); }
  /* ⏱️ 1º cuarto de LudoProps, más y menos, con la misma regla que la app */
  { const Z = (D.q1 || []).map(x => { const j = P.find(y => LP.sameName(y.n, x.n) && y.eq === x.eq) || P.find(y => LP.sameName(y.n, x.n)); return !j || j.dnp || j[x.pk] == null ? null : { ...x, fecha, v: j[x.pk], hit: (x.u ? j[x.pk] < x.l : j[x.pk] > x.l) ? 1 : 0 }; }).filter(Boolean);
    for (const i of LP.cuarto(Z)) { const x = Z[i], pr = LP.q1Pr(x); add(G, x.u ? "q1men" : "q1mas", x, pr); L.push({ n: x.n, eq: x.eq, pk: x.pk, l: x.l, u: x.u, v: x.v, hit: x.hit, q: x.q, pr: +pr.toFixed(3), k: "q1L", rv: x.rv }); }
    for (const [ZZ, suf] of [[Z, ""], [Z.filter(x => !x.u), "+"]]) for (const c of LP.cuartoCombos(ZZ)) { const S = c.L.map(i => ZZ[i]), q = S.reduce((s, x) => s * x.q, 1), g = S.every(x => x.hit) ? 1 : 0;
      cmb.push({ t: "⏱️ " + c.nm + " 1º cuarto" + (suf ? ", solo más" : ""), k: c.k + suf, casa: "Betano", q: +q.toFixed(2), pr: +S.reduce((s, x) => s * LP.q1Pr(x), 1).toFixed(3), g, u: +(g ? q - 1 : -1).toFixed(2), su: +S.reduce((s, x) => s + (x.hit ? x.q - 1 : -1), 0).toFixed(2), p: S.map(x => ({ n: x.n, eq: x.eq, pk: x.pk, l: x.l, u: x.u, v: x.v, hit: x.hit })) }); } }
  /* 🤖 Armar apuesta de LudoProps, 🚑 los que suben con las bajas y ⬇️ el menos cuando bet365 paga bastante más el más */
  { const res1 = x => { const j = P.find(y => LP.sameName(y.n, x.n) && y.eq === x.eq) || P.find(y => LP.sameName(y.n, x.n)); return !j || j.dnp || j[x.pk] == null ? null : { ...x, fecha, v: j[x.pk], hit: (x.u ? j[x.pk] < x.l : j[x.pk] > x.l) ? 1 : 0 }; }, Z = (D.arm || []).map(res1).filter(Boolean);
    for (const i of LP.armado(Z)) { const x = Z[i]; add(G, x.u ? "armMen" : "armMas", x, x.pr / 100); L.push({ n: x.n, eq: x.eq, pk: x.pk, l: x.l, u: x.u, v: x.v, hit: x.hit, q: x.q, pr: x.pr / 100, k: "arm", rv: x.rv }); }
    for (const c of LP.armadoCombos(Z)) { const S = c.L.map(i => Z[i]), q = S.reduce((s, x) => s * x.q, 1), g = S.every(x => x.hit) ? 1 : 0;
      cmb.push({ t: "🤖 " + c.nm + " LudoProps", k: c.k, casa: "Betano", q: +q.toFixed(2), pr: +S.reduce((s, x) => s * x.pr / 100, 1).toFixed(3), g, u: +(g ? q - 1 : -1).toFixed(2), su: +S.reduce((s, x) => s + (x.hit ? x.q - 1 : -1), 0).toFixed(2), p: S.map(x => ({ n: x.n, eq: x.eq, pk: x.pk, l: x.l, u: x.u, v: x.v, hit: x.hit })) }); }
    // 🛡️ aseguradas: las 3 que muestra la app
    LP.ajAseg(MEDIDOS, fecha); // con lo medido hasta el día anterior, igual que la app
    for (const c of LP.asegurada(R, D.dif).slice(0, 3)) { const S = c.P.map(x => { const j = P.find(y => LP.sameName(y.n, x.n) && y.eq === x.eq); return !j || j.dnp || j[x.pk] == null ? null : { ...x, v: j[x.pk], hit: j[x.pk] > x.l ? 1 : 0 }; }); if (S.includes(null)) continue;
      for (const x of S) { add(G, "asP", x, x.pr0); add(G, "asP_" + x.pk, x, x.pr0); } add(G, "asC", { hit: S.every(x => x.hit) ? 1 : 0, q: c.q }, c.pr);
      const g = S.every(x => x.hit) ? 1 : 0; cmb.push({ t: "🛡️ Asegurada", k: "as", casa: "bet365", q: +c.q.toFixed(2), pr: +c.pr.toFixed(3), g, u: +(g ? c.q - 1 : -1).toFixed(2), su: +S.reduce((s, x) => s + (x.hit ? x.q - 1 : -1), 0).toFixed(2), p: S.map(x => ({ n: x.n, eq: x.eq, pk: x.pk, l: x.l, v: x.v, hit: x.hit })) }); }
    const JR = JUGO.map(x => x.p); for (const s of LP.suben(JR, D.sin)) { const x = JUGO[s.i]; add(G, "sube12", { hit: x.hit, q: x.p.cb }, LP.prob(x.p)); }
    // 🔗 parejas: una por pasador y compañero, la línea más cercana al 50% de cada uno
    { const cerca = {}; for (const x of JUGO) { const k = LP.pkOf(x.p), q = LP.cuotaDe(x.p); if ((k !== "ast" && k !== "pts") || !(q >= 1.25)) continue; const c = x.p.n + "|" + k, d = Math.abs(1 / q - .5); if (!cerca[c] || d < cerca[c].d) cerca[c] = { x, q, d }; }
      const V = Object.values(cerca); for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (LP.seAyudan(LP.CXN, V[i].x.p, V[j].x.p)) add(G, "conex", { hit: V[i].x.hit && V[j].x.hit ? 1 : 0, q: V[i].q * V[j].q }, LP.prob(V[i].x.p) * LP.prob(V[j].x.p)); }
    for (const x of JUGO) if (x.p.cm > 1.05 && x.p.cb > 1.05 && x.p.c3 >= x.p.cb * 1.1) add(G, "men365", { hit: x.v < x.p.l ? 1 : 0, q: x.p.cm }, 1 - LP.prob(x.p)); }
  /* ⚡ Ideas en vivo anotadas por el robot */
  const jug = (n, eq) => COMUN.elegir(n, P, { eq, de: (y, e) => !y.eq || y.eq === e, solo: false }); // dos posibles: ninguno
  for (const x of Object.values((IDEAS || {})[fecha] || {})) { const j = jug(x.n, x.eq); if (!j || j.dnp || j[x.pk] == null) continue;
    const r = { hit: j[x.pk] >= x.N ? 1 : 0, q: 0 }; add(G, "vivo", r, x.pr); add(G, x.tipo == "seg" ? "vivoS" : "vivoV", r, x.pr); }
  /* ⏸ Entretiempo de LudoProps: las primeras 12 de cada partido, y las primeras 12 que pagan 1,25 o más */
  for (const m of Object.values((MEDIO || {})[fecha] || {})) { const R = LP.medio(m.f);
    for (const [k, min] of [["medio", 0], ["medio25", 1.25]]) for (const x of LP.medioTop(R, 12, min)) { const j = x.pk && jug(x.n, x.eq); if (!j || j.dnp || j[x.pk] == null) continue;
      add(G, k, { hit: (x.u ? j[x.pk] < x.l : j[x.pk] > x.l) ? 1 : 0, q: x.q || 0 }, x.pr / 100); } }
  /* 🎟️ Tickets (tuyos y ajenos): corrige patas pendientes (también 1º cuarto) y arma estadísticas */
  const TKD = {}, TKM = {}; // los empates y los que no jugaron se marcan también en la copia en memoria, para que el premio salga bien
  const anula = (p, o) => { p.anul = 1; Object.assign(p, o); };
  for (const t of Object.values((TKS && TKS.t) || {})) { if (t.fecha !== fecha && !t.patas.some(p => p.f === fecha)) continue; const who = t.aj ? "aj" : "mio";
    let falla = false, desc = false, alguna = false;
    t.patas.forEach((p, i) => { if (p.anul || (p.f || t.fecha) !== fecha) return; const j = jug(p.n);
      if (/^eq_/.test(p.pk)) { const t3 = LP.triDe(p.n), k3 = p.pk.slice(3), E = P.filter(y => y.eq == t3 && !y.dnp); if (!t3 || !E.length) { desc = true; return; }
        const v = E.reduce((s, y) => s + (y[k3] || 0), 0); if (+v === +p.l) { if (!p.res) PARCHES.push({ id: t.id, i, k: LP.pataK(p), anul: 1, dev: 1, fin: v }); anula(p, { dev: 1 }); return; }
        const hit = (p.u ? v < p.l : v > p.l) ? 1 : 0; alguna = true; if (!hit) falla = true; if (!p.res) PARCHES.push({ id: t.id, i, k: LP.pataK(p), res: hit ? "g" : "p", fin: v }); return; }
      if (p.pk == "otro") { if (p.res) { alguna = true; if (p.res == "p") falla = true; } else desc = true; return; } // la marcás vos en la app
      if (!j) { desc = true; return; } // nombre que no encuentro: no la toco
      if (j.dnp) { if (!p.res) PARCHES.push({ id: t.id, i, k: LP.pataK(p), anul: 1, dnp: 1 }); anula(p, { dnp: 1 }); return; }
      const v = j[p.pk]; if (v == null || isNaN(v)) { desc = true; return; }
      if (+v === +p.l) { if (!p.res) PARCHES.push({ id: t.id, i, k: LP.pataK(p), anul: 1, dev: 1, fin: v }); anula(p, { dev: 1 }); return; } // justo en la línea: devuelta
      const hit = (p.u ? v < p.l : v > p.l) ? 1 : 0; alguna = true; if (!hit) falla = true;
      if (!p.res) PARCHES.push({ id: t.id, i, k: LP.pataK(p), res: hit ? "g" : "p", fin: v });
      const ln = R.find(y => LP.sameName(y.n, p.n) && LP.pkOf(y) == p.pk && y.l == p.l), pr = ln ? LP.prob(ln) : 0;
      const o = (TKM[who] = TKM[who] || {})[p.pk] = (TKM[who] || {})[p.pk] || { n: 0, g: 0, sp: 0, na: 0 }; o.n++; o.g += hit; if (ln) { o.sp += pr; o.na++; } });
    if (!alguna || (desc && !falla && t.cash == null)) continue;
    const d = TKD[who] = TKD[who] || { n: 0, g: 0, cash: 0, ap: 0, co: 0, sc: 0, nq: 0, on: 0, oc: 0, oa: 0, og: 0 }, st = t.bono ? 0 : (t.monto || 0);
    // ofertas de cash out: lo que pagaba la casa (oc) y lo que calculaba la app (oa) contra si el ticket al final salía (og)
    if (!desc) for (const o of t.of || []) if (o.p > 0 && o.ch != null) { d.on++; d.oc += o.v / o.p; d.oa += o.ch; d.og += falla ? 0 : 1; }
    d.n++; d.ap += st; if (t.cuota) { d.sc += 1 / t.cuota; d.nq++; }
    if (t.cash != null) { d.cash++; d.co += t.cash; } else if (!falla) { d.g++; d.co += COMUN.premio(t, { cu: p => p.q }).v - (t.bono ? (t.monto || 0) : 0); } }
  console.log(`${fecha}: ${R.length} líneas (${D.n} lecturas del robot) · ✅ ${G.ok ? G.ok.g + "/" + G.ok.n : "0"} · 💎 ${G.top ? G.top.g + "/" + G.top.n : "0"} · 🟡 ${G.dud ? G.dud.g + "/" + G.dud.n : "0"} · ⬇️ ${G.under ? G.under.g + "/" + G.under.n : "0"} · combinadas ${cmb.filter(c => c.g).length}/${cmb.length}`);
  // Lo que baja el celular va liviano (solo ✅, 💎 y la lista en prueba); todas las líneas quedan en audit-l.json, que usa solo el robot
  return { d: { G, M: Mk, L: L.filter(x => x.k == "ok" || x.k == "top" || x.k == "n75" || x.k == "q1L" || x.k == "arm"), cmb, ts: Date.now(), nl: R.length }, L: CRU, TK: { TK: TKD, TKM } };
}

let IDEAS = {}, MEDIO = {}, MEDIDOS = {}, TKS = { t: {} }; const PARCHES = []; // a nivel de módulo: auditarDia() los usa
if (!process.env.SOLO_FUNCS) {
IDEAS = (await leer(id, "ideas.json")) || {}; MEDIO = (await leer(id, "medio.json").catch(() => null)) || {}; TKS = await leerTk(id);
/* ---------- Qué días auditar ---------- */
const aud = (await leer(id, "audit.json")) || {}; aud.dias = aud.dias || {}; MEDIDOS = aud.dias; aud.sin = aud.sin || {};
const TKA = (await leer(id, "atk.json")) || { dias: {} }, LIN = (await leer(id, "audit-l.json")) || {};
// Pasaje único: la plata de tus tickets sale de audit.json (que es público) y va a atk.json (cifrado); las líneas sueltas, a audit-l.json
let cambios = 0;
for (const [f, d] of Object.entries(aud.dias)) {
  if (d.TK || d.TKM) { TKA.dias[f] = TKA.dias[f] || { TK: d.TK || {}, TKM: d.TKM || {} }; delete d.TK; delete d.TKM; cambios++; }
  if ((d.L || []).some(x => x.k == "dud" || x.k == "under")) { LIN[f] = LIN[f] || d.L.filter(x => x.k != "under").map(x => [x.n, x.eq, x.pk, x.l, x.v, x.hit, x.q, x.pr, x.k]); d.L = d.L.filter(x => x.k == "ok" || x.k == "top"); cambios++; }
}
/* ⚙️ Calibración: con 10+ días, en cada mercado con 60+ jugables, cuánto salió de verdad contra lo que prometía SIN calibrar */
const calDe = fs => { const acc = {}, cal = {}; if (fs.length < 10) return cal;
  fs.forEach(f => Object.entries(aud.dias[f].M || {}).forEach(([k, a]) => { const o = acc[k] = acc[k] || { n: 0, g: 0, sp: 0 }; o.n += a.n; o.g += a.g; o.sp += a.sp; }));
  for (const [k, o] of Object.entries(acc)) if (o.n >= 60 && o.sp > 0) cal[k] = +Math.max(.7, Math.min(1.15, o.g / o.sp)).toFixed(3); return cal; };
const hoy = LP.artParts().fecha, ayer = new Date(Date.parse(hoy + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
let dias = String(process.env.DIAS || "auto").trim();
const rango = (a, b) => { const o = []; for (let t = Date.parse(a + "T12:00:00Z"); t <= Date.parse(b + "T12:00:00Z"); t += 864e5) o.push(new Date(t).toISOString().slice(0, 10)); return o; };
let lista;
if (dias === "todo") lista = rango(process.env.DESDE || "2026-11-25", ayer);
else if (dias === "auto") lista = rango(new Date(Date.parse(ayer + "T12:00:00Z") - 6 * 864e5).toISOString().slice(0, 10), ayer).filter(f => !aud.dias[f] && !aud.sin[f]);
else lista = dias.split(",").map(s => s.trim()).filter(Boolean).sort();
console.log("Días a auditar:", lista.join(", ") || "ninguno");
const errores = {};
for (const f of lista) { try {
  const r = await auditar(f, calDe(Object.keys(aud.dias).filter(x => x < f)));
  if (r === "sin") { aud.sin[f] = 1; cambios++; } else if (r && aud.dias[f] && r.d.nl < (aud.dias[f].nl || 0) * .7) console.log(f, "→ GitHub ya borró parte del historial de ese día: dejo la medición que había"); // el gist solo guarda ~2 semanas de versiones
  else if (r && r.d.nl) { aud.dias[f] = r.d; TKA.dias[f] = r.TK; LIN[f] = r.L; cambios++; }
} catch (e) { errores[f] = String(e.message).slice(0, 120); console.log(f, "error:", e.message); } }
if (PARCHES.length) { // las patas que la web no pudo cerrar (1º cuarto, días viejos, ajenos). Son resultados: no cambian "mod", así nunca pisan una edición tuya
  const n = await cambiarTk(id, T => { const toc = []; for (const x of PARCHES) { const t = T.t[x.id], p = t && t.patas[x.i]; if (!p || p.res || p.anul || LP.pataK(p) !== x.k) continue; if (x.anul) { p.anul = 1; if (x.dev) { p.dev = 1; p.fin = x.fin; } else p.dnp = 1; delete p.noe; } else { p.res = x.res; p.fin = x.fin; } toc.push(x.id); } return toc; });
  if (n) console.log("🎟️ Tickets: cerré patas en", n, "tickets");
}
const podar = (o, max) => { const ks = Object.keys(o).sort(); while (ks.length > max) delete o[ks.shift()]; };
podar(aud.dias, 90); podar(aud.sin, 60); podar(TKA.dias, 90); podar(LIN, 45);
if (cambios) aud.cal = calDe(Object.keys(aud.dias));
if (cambios) aud.ts = Date.now();
aud.err = Object.keys(errores).length ? errores : null; aud.ok = Date.now(); // la app avisa si esto queda viejo o si hubo errores
await escribir(id, { "audit.json": aud, ...(cambios ? { "atk.json": TKA, "audit-l.json": LIN } : {}) });
console.log("Guardado audit.json:", Object.keys(aud.dias).length, "días,", Math.round(JSON.stringify(aud).length / 1024), "KB · calibración:", JSON.stringify(aud.cal));
if (aud.err) process.exitCode = 1; // que en GitHub figure en rojo, no como si hubiera salido bien

try { await plantillas(false); } catch (e) { console.log("Planteles: " + e.message); }

}
