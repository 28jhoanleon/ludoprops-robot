// ⚠️ Minutos y lesiones con ESPN (API pública): detecta quién vuelve de lesión o juega con minutos recortados.
// Para cada jugador devuelve { m3, ms, aus, vu, ult }:
//   m3 = promedio de minutos de sus últimos 3 partidos jugados
//   ms = promedio de minutos de la temporada
//   aus = partidos seguidos que se perdió antes de volver (o que se viene perdiendo)
//   vu = partidos jugados desde que volvió (0 = hoy sería su vuelta)
//   ult = cuántos de los últimos 10 partidos del equipo jugó
const ESPN = { GSW: "gs", NOP: "no", NYK: "ny", SAS: "sa", UTA: "utah", WAS: "wsh" };
const esp = t => (ESPN[t] || t || "").toLowerCase();
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
const B = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
async function js(u) { for (let i = 0; i < 2; i++) { try { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0" } }); if (r.ok) return await r.json(); } catch (e) { } } return null; }
async function lotes(arr, n, fn) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(...await Promise.all(arr.slice(i, i + n).map(fn))); return out; }
const mins = v => { const m = String(v || "").match(/^(\d+)/); return m ? +m[1] : 0; };

function mismo(a, b) {
  a = norm(a); b = norm(b); if (!a || !b) return false; if (a == b) return true;
  const A = a.split(" "), Bb = b.split(" ");
  return A[A.length - 1] == Bb[Bb.length - 1] && A[0][0] == Bb[0][0];
}

/* Partidos del equipo ya terminados, del más viejo al más nuevo (fase regular + copa) */
async function calendario(tri) {
  const j = await js(`${B}/teams/${esp(tri)}/schedule`); if (!j) return [];
  return (j.events || []).filter(e => e.competitions && e.competitions[0] && /final/i.test(((e.competitions[0].status || {}).type || {}).name || ""))
    .map(e => ({ id: String(e.id), d: e.date })).sort((a, b) => a.d < b.d ? -1 : 1);
}

/* Minutos por partido de un jugador en la temporada */
async function gamelog(aid) {
  const j = await js(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${aid}/gamelog`); if (!j) return null;
  const iM = (j.labels || []).indexOf("MIN"), out = {};
  const ver = cs => (cs || []).forEach(c => { (c.events || []).forEach(ev => { if (ev && ev.eventId && ev.stats) out[String(ev.eventId)] = mins(ev.stats[iM < 0 ? 0 : iM]); }); ver(c.categories); });
  (j.seasonTypes || []).forEach(st => ver(st.categories));
  return out;
}

export async function minutos(lineas, log = console.log) {
  const porEq = {};
  lineas.forEach(p => { if (p && p.eq && p.n) (porEq[p.eq] = porEq[p.eq] || new Set()).add(p.n); });
  const eqs = Object.keys(porEq), res = {};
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
    });
  });
  log("Minutos ESPN: " + Object.keys(res).length + " jugadores de " + eqs.length + " equipos");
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
