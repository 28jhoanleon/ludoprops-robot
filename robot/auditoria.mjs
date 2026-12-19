// 📋 Registro: audita TODAS las líneas de una jornada contra los resultados reales (ESPN) y guarda audit.json.
// Uso: DIAS=auto (ayer y días que falten) | DIAS=todo (retroactivo con el historial del gist) | DIAS=2026-12-08,2026-12-09
import { LP, gistId, leer, escribir } from "./lib.mjs";
import { plantillas } from "./plantillas.mjs";

const API = "https://api.github.com", TOKEN = process.env.GIST_TOKEN;
const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "ludoprops-robot" };
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const TRI = { GS: "GSW", NO: "NOP", NY: "NYK", SA: "SAS", UTAH: "UTA", WSH: "WAS" };
const js = async (u, h) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, h ? { headers: h } : undefined); if (r.ok) return await r.json(); } catch (e) { } await new Promise(r => setTimeout(r, 1500)); } return null; };
const id = await gistId();

/* ---------- Resultados reales: box score + 1º cuarto (jugada a jugada) ---------- */
export async function resultados(fecha) {
  const sb = await js(`${B}/scoreboard?dates=${fecha.replace(/-/g, "")}`); const ev = (sb && sb.events) || [];
  const st = e => ((((e.competitions || [])[0] || {}).status || {}).type) || {}, susp = e => /postpon|cancel|suspend/i.test(st(e).name || "");
  const jugados = ev.filter(e => !susp(e)), listo = jugados.length > 0 && jugados.every(e => st(e).state === "post");
  if (!ev.length) { console.log(fecha, "→ ESPN no tiene partidos ese día"); return null; }
  if (!listo) return null;
  const P = [];
  for (const e of jugados) {
    const su = await js(`${B}/summary?event=${e.id}`); if (!su) continue;
    const porId = {};
    for (const t of (su.boxscore?.players || [])) {
      const st = (t.statistics || [])[0] || {}, L = st.labels || [], eq = TRI[t.team.abbreviation] || t.team.abbreviation;
      for (const a of st.athletes || []) {
        if (a.didNotPlay || !a.stats || !a.stats.length) { P.push({ n: a.athlete.displayName, eq, dnp: 1 }); continue; }
        const g = k => a.stats[L.indexOf(k)], ma = k => (g(k) || "0-0").split("-").map(Number);
        const [fgm, fga] = ma("FG"), [f3m, f3a] = ma("3PT"), [ftm, fta] = ma("FT");
        const x = { n: a.athlete.displayName, eq, min: +g("MIN"), pts: +g("PTS"), reb: +g("REB"), ast: +g("AST"), stl: +g("STL"), blk: +g("BLK"), tov: +g("TO"), pf: +g("PF"), fgm, fga, fg3m: f3m, fg3a: f3a, ftm, fta, "1q_pts": 0, "1q_reb": 0, "1q_ast": 0 };
        x.pa = x.pts + x.ast; x.pr = x.pts + x.reb; x.ra = x.reb + x.ast; x.pra = x.pts + x.reb + x.ast; x.fg2m = fgm - f3m; x.fg2a = fga - f3a;
        x.dd = [x.pts, x.reb, x.ast, x.stl, x.blk].filter(v => v >= 10).length >= 2 ? 1 : 0;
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
  const M = new Map(), mx = {}, sx = {}, g = snaps[snaps.length - 1].g || [], hora = {};
  snaps.forEach(s => (s.g || []).forEach(x => { hora[x[0]] = hora[x[1]] = x[2]; }));
  for (const s of snaps) {
    Object.assign(mx, s.mx || {}); Object.assign(sx, s.sx || {});
    for (const p of s.r) { const st = LP.startOf(fecha, hora[p.eq]); if (st && s.ts >= +st) continue; M.set(p.n + "|" + p.pk + "|" + p.l, p); }
  }
  return { r: [...M.values()], mx, sx, g, un: snaps[snaps.length - 1].un, n: snaps.length };
}

/* ---------- Combinadas armadas (mismas reglas que la web) ---------- */
function arma(C, max) { C = C.slice().sort((a, b) => b.pr - a.pr); const out = [], jug = new Set(), pj = {};
  for (const x of C) { if (out.length >= max) break; const k = x.p.eq + "|" + x.p.rv; if (jug.has(x.p.n) || (pj[k] || 0) >= 2) continue; jug.add(x.p.n); pj[k] = (pj[k] || 0) + 1; out.push(x); } return out; }

/* ---------- Auditoría de un día ---------- */
const vacio = () => ({ n: 0, g: 0, sp: 0, nq: 0, sn: 0, u: 0 });
function suma(A, x, pr) { A.n++; A.g += x.hit; A.sp += pr; if (x.q > 1) { A.nq++; A.sn += 1 / x.q; A.u += x.hit ? x.q - 1 : -1; } }
async function auditar(fecha) {
  const P = await resultados(fecha); if (!P) { console.log(fecha, "→ los partidos no terminaron (o ESPN no responde)"); return null; }
  const D = await lineasDelDia(fecha); if (!D) { console.log(fecha, "→ no encontré líneas guardadas de ese día en el historial"); return null; }
  const R = LP.adjuntar(LP.expandir(D.r).map(p => Object.assign({}, p, { fecha, un: D.un })), D);
  const AN = LP.clasificar(R, "todas");
  const G = {}, Mk = {}, L = [];
  const add = (obj, k, x, pr) => { (obj[k] = obj[k] || vacio()); suma(obj[k], x, pr); };
  R.forEach((p, i) => {
    const pk = LP.pkOf(p), j = P.find(y => LP.sameName(y.n, p.n) && (!p.eq || !y.eq || y.eq === p.eq)) || P.find(y => LP.sameName(y.n, p.n));
    if (!j || j.dnp || j[pk] == null || isNaN(j[pk])) return;
    const v = j[pk], a = AN[i], q = p.cb || p.c3 || p.c || 0, pr = LP.prob(p), x = { hit: v > p.l ? 1 : 0, q };
    const k = a.top ? "top" : a.k;
    if (a.k == "ok") { add(G, "ok", x, pr); if (a.top) add(G, "top", x, pr); if (/^1q_/.test(pk)) add(G, "q1ok", x, pr); }
    else if (a.k == "dud") { add(G, "dud", x, pr); if (/^1q_/.test(pk)) add(G, "dq1", x, pr); } else add(G, "no", x, pr);
    /* Factores nuevos: cada uno con su propia fila, para ver si de verdad aciertan más (todas las líneas con ese rasgo, sean ✅ o no) */
    const fo = LP.forma(p), sc = LP.sinComp(p), vv = p.v || []; let rch = 0; for (let k = vv.length - 1; k >= 0 && vv[k] > p.l; k--) rch++;
    if (fo && fo.alta) add(G, "fAlta", x, pr); if (fo && fo.baja) add(G, "fBaja", x, pr);
    if (sc && sc.pc >= 70 && sc.prom > p.l) add(G, "sube", x, pr); if (sc && sc.pc <= 35) add(G, "sinPeor", x, pr);
    if (p.dvp && p.dvp <= 3 && p.u >= 60) add(G, "dvp3", x, pr); if (rch >= 5) add(G, "racha5", x, pr);
    if (a.k == "ok" || a.k == "dud") { add(Mk, pk, x, pr); L.push({ n: p.n, eq: p.eq, pk, l: p.l, v, hit: x.hit, q, pr: +pr.toFixed(3), k, cb: p.cb || 0, c3: p.c3 || 0, rv: p.rv }); }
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
      const Lg = tid == "mix" ? arma(T.map(x => ({ ...x, pr: x.pr + 1 })).concat(O.map(x => usados.has(x.p.n) ? { ...x, pr: x.pr - .5 } : x)), mx) : arma(pool, mx);
      if (Lg.length < 2) continue; const f = Lg.map(x => x.p.n + x.p.pk).sort().join(); if (firmas.has(f)) continue; firmas.add(f);
      const q = Lg.reduce((s, x) => s * x.p[casa], 1), g = Lg.every(x => x.p.hit) ? 1 : 0, su = Lg.reduce((s, x) => s + (x.p.hit ? x.p[casa] - 1 : -1), 0);
      cmb.push({ t: tn + " · " + ln, casa: CN, q: +q.toFixed(2), g, u: +(g ? q - 1 : -1).toFixed(2), su: +su.toFixed(2), p: Lg.map(x => ({ n: x.p.n, eq: x.p.eq, pk: x.p.pk, l: x.p.l, v: x.p.v, hit: x.p.hit })) });
    }
  }
  /* ⚡ Ideas en vivo anotadas por el robot */
  const jug = (n, eq) => P.find(y => LP.sameName(y.n, n) && (!eq || !y.eq || y.eq === eq)) || P.find(y => LP.sameName(y.n, n));
  for (const x of Object.values((IDEAS || {})[fecha] || {})) { const j = jug(x.n, x.eq); if (!j || j.dnp || j[x.pk] == null) continue;
    const r = { hit: j[x.pk] >= x.N ? 1 : 0, q: 0 }; add(G, "vivo", r, x.pr); add(G, x.tipo == "seg" ? "vivoS" : "vivoV", r, x.pr); }
  /* 🎟️ Tickets (tuyos y ajenos): corrige patas pendientes (también 1º cuarto) y arma estadísticas */
  const TKD = {}, TKM = {};
  for (const t of Object.values((TKS && TKS.t) || {})) { if (t.fecha !== fecha && !t.patas.some(p => p.f === fecha)) continue; const who = t.aj ? "aj" : "mio";
    let falla = false, desc = false, alguna = false;
    t.patas.forEach((p, i) => { if (p.anul || (p.f || t.fecha) !== fecha) return; const j = jug(p.n);
      if (!j) { desc = true; return; } // nombre que no encuentro: no la toco
      if (j.dnp) { if (!p.res) PARCHES.push({ id: t.id, i, anul: 1, dnp: 1 }); return; }
      const v = j[p.pk]; if (v == null || isNaN(v)) { desc = true; return; }
      const hit = (p.u ? v < p.l : v > p.l) ? 1 : 0; alguna = true; if (!hit) falla = true;
      if (!p.res) PARCHES.push({ id: t.id, i, res: hit ? "g" : "p", fin: v });
      const ln = R.find(y => LP.sameName(y.n, p.n) && LP.pkOf(y) == p.pk && y.l == p.l), pr = ln ? LP.prob(ln) : 0;
      const o = (TKM[who] = TKM[who] || {})[p.pk] = (TKM[who] || {})[p.pk] || { n: 0, g: 0, sp: 0, na: 0 }; o.n++; o.g += hit; if (ln) { o.sp += pr; o.na++; } });
    if (!alguna || (desc && !falla && t.cash == null)) continue;
    const d = TKD[who] = TKD[who] || { n: 0, g: 0, cash: 0, ap: 0, co: 0, sc: 0, nq: 0 }, st = t.bono ? 0 : (t.monto || 0);
    d.n++; d.ap += st; if (t.cuota) { d.sc += 1 / t.cuota; d.nq++; }
    if (t.cash != null) { d.cash++; d.co += t.cash; } else if (!falla) { d.g++; d.co += (t.monto || 0) * (t.cuota || 0) - (t.bono ? (t.monto || 0) : 0); } }
  console.log(`${fecha}: ${R.length} líneas (${D.n} lecturas del robot) · ✅ ${G.ok ? G.ok.g + "/" + G.ok.n : "0"} · 💎 ${G.top ? G.top.g + "/" + G.top.n : "0"} · 🟡 ${G.dud ? G.dud.g + "/" + G.dud.n : "0"} · ⬇️ ${G.under ? G.under.g + "/" + G.under.n : "0"} · combinadas ${cmb.filter(c => c.g).length}/${cmb.length}`);
  return { G, M: Mk, L: L.filter(x => x.k != "no"), cmb, ts: Date.now(), nl: R.length, TK: TKD, TKM };
}

let IDEAS = {}, TKS = { t: {} }; const PARCHES = []; // a nivel de módulo: auditarDia() los usa
if (!process.env.SOLO_FUNCS) {
IDEAS = (await leer(id, "ideas.json")) || {}; TKS = (await leer(id, "tk.json")) || { t: {} };
/* ---------- Qué días auditar ---------- */
const aud = (await leer(id, "audit.json")) || { dias: {} };
const hoy = LP.artParts().fecha, ayer = new Date(Date.parse(hoy + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
let dias = String(process.env.DIAS || "auto").trim();
const rango = (a, b) => { const o = []; for (let t = Date.parse(a + "T12:00:00Z"); t <= Date.parse(b + "T12:00:00Z"); t += 864e5) o.push(new Date(t).toISOString().slice(0, 10)); return o; };
let lista;
if (dias === "todo") lista = rango(process.env.DESDE || "2026-11-25", ayer);
else if (dias === "auto") lista = rango(new Date(Date.parse(ayer + "T12:00:00Z") - 3 * 864e5).toISOString().slice(0, 10), ayer).filter(f => !aud.dias[f]);
else lista = dias.split(",").map(s => s.trim()).filter(Boolean);
console.log("Días a auditar:", lista.join(", ") || "ninguno");
let cambios = 0;
for (const f of lista) { try { const r = await auditar(f); if (r) { aud.dias[f] = r; cambios++; } } catch (e) { console.log(f, "error:", e.message); } }
if (PARCHES.length) { // las patas que la web no pudo cerrar (1º cuarto, días viejos, ajenos)
  const T = (await leer(id, "tk.json")) || { t: {} }; let n = 0;
  for (const x of PARCHES) { const t = T.t[x.id], p = t && t.patas[x.i]; if (!p || p.res || p.anul) continue; if (x.anul) { p.anul = 1; p.dnp = 1; } else { p.res = x.res; p.fin = x.fin; } t.mod = Date.now(); n++; }
  if (n) { T.ts = Date.now(); await escribir(id, { "tk.json": T }); console.log("🎟️ Tickets: cerré", n, "patas pendientes"); }
}
if (cambios) {
  const ks = Object.keys(aud.dias).sort(); while (ks.length > 90) delete aud.dias[ks.shift()];
  // ⚙️ Calibración: con 10+ días, por mercado con 60+ jugables: cuánto sale de verdad vs lo que prometía
  const acc = {}; Object.values(aud.dias).forEach(d => Object.entries(d.M || {}).forEach(([k, a]) => { const o = acc[k] = acc[k] || { n: 0, g: 0, sp: 0 }; o.n += a.n; o.g += a.g; o.sp += a.sp; }));
  aud.cal = {}; if (Object.keys(aud.dias).length >= 10) for (const [k, o] of Object.entries(acc)) if (o.n >= 60 && o.sp > 0) aud.cal[k] = +Math.max(.7, Math.min(1.15, o.g / o.sp)).toFixed(3);
  aud.ts = Date.now();
  await escribir(id, { "audit.json": aud });
  console.log("Guardado audit.json:", Object.keys(aud.dias).length, "días · calibración:", JSON.stringify(aud.cal));
}

try { await plantillas(false); } catch (e) { console.log("Planteles: " + e.message); }

}
