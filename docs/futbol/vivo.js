// Seguimiento en vivo de las patas registradas, con la API pública de ESPN (permite pedirla desde el navegador).
// ESPN tiene por jugador: remates, remates al arco, faltas cometidas y recibidas, atajadas y tarjetas.
// No tiene barridas (entradas) por jugador: esas patas quedan "sin dato en vivo".
(function () {
  const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
  const LIGAS = [
    [/saudi|saudita|arabia/, "ksa.1"], // primero: "Saudi Pro League" si no cae en "pro league" (Bélgica)
    [/champions league$|^champions league/, "uefa.champions"], [/europa league/, "uefa.europa"], [/conference league/, "uefa.europa.conf"],
    [/^premier league$/, "eng.1"], [/championship/, "eng.2"], [/league one/, "eng.3"], [/league two/, "eng.4"], [/fa cup/, "eng.fa"], [/efl cup|carabao/, "eng.league_cup"],
    [/laliga$|la liga$|primera division de espana|^laliga ea/, "esp.1"], [/laliga 2|la liga 2|segunda division/, "esp.2"], [/copa del rey/, "esp.copa_del_rey"],
    [/^serie a$/, "ita.1"], [/^serie b$/, "ita.2"], [/coppa italia/, "ita.coppa_italia"],
    [/^bundesliga$/, "ger.1"], [/2\. bundesliga/, "ger.2"], [/dfb pokal/, "ger.dfb_pokal"],
    [/^ligue 1/, "fra.1"], [/^ligue 2/, "fra.2"], [/eredivisie/, "ned.1"], [/eerste divisie/, "ned.2"],
    [/primeira liga|liga portugal$/, "por.1"], [/pro league|belgica/, "bel.1"], [/super lig|turquia/, "tur.1"],
    [/premiership|escocia/, "sco.1"], [/bundesliga de austria|austria/, "aut.1"], [/superliga de dinamarca|dinamarca/, "den.1"],
    [/mls/, "usa.1"], [/liga mx/, "mex.1"], [/liga profesional|argentina/, "arg.1"],
    [/brasileirao|brasil/, "bra.1"], [/libertadores/, "conmebol.libertadores"], [/sudamericana/, "conmebol.sudamericana"],
    [/afc champions league elite/, "afc.champions"], [/peru/, "per.1"], [/egipto|egypt/, "egy.1"]
  ];
  const STAT = { remates: ["totalShots"], al_arco: ["shotsOnTarget"], recibidas: ["foulsSuffered"], faltas: ["foulsCommitted"], atajadas: ["saves"], tarjetas: ["yellowCards", "redCards"], entradas: null };
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[øØ]/g, "o").replace(/ı/g, "i").replace(/[æÆ]/g, "ae").replace(/[ßẞ]/g, "ss").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const RUIDO = new Set(["fc", "cf", "sc", "afc", "ssc", "kv", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "1", "1899", "04", "05", "calcio", "sporting"]);
  const tokens = s => norm(s).split(" ").filter(t => t.length > 1 && !RUIDO.has(t));
  const parecido = (a, b) => { const A = tokens(a), B = tokens(b); if (!A.length || !B.length) return 0; const co = A.filter(t => B.some(u => u === t || (t.length > 3 && u.startsWith(t)) || (u.length > 3 && t.startsWith(u)))).length; return co / Math.min(A.length, B.length); };
  const liga = n => { const x = norm(n); for (const [re, s] of LIGAS) if (re.test(x)) return s; return null; };
  // fetch con tiempo límite (en iPhone un pedido colgado frenaba todo el seguimiento)
  const traer = (u, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, { cache: "no-store", signal: c.signal }).finally(() => clearTimeout(t)); };
  const json = async u => { const r = await traer(u + (u.includes("?") ? "&" : "?") + "_=" + Date.now()); if (!r.ok) throw new Error("ESPN " + r.status); return r.json(); };

  const EV = {}; // mid → { slug, id } (o null si ESPN no lo tiene)
  const EVno = {};
  async function buscarEvento(p) {
    if (p.mid in EV && (EV[p.mid] || Date.now() - (EVno[p.mid] || 0) < 5 * 60000)) return EV[p.mid]; // si no lo encontró, reintenta cada 5 min
    if (p.espn && p.slug) return (EV[p.mid] = { slug: p.slug, id: p.espn }); // ya sé cuál es (calendario de ESPN)
    const slug = liga(p.liga); if (!slug) return (EV[p.mid] = null);
    const t = new Date(p.hora), dias = [...new Set([t.toISOString().slice(0, 10), new Date(t - 6 * 3600e3).toISOString().slice(0, 10)])];
    let mejor = null, mp = 0;
    for (const d of dias) {
      const evs = (await json(`${BASE}${slug}/scoreboard?dates=${d.replace(/-/g, "")}`).catch(() => ({}))).events || [];
      for (const ev of evs) {
        const c = ev.competitions && ev.competitions[0]; if (!c || Math.abs(new Date(ev.date) - t) > 3 * 3600e3) continue;
        const h = (c.competitors || []).find(x => x.homeAway === "home"), a = (c.competitors || []).find(x => x.homeAway === "away"); if (!h || !a) continue;
        const pt = Math.min(parecido(p.eq[0], h.team.displayName + " " + (h.team.shortDisplayName || "")), parecido(p.eq[1], a.team.displayName + " " + (a.team.shortDisplayName || "")));
        if (pt > mp) { mp = pt; mejor = ev; }
      }
    }
    if (!(mejor && mp >= 0.5)) EVno[p.mid] = Date.now();
    return (EV[p.mid] = mejor && mp >= 0.5 ? { slug, id: mejor.id } : null);
  }

  /* ----- Sofascore (barridas en vivo, y respaldo si ESPN no tiene el partido) ----- */
  const SOFA_HOSTS = ["https://api.sofascore.com/api/v1/", "https://www.sofascore.com/api/v1/"];
  const SF = {}; let sfLive = null, sfHost = null, sfMuerto = null;
  const SSTAT = { remates: ["onTargetScoringAttempt", "shotOffTarget", "blockedScoringAttempt"], al_arco: ["onTargetScoringAttempt"], recibidas: ["wasFouled"], faltas: ["fouls"], entradas: ["totalTackle"], atajadas: ["saves"], tarjetas: null };
  async function sfJson(ruta) {
    if (sfMuerto) throw new Error(sfMuerto);
    let err = null;
    for (const h of sfHost ? [sfHost] : SOFA_HOSTS) {
      try { const r = await traer(h + ruta, 6000); if (r.ok) { sfHost = h; return r.json(); } err = new Error("HTTP " + r.status); }
      catch (e) { err = new Error(e.message && /fetch|load|network/i.test(e.message) ? "bloqueado por el navegador" : e.message); }
    }
    if (err && /403|bloqueado/.test(err.message)) sfMuerto = "Sofascore no deja consultar desde la app";
    throw err;
  }
  async function sfEvento(p) {
    if (SF[p.mid]) return SF[p.mid];
    if (!sfLive || Date.now() - sfLive.t > 60000) sfLive = { t: Date.now(), l: sfJson("sport/football/events/live").then(j => j.events || []) };
    const evs = await sfLive.l, t = new Date(p.hora).getTime() / 1000;
    let mejor = null, mp = 0;
    for (const e of evs) {
      if (Math.abs((e.startTimestamp || 0) - t) > 3 * 3600) continue;
      const pt = Math.min(parecido(p.eq[0], (e.homeTeam.name || "") + " " + (e.homeTeam.shortName || "")), parecido(p.eq[1], (e.awayTeam.name || "") + " " + (e.awayTeam.shortName || "")));
      if (pt > mp) { mp = pt; mejor = e; }
    }
    if (!mejor || mp < 0.5) throw new Error("no encuentro el partido en Sofascore");
    return (SF[p.mid] = mejor.id);
  }
  async function sofa(p) {
    try {
      const id = await sfEvento(p);
      const [lu, inc, evj] = await Promise.all([sfJson(`event/${id}/lineups`), sfJson(`event/${id}/incidents`).catch(() => ({})), sfJson(`event/${id}`).catch(() => ({}))]);
      const jug = [];
      for (const lado of ["home", "away"]) for (const x of (lu[lado] && lu[lado].players) || []) {
        const st = x.statistics || {}, n = x.player && (x.player.name || x.player.shortName);
        jug.push({ n, t: norm(n).split(" "), id: x.player && x.player.id, tit: !x.substitute, entra: !!(x.substitute && st.minutesPlayed), sale: false, v: st });
      }
      const cambios = [];
      for (const k of inc.incidents || []) if (k.incidentType === "substitution" && k.playerIn && k.playerOut) { cambios.push({ entra: k.playerIn.id, sale: k.playerOut.id }); const o = jug.find(j => j.id === k.playerOut.id); if (o) o.sale = true; }
      const e = evj.event || {}, ty = e.status && e.status.type, desc = (e.status && e.status.description) || "";
      const est = ty === "finished" ? "post" : ty === "notstarted" ? "pre" : "in";
      let reloj = /half ?time/i.test(desc) ? "Entretiempo" : "";
      if (!reloj && est === "in" && e.time && e.time.currentPeriodStartTimestamp) { const m = Math.floor((Date.now() / 1000 - e.time.currentPeriodStartTimestamp) / 60) + (/2nd/i.test(desc) ? 46 : 1); reloj = Math.min(m, /2nd/i.test(desc) ? 90 : 45) + "'" + (m > (/2nd/i.test(desc) ? 90 : 45) ? "+" : ""); }
      return { ok: 1, jug, cambios, est, reloj, gl: e.homeScore && e.homeScore.current, gv: e.awayScore && e.awayScore.current };
    } catch (e) { return { err: e.message || String(e) }; }
  }

  // p = { mid, liga, hora, eq: [local, visita], sofa } → estado del partido y stats por jugador
  async function partido(p) {
    const ev = await buscarEvento(p).catch(() => null);
    const sf = p.sofa || !ev ? sofa(p) : null;
    if (!ev) { const x = await sf; return x.ok ? { est: x.est || "in", fin: x.est === "post", reloj: x.reloj || "", gl: x.gl ?? "", gv: x.gv ?? "", jug: [], cambios: [], ts: Date.now(), sf: x, soloSofa: 1 } : { sin: 1, sf: x }; }
    const s = await json(`${BASE}${ev.slug}/summary?event=${ev.id}`);
    const comp = s.header && s.header.competitions && s.header.competitions[0] || {}, st = comp.status || {};
    const cs = comp.competitors || [], h = cs.find(c => c.homeAway === "home") || cs[0] || {}, a = cs.find(c => c.homeAway === "away") || cs[1] || {};
    const jug = [];
    for (const r of s.rosters || []) for (const x of r.roster || []) {
      const v = {}; for (const k of x.stats || []) v[k.name] = +k.value || 0;
      jug.push({ n: x.athlete && (x.athlete.displayName || x.athlete.fullName), t: norm(x.athlete && (x.athlete.displayName || x.athlete.fullName)).split(" "), id: x.athlete && x.athlete.id, tit: !!x.starter, sale: !!x.subbedOut, entra: !!x.subbedIn, v });
    }
    // Cambios (para Suplente+): quién entró por quién
    const cambios = [];
    for (const k of s.keyEvents || []) {
      if (!/substitution/i.test((k.type && k.type.type) || (k.type && k.type.text) || "")) continue;
      const ps = (k.participants || []).map(z => z.athlete && z.athlete.id);
      if (ps.length >= 2) cambios.push({ entra: ps[0], sale: ps[1], min: k.clock && k.clock.displayValue });
    }
    if (st.type && st.type.state === "in") delRelato(jug, s.commentary || []);
    return { est: st.type && st.type.state, fin: st.type && st.type.completed, reloj: entre(st) ? "Entretiempo" : st.displayClock || (st.type && st.type.shortDetail) || "", et: entre(st) ? 1 : 0, det: st.type && st.type.shortDetail, gl: h.score, gv: a.score, jug, cambios, ts: Date.now(), sf: sf ? await sf : null };
  }

  // El relato de ESPN trae algunas jugadas (sobre todo faltas) antes de sumarlas en la planilla: mientras se juega vale el mayor de los dos
  const RELATO = [[/^Attempt saved\. (.+?) \(/, ["totalShots", "shotsOnTarget"]], [/^Goal! .*?\d\. (.+?) \(/, ["totalShots", "shotsOnTarget"]], [/^Attempt (?:missed|blocked)\. (.+?) \(/, ["totalShots"]],
    [/^(.+?) \([^)]*\) hits the (?:bar|left post|right post|post|woodwork)/, ["totalShots"]], [/^Foul by (.+?) \(/, ["foulsCommitted"]], [/^(.+?) \([^)]*\) wins a free kick/, ["foulsSuffered"]], [/^(.+?) \([^)]*\) is shown the yellow card/, ["yellowCards"]], [/^(.+?) \([^)]*\) is shown the red card/, ["redCards"]]];
  const ATAJA = /^Attempt saved\. .+? \([^)]*\) .* is saved.*? by (.+?) \(/;
  function delRelato(jug, C) {
    const n = {}, visto = new Set();
    for (const c of C) { const t = String(c.text || ""), k = (c.play && c.play.id) || ((c.time && c.time.displayValue) + t); if (visto.has(k)) continue; visto.add(k);
      const g = t.match(ATAJA); if (g) { const q = norm(g[1]); n[q] = n[q] || {}; n[q].saves = (n[q].saves || 0) + 1 }
      for (const [re, ks] of RELATO) { const m = t.match(re); if (!m) continue; const q = norm(m[1]); n[q] = n[q] || {}; for (const z of ks) n[q][z] = (n[q][z] || 0) + 1; break } }
    for (const j of jug) { const x = n[j.t.join(" ")]; if (x) for (const z in x) if (x[z] > (+j.v[z] || 0)) j.v[z] = x[z] }
  }

  function buscarJug(x, nombre) {
    const t = norm(nombre).split(" "), ult = t[t.length - 1];
    let c = x.jug.filter(j => j.t.join(" ") === t.join(" "));
    if (!c.length) c = x.jug.filter(j => j.t[j.t.length - 1] === ult && j.t[0][0] === t[0][0]);
    if (!c.length) c = x.jug.filter(j => j.t.includes(ult) && ult.length > 3);
    if (!c.length) c = x.jug.filter(j => t.filter(z => z.length > 3 && j.t.includes(z)).length >= 1);
    return c.length === 1 ? c[0] : null;
  }
  
  // Una pata registrada { jug, s, L } contra el partido en vivo
  // Entretiempo: ESPN deja el reloj clavado en "45'+5'" y lo dice en el estado (STATUS_HALFTIME / "HT")
  const entre = st => !!st && !!st.type && (/HALFTIME/i.test(st.type.name || "") || /^(HT|Halftime|Entretiempo)$/i.test(st.type.shortDetail || "") || /half ?time/i.test(st.type.description || ""));
  function pata(x, pt) {
    if (!x) return { sin: "sin datos" };
    const usaSofa = !STAT[pt.s] || x.soloSofa || x.sin;
    let fuente = x, MAP = STAT, src = "ESPN";
    const nec = pt.s === "tarjetas" ? 1 : pt.L + 0.5;
    const manual = why => pt.man != null ? { val: pt.man, nec, ok: pt.man >= nec, src: "manual", man: 1, why } : { sin: why, man: 1, nec };
    if (usaSofa) {
      if (!x.sf) return manual("sin dato en vivo");
      if (x.sf.err) return manual("sin dato en vivo de barridas");
      if (!SSTAT[pt.s]) return { sin: "Sofascore no da tarjetas por jugador" };
      fuente = x.sf; MAP = SSTAT; src = "Sofascore";
    }
    const val0 = j => MAP[pt.s].reduce((a, k) => a + (+j.v[k] || 0), 0);
    const j = buscarJug(fuente, pt.jug);
    if (!j) {
      // Ni parecido con nadie de los convocados (titulares y suplentes de los dos equipos): no está en el partido → se anula
      const t = norm(pt.jug).split(" ").filter(z => z.length > 3);
      const algo = fuente.jug.some(z => t.some(w => z.t.some(u => u === w || (u.length > 3 && (u.startsWith(w) || w.startsWith(u))))));
      if (x.est !== "pre" && fuente.jug.length >= 30 && t.length && !algo) return { val: 0, nec, ok: false, noJuega: 1, fuera: 1, src };
      return manual("no lo encuentro en la planilla de " + src);
    }
    const propio = val0(j); let val = propio, rep = null; // propio: lo que hizo el titular antes de salir
    // Sin Suplente+ (ligas donde bet365 no lo da): cuenta solo lo del jugador. Si no fue titular se anula (igual que con S+);
    // si lo cambian antes de llegar a la línea, la pata está perdida
    if (pt.ss) return { val, nec, ok: val >= nec, sale: j.sale, perdida: !!j.sale && val < nec, noJuega: !j.tit && x.est !== "pre", src };
    if (j.sale) { // Suplente+: cuenta lo que haga el que entró por él
      const c = fuente.cambios.find(c => c.sale === j.id), r = c && fuente.jug.find(z => z.id === c.entra);
      if (r) { rep = r.n; val += val0(r); }
    }
    return { val, nec, ok: val >= nec, sale: j.sale, rep, propio, noJuega: !j.tit && x.est !== "pre", src };
  }

  window.VIVO = { partido, pata, liga };
})();
