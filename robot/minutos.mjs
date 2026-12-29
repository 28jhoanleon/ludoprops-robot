// ⚠️ Minutos y lesiones con ESPN (API pública): detecta quién vuelve de lesión o juega con minutos recortados.
// Para cada jugador devuelve { m3, ms, aus, vu, ult }:
//   m3 = promedio de minutos de sus últimos 3 partidos jugados
//   ms = promedio de minutos de la temporada
//   aus = partidos seguidos que se perdió antes de volver (o que se viene perdiendo)
//   vu = partidos jugados desde que volvió (0 = hoy sería su vuelta)
//   ult = cuántos de los últimos 10 partidos del equipo jugó
const ESPN = { GSW: "gs", NOP: "no", NYK: "ny", SAS: "sa", UTA: "utah", WAS: "wsh" };
export const esp = t => (ESPN[t] || t || "").toLowerCase();
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
export const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
export async function js(u) { for (let i = 0; i < 2; i++) { try { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0" } }); if (r.ok) return await r.json(); } catch (e) { console.log("js:", e && e.message) } } return null; }
export async function lotes(arr, n, fn) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(...await Promise.all(arr.slice(i, i + n).map(fn))); return out; }
const mins = v => { const m = String(v || "").match(/^(\d+)/); return m ? +m[1] : 0; };

export function mismo(a, b) {
  a = norm(a); b = norm(b); if (!a || !b) return false; if (a == b) return true;
  const A = a.split(" "), Bb = b.split(" ");
  return A[A.length - 1] == Bb[Bb.length - 1] && A[0][0] == Bb[0][0];
}

/* Partidos del equipo ya terminados, del más viejo al más nuevo (fase regular + copa) */
export async function calendario(tri) {
  const j = await js(`${B}/teams/${esp(tri)}/schedule`); if (!j) return [];
  return (j.events || []).filter(e => e.competitions && e.competitions[0] && /final/i.test(((e.competitions[0].status || {}).type || {}).name || ""))
    .map(e => ({ id: String(e.id), d: e.date })).sort((a, b) => a.d < b.d ? -1 : 1);
}

/* Partido por partido de un jugador en la temporada: minutos (gl[ev]) y stats (ST[aid][ev]) */
const ST = {};
async function gamelog(aid) {
  const j = await js(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${aid}/gamelog`); if (!j) return null;
  const Lb = j.labels || [], ix = k => Lb.indexOf(k), iM = ix("MIN"), out = {}, st = ST[aid] = {};
  const ver = cs => (cs || []).forEach(c => { (c.events || []).forEach(ev => { if (!ev || !ev.eventId || !ev.stats) return; const S = ev.stats, e = String(ev.eventId);
    out[e] = mins(S[iM < 0 ? 0 : iM]); st[e] = { min: out[e], pts: +S[ix("PTS")] || 0, reb: +S[ix("REB")] || 0, ast: +S[ix("AST")] || 0, fg3m: +(String(S[ix("3PT")] || "0").split("-")[0]) || 0 }; }); ver(c.categories); });
  (j.seasonTypes || []).forEach(st => ver(st.categories));
  return out;
}

export async function minutos(lineas, log = console.log, fuera = []) { // fuera: los que las noticias dan afuera hoy, aunque ESPN todavía no lo diga
  const porEq = {};
  lineas.forEach(p => { if (p && p.eq && p.n) (porEq[p.eq] = porEq[p.eq] || new Set()).add(p.n); });
  const eqs = Object.keys(porEq), res = {}, EQ = {}, SX = {};
  await lotes(eqs, 6, async tri => {
    const [ro, cal] = await Promise.all([js(`${B}/teams/${esp(tri)}/roster`), calendario(tri)]);
    if (!ro || !cal.length) { log("⚠️ ESPN sin plantel/calendario de " + tri); return; }
    const ath = (ro.athletes || []).flatMap(a => a.items ? a.items : [a]).map(a => ({ id: a.id, n: a.displayName || a.fullName }));
    const ult10 = cal.slice(-10);
    await lotes([...porEq[tri]], 5, async n => {
      const a = ath.find(x => mismo(x.n, n)); if (!a) return;
      const gl = await gamelog(a.id); if (!gl) return;
      const jugados = cal.filter(g => gl[g.id] > 0).map(g => gl[g.id]);
      if (!jugados.length) { res[n] = { m3: 0, ms: 0, aus: ult10.length, vu: 0, ult: 0 }; return; }
      const ms = Math.round(jugados.reduce((s, x) => s + x, 0) / jugados.length), u3 = jugados.slice(-3), m3 = Math.round(u3.reduce((s, x) => s + x, 0) / u3.length);
      // Racha de ausencias: recorre los últimos 10 del equipo de atrás para adelante
      const marca = ult10.map(g => gl[g.id] > 0);
      let i = marca.length - 1, vu = 0, aus = 0;
      while (i >= 0 && marca[i]) { vu++; i--; }
      while (i >= 0 && !marca[i]) { aus++; i--; }
      res[n] = { m3, ms, aus, vu, ult: marca.filter(Boolean).length };
      (EQ[tri] = EQ[tri] || { cal, ath, gl: {} }).gl[n] = { id: a.id, gl };
    });
    EQ[tri] = EQ[tri] || { cal, ath, gl: {} };
  });
  /* 🔼 Bajas: si falta un jugador importante, cómo rinden sus compañeros en los partidos SIN él (como "Compañeros" de LudoProps) */
  try {
    const inj = await js(`${B}/injuries`), outs = {};
    for (const t of (inj && inj.injuries) || []) for (const x of t.injuries || []) {
      if (!/^out$/i.test(x.status || "")) continue; const nm = x.athlete && x.athlete.displayName; if (!nm) continue;
      const tri = Object.keys(EQ).find(k => EQ[k].ath.some(a => mismo(a.n, nm))); if (tri) (outs[tri] = outs[tri] || []).push(nm); }
    for (const nm of fuera) { const tri = Object.keys(EQ).find(k => EQ[k].ath.some(a => mismo(a.n, nm))); if (tri && !(outs[tri] || []).some(x => mismo(x, nm))) (outs[tri] = outs[tri] || []).push(nm); }
    for (const [tri, lista] of Object.entries(outs)) {
      const E = EQ[tri], ult15 = E.cal.slice(-15); let mejor = null;
      for (const nm of lista) { const a = E.ath.find(x => mismo(x.n, nm)); if (!a) continue; const gl = await gamelog(a.id); if (!gl) continue;
        const jug = ult15.filter(g => gl[g.id] > 0), ms = jug.length ? jug.reduce((s, g) => s + gl[g.id], 0) / jug.length : 0;
        if (jug.length >= 4 && ms >= 24 && (!mejor || ms > mejor.ms)) mejor = { n: a.n, gl, ms: Math.round(ms) }; }
      if (!mejor) continue;
      for (const [yn, Y] of Object.entries(E.gl)) { if (mismo(yn, mejor.n)) continue; const S = ST[Y.id] || {};
        const sin = E.cal.filter(g => !(mejor.gl[g.id] > 0) && Y.gl[g.id] > 0).slice(-15), con = E.cal.filter(g => mejor.gl[g.id] > 0 && Y.gl[g.id] > 0).slice(-20);
        if (sin.length < 3 || con.length < 3) continue;
        const arr = (G, k) => G.map(g => (S[g.id] || {})[k] ?? 0), prom = a => +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(1);
        SX[yn] = { x: mejor.n, xm: mejor.ms, n: sin.length, cm: prom(arr(con, "min")), sm: prom(arr(sin, "min")), pts: arr(sin, "pts"), reb: arr(sin, "reb"), ast: arr(sin, "ast"), fg3m: arr(sin, "fg3m"),
          c: { pts: prom(arr(con, "pts")), reb: prom(arr(con, "reb")), ast: prom(arr(con, "ast")), fg3m: prom(arr(con, "fg3m")) } }; }
      log("🔼 Baja " + tri + ": " + mejor.n + " (" + mejor.ms + " min) → " + Object.entries(SX).filter(([k, v]) => v.x === mejor.n).map(([k, v]) => k + " " + v.cm + "→" + v.sm + " min").join(", "));
    }
  } catch (e) { log("Bajas: " + e.message); }
  log("Minutos ESPN: " + Object.keys(res).length + " jugadores de " + eqs.length + " equipos · bajas con efecto en " + Object.keys(SX).length);
  Object.defineProperty(res, "__sx", { value: SX, enumerable: false });
  return res;
}

/* Prueba suelta: node robot/minutos.mjs IND:Andrew Nembhard,NOP:Zion Williamson */
if (process.argv[1] && process.argv[1].endsWith("minutos.mjs")) {
  const arg = process.argv[2] && process.argv[2].trim() || "IND:Andrew Nembhard,NOP:Zion Williamson,NOP:Saddiq Bey,HOU:Alperen Sengun";
  const L = arg.split(",").map(s => { const [eq, n] = s.split(":"); return { eq, n }; });
  const t0 = Date.now(), r = await minutos(L);
  for (const [n, v] of Object.entries(r)) console.log(n, JSON.stringify(v));
  console.log("tardó", Math.round((Date.now() - t0) / 1000), "s");
}
