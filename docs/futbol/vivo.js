// Seguimiento en vivo de las patas registradas, con la API pública de ESPN (permite pedirla desde el navegador).
// ESPN tiene por jugador: remates, remates al arco, faltas cometidas y recibidas, atajadas y tarjetas.
// No tiene barridas (entradas) por jugador: esas patas quedan "sin dato en vivo".
(function () {
  const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
  // Liga de LudoProps (id de FotMob) → código de ESPN. Con el id no hay forma de confundir la escocesa con la inglesa
  // Solo los ids ya confirmados en la app (ver SS_BASE en logic.js); el resto va por nombre
  const POR_ID = { 47: "eng.1", 48: "eng.2", 133: "eng.league_cup", 87: "esp.1", 55: "ita.1", 54: "ger.1", 53: "fra.1", 40: "bel.1", 71: "tur.1", 64: "sco.1", 42: "uefa.champions", 73: "uefa.europa", 536: "ksa.1" };
  // Sin id (tickets cargados a mano): por el nombre entero. Lo que no está acá queda sin liga: mejor eso que mirar otra
  const LIGAS = [
    [/\bsaudi\b|\bsaudita\b/, "ksa.1"],
    [/^(uefa )?champions league$/, "uefa.champions"], [/^(uefa )?europa league$/, "uefa.europa"], [/^(uefa )?(europa )?conference league$/, "uefa.europa.conf"], [/^afc champions league( elite)?$/, "afc.champions"], [/^afc champions league two$/, "afc.cup"],
    [/^premier league( de inglaterra)?$/, "eng.1"], [/^(efl |sky bet )?championship( de inglaterra)?$/, "eng.2"], [/^(efl |sky bet )?league one$/, "eng.3"], [/^(efl |sky bet )?league two$/, "eng.4"], [/^(vanarama )?national league$/, "eng.5"], [/^(emirates )?fa cup$/, "eng.fa"], [/^(efl|carabao|league) cup$|^efl cup|^carabao/, "eng.league_cup"],
    [/^la ?liga( ea sports)?$|^primera division de espana$/, "esp.1"], [/^la ?liga ?2$|^la ?liga hypermotion$|^segunda division$/, "esp.2"], [/^copa del rey$/, "esp.copa_del_rey"],
    [/^serie a( de italia| enilive)?$/, "ita.1"], [/^serie b( de italia)?$/, "ita.2"], [/^coppa italia$/, "ita.coppa_italia"], [/^supercopa? italiana$|^supercoppa italiana$/, "ita.super_cup"],
    [/^bundesliga$/, "ger.1"], [/^(2|2nd|segunda) bundesliga$/, "ger.2"], [/^dfb pokal$/, "ger.dfb_pokal"], [/^ligue 1( .*)?$/, "fra.1"], [/^ligue 2( .*)?$/, "fra.2"], [/^(vriendenloterij )?eredivisie$/, "ned.1"], [/^(keuken kampioen|eerste) divisie$/, "ned.2"],
    [/^(primeira liga|liga portugal)( betclic)?$/, "por.1"], [/^(jupiler pro league|belgian pro league|first division a|primera division de belgica)$/, "bel.1"], [/^(trendyol )?super lig$/, "tur.1"], [/^(scottish premiership|premiership)$/, "sco.1"], [/^scottish championship$/, "sco.2"],
    [/^(bundesliga de austria|austrian bundesliga)$/, "aut.1"], [/^(superliga de dinamarca|superligaen|danish superliga)$/, "den.1"], [/^(isuzu ute )?a ?league( men)?$/, "aus.1"], [/^(mls|major league soccer)$/, "usa.1"], [/^liga mx( .*)?$/, "mex.1"], [/^(liga profesional( argentina| de futbol)?|primera division de argentina)$/, "arg.1"],
    [/^(brasileirao|brasileirao serie a|serie a de brasil|serie a betano|brasileirao betano)$/, "bra.1"], [/^(copa |conmebol )?libertadores$/, "conmebol.libertadores"], [/^(copa |conmebol )?sudamericana$/, "conmebol.sudamericana"], [/^liga 1( de)? peru$/, "per.1"], [/^(premier league de egipto|egyptian premier league)$/, "egy.1"]
  ];
  const STAT = { remates: ["totalShots"], al_arco: ["shotsOnTarget"], recibidas: ["foulsSuffered"], faltas: ["foulsCommitted"], atajadas: ["saves"], tarjetas: ["yellowCards", "redCards"], entradas: null };
  const COMUN = window.COMUN || globalThis.COMUN;
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[øØ]/g, "o").replace(/ı/g, "i").replace(/[æÆ]/g, "ae").replace(/[ßẞ]/g, "ss").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  // Con el criterio común: City y United, los dos Sheffield o Real y Atlético no se parecen
  const parecido = (a, b) => COMUN.equipo(a, b) / 3;
  const mejorDe = (a, ...bs) => Math.max(...bs.filter(Boolean).map(b => parecido(a, b)), 0);
  const liga = (n, id) => { if (id != null && POR_ID[id]) return POR_ID[id]; const x = norm(n); for (const [re, s] of LIGAS) if (re.test(x)) return s; return null; };
  // fetch con tiempo límite (en iPhone un pedido colgado frenaba todo el seguimiento)
  const traer = (u, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, { cache: "no-store", signal: c.signal }).finally(() => clearTimeout(t)); };
  const json = async u => { const r = await traer(u + (u.includes("?") ? "&" : "?") + "_=" + Date.now()); if (!r.ok) throw new Error("ESPN " + r.status); return r.json(); };

  const EV = {}; // mid → { slug, id } (o null si ESPN no lo tiene)
  const EVno = {};
  async function buscarEvento(p) {
    if (p.mid in EV && (EV[p.mid] || Date.now() - (EVno[p.mid] || 0) < 5 * 60000)) return EV[p.mid]; // si no lo encontró, reintenta cada 5 min
    if (p.espn && p.slug) return (EV[p.mid] = { slug: p.slug, id: p.espn }); // ya sé cuál es (calendario de ESPN)
    const slug = liga(p.liga, p.ligaId); if (!slug) return (EV[p.mid] = null);
    const t = new Date(p.hora), dias = [...new Set([t.toISOString().slice(0, 10), new Date(t - 6 * 3600e3).toISOString().slice(0, 10)])];
    let mejor = null, mp = 0, dos = 0;
    for (const d of dias) {
      const evs = (await json(`${BASE}${slug}/scoreboard?dates=${d.replace(/-/g, "")}`).catch(() => ({}))).events || [];
      for (const ev of evs) {
        const c = ev.competitions && ev.competitions[0]; if (!c || Math.abs(new Date(ev.date) - t) > 3 * 3600e3) continue;
        const h = (c.competitors || []).find(x => x.homeAway === "home"), a = (c.competitors || []).find(x => x.homeAway === "away"); if (!h || !a) continue;
        const pt = Math.min(mejorDe(p.eq[0], h.team.displayName, h.team.shortDisplayName), mejorDe(p.eq[1], a.team.displayName, a.team.shortDisplayName));
        if (pt > mp) { mp = pt; mejor = ev; dos = 0; } else if (pt && pt === mp) dos = 1;
      }
    }
    const ok = mejor && mp > 0 && !dos; // dos partidos posibles: ninguno
    if (!ok) EVno[p.mid] = Date.now();
    return (EV[p.mid] = ok ? { slug, id: mejor.id } : null);
  }

  /* ----- Sofascore (barridas en vivo, y respaldo si ESPN no tiene el partido) ----- */
  const SOFA_HOSTS = ["https://api.sofascore.com/api/v1/", "https://www.sofascore.com/api/v1/"];
  const SF = {}; let sfLive = null, sfHost = null, sfMuerto = 0; const SF_ESPERA = 10 * 60000;
  const SSTAT = { remates: ["onTargetScoringAttempt", "shotOffTarget", "blockedScoringAttempt"], al_arco: ["onTargetScoringAttempt"], recibidas: ["wasFouled"], faltas: ["fouls"], entradas: ["totalTackle"], atajadas: ["saves"], tarjetas: null };
  async function sfJson(ruta) {
    if (Date.now() < sfMuerto) throw new Error("Sofascore no deja consultar desde la app"); // vuelvo a probar a los 10 minutos
    let err = null;
    for (const h of sfHost ? [sfHost] : SOFA_HOSTS) {
      try { const r = await traer(h + ruta, 6000); if (r.ok) { sfHost = h; return r.json(); } err = new Error("HTTP " + r.status); }
      catch (e) { err = new Error(e.message && /fetch|load|network/i.test(e.message) ? "bloqueado por el navegador" : e.message); }
    }
    if (err && /403|429|bloqueado/.test(err.message)) { sfMuerto = Date.now() + SF_ESPERA; sfHost = null; COMUN.anota("sofascore", err); }
    throw err;
  }
  async function sfEvento(p) {
    if (SF[p.mid]) return SF[p.mid];
    if (!sfLive || Date.now() - sfLive.t > 60000) sfLive = { t: Date.now(), l: sfJson("sport/football/events/live").then(j => j.events || []) };
    const evs = await sfLive.l, t = new Date(p.hora).getTime() / 1000;
    let mejor = null, mp = 0;
    for (const e of evs) {
      if (Math.abs((e.startTimestamp || 0) - t) > 3 * 3600) continue;
      const pt = Math.min(mejorDe(p.eq[0], e.homeTeam.name, e.homeTeam.shortName), mejorDe(p.eq[1], e.awayTeam.name, e.awayTeam.shortName));
      if (pt > mp) { mp = pt; mejor = e; }
    }
    if (!mejor || !mp) throw new Error("no encuentro el partido en Sofascore");
    return (SF[p.mid] = mejor.id);
  }
  async function sofa(p) {
    try {
      const id = await sfEvento(p);
      const [lu, inc, evj] = await Promise.all([sfJson(`event/${id}/lineups`), sfJson(`event/${id}/incidents`).catch(() => ({})), sfJson(`event/${id}`).catch(() => ({}))]);
      const jug = [];
      for (const lado of ["home", "away"]) for (const x of (lu[lado] && lu[lado].players) || []) {
        const st = x.statistics || {}, n = x.player && (x.player.name || x.player.shortName);
        jug.push({ eq: p.eq[lado === "home" ? 0 : 1], n, t: norm(n).split(" "), id: x.player && x.player.id, tit: !x.substitute, entra: !!(x.substitute && st.minutesPlayed), sale: false, v: st });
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
    for (const r of s.rosters || []) for (const x of r.roster || []) { const eqN = r.team && (r.team.displayName || r.team.name);
      const v = {}; for (const k of x.stats || []) v[k.name] = +k.value || 0;
      jug.push({ eq: eqN, n: x.athlete && (x.athlete.displayName || x.athlete.fullName), t: norm(x.athlete && (x.athlete.displayName || x.athlete.fullName)).split(" "), id: x.athlete && x.athlete.id, tit: !!x.starter, sale: !!x.subbedOut, entra: !!x.subbedIn, v });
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

  // El jugador de la planilla. "Bruno Guimarães" no sirve por "Bruno Fernandes": si no está seguro, null ("no lo encuentro")
  function buscarJug(x, nombre, eq) {
    const conEq = eq && x.jug.some(j => j.eq);
    return COMUN.elegir(nombre, x.jug, { eq: conEq ? eq : null, de: conEq ? (j, e) => COMUN.equipo(j.eq, e) > 0 : null });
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
    const j = buscarJug(fuente, pt.jug, pt.eq);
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

  /* ----- bet365 en vivo (MoviOdds), a través del programa de Cloudflare: remates y arcos por jugador con segundos de atraso y la cuota de cada línea -----
     ESPN sigue siendo la base (titulares, cambios, faltas, atajadas); esto adelanta los remates. Si no contesta, todo sigue como antes. */
  const MV_URL = "https://campers-props.28jhoanleon.workers.dev/vivo", MV = { t: 0, ix: [], ixT: 0, d: {}, pausa: 0, hu: null, de: {} };
  async function mvPedir(f) {
    if (!MV.hu) { let k = null; try { k = JSON.parse(localStorage.getItem("fb_llave")) } catch (e) { COMUN.anota("llave en vivo", e) } if (!k || !globalThis.crypto || !crypto.subtle) return null;
      MV.hu = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("vivo-v1:" + k)))].map(b => b.toString(16).padStart(2, "0")).join(""); }
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000), r = await fetch(MV_URL + (f ? "?f=" + f : ""), { cache: "no-store", headers: { "X-App": MV.hu }, signal: c.signal }).finally(() => clearTimeout(t));
    if (!r.ok) throw new Error("en vivo " + r.status); const j = await r.json(); if (j.apagado) { MV.pausa = Date.now() + 36e5; return null } return j.l || [];
  }
  // infos = lo que devuelve infoP de cada partido en juego. Devuelve los mid con datos nuevos
  async function rapido(infos) {
    if (Date.now() < MV.pausa || !infos.length) return [];
    try {
      if (Date.now() - MV.ixT > 60000) { const l = await mvPedir(); if (!l) return []; MV.ix = l; MV.ixT = Date.now(); MV.de = {} }
      for (const i of infos) if (!(i.mid in MV.de) && i.eq && i.eq.length === 2) { const c = MV.ix.filter(x => COMUN.equipo(x.h, i.eq[0]) > 0 && COMUN.equipo(x.a, i.eq[1]) > 0 && (!x.k || Math.abs(Date.parse(x.k) - Date.parse(i.hora)) < 3 * 3600e3)); MV.de[i.mid] = c.length === 1 ? c[0].id : null }
      const ids = [...new Set(infos.map(i => MV.de[i.mid]).filter(Boolean))]; if (!ids.length) return [];
      const l = await mvPedir(ids.join(",")); if (!l) return []; MV.t = Date.now(); const nuevos = [];
      for (const i of infos) { const d = l.find(x => x.id === MV.de[i.mid]); if (!d) continue; const a = MV.d[i.mid]; if (!a || a.u !== d.u || JSON.stringify(a.j) !== JSON.stringify(d.j)) nuevos.push(i.mid); d.t = Date.now(); MV.d[i.mid] = d }
      return nuevos;
    } catch (e) { MV.pausa = Date.now() + 30000; COMUN.anota("bet365 en vivo", e); return [] }
  }
  // Suma lo de bet365 a la planilla de ESPN: vale el mayor de los dos
  function unir(x, mid) {
    const d = MV.d[mid]; if (!x || x.sin || x.est !== "in" || !d || Date.now() - d.t > 40000) return x;
    for (const [n, sh, ar] of d.j) { if (!sh) continue; const j = COMUN.elegir(n, x.jug); if (!j) continue; if (sh > (+j.v.totalShots || 0)) j.v.totalShots = sh; if (ar > (+j.v.shotsOnTarget || 0)) j.v.shotsOnTarget = ar }
    const g = /^(\d+)-(\d+)$/.exec(d.sc || ""); if (g) { x.gl = g[1]; x.gv = g[2] }
    if (d.m && /^(first|second)_half$/.test(d.fa)) { x.reloj = d.m + "'"; x.et = 0; x.det = "" } x.mv = d; return x;
  }
  // Chance de la pata según la cuota en vivo de bet365 (sin su ganancia). null si no la publica, si está suspendida o es vieja
  function mercado(x, pt, v) {
    const d = x && x.mv; if (!d || v.ok || v.sale || Date.now() - d.t > 25000 || !(pt.s === "remates" || pt.s === "al_arco")) return null;
    const k = pt.s === "al_arco" ? "a|" : "r|", L = Object.keys(d.q).filter(z => z.startsWith(k)).map(z => ({ n: z.slice(2), q: d.q[z] })), j = COMUN.elegir(pt.jug, L), o = j && j.q[v.nec]; return o ? Math.min(.98, Math.pow(1 / o, 1.08)) : null;
  }

  // Barridas: solo las da Sofascore. sinVivo dice, antes de apostar, si hoy se van a poder seguir
  const sinVivo = s => STAT[s] === null ? Date.now() < sfMuerto ? "no" : "quizas" : "";
  window.VIVO = { partido: async p => unir(await partido(p), p.mid), pata, liga, buscarJug, sinVivo, rapido, unir, mercado, rapidoOk: () => Date.now() - MV.t < 20000 };
})();
