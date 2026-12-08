// Seguimiento en vivo de las patas registradas, con la API pública de ESPN (permite pedirla desde el navegador).
// ESPN tiene por jugador: remates, remates al arco, faltas cometidas y recibidas, atajadas y tarjetas.
// No tiene barridas (entradas) por jugador: esas patas quedan "sin dato en vivo".
(function () {
  const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
  const LIGAS = [
    [/champions league$|^champions league/, "uefa.champions"], [/europa league/, "uefa.europa"], [/conference league/, "uefa.europa.conf"],
    [/^premier league$/, "eng.1"], [/championship/, "eng.2"], [/league one/, "eng.3"], [/league two/, "eng.4"], [/fa cup/, "eng.fa"], [/efl cup|carabao/, "eng.league_cup"],
    [/laliga$|la liga$|primera division de espana|^laliga ea/, "esp.1"], [/laliga 2|la liga 2|segunda division/, "esp.2"], [/copa del rey/, "esp.copa_del_rey"],
    [/^serie a$/, "ita.1"], [/^serie b$/, "ita.2"], [/coppa italia/, "ita.coppa_italia"],
    [/^bundesliga$/, "ger.1"], [/2\. bundesliga/, "ger.2"], [/dfb pokal/, "ger.dfb_pokal"],
    [/^ligue 1/, "fra.1"], [/^ligue 2/, "fra.2"], [/eredivisie/, "ned.1"], [/eerste divisie/, "ned.2"],
    [/primeira liga|liga portugal$/, "por.1"], [/pro league|belgica/, "bel.1"], [/super lig|turquia/, "tur.1"],
    [/premiership|escocia/, "sco.1"], [/bundesliga de austria|austria/, "aut.1"], [/superliga de dinamarca|dinamarca/, "den.1"],
    [/saudi|saudita|arabia/, "ksa.1"], [/mls/, "usa.1"], [/liga mx/, "mex.1"], [/liga profesional|argentina/, "arg.1"],
    [/brasileirao|brasil/, "bra.1"], [/libertadores/, "conmebol.libertadores"], [/sudamericana/, "conmebol.sudamericana"],
    [/afc champions league elite/, "afc.champions"], [/peru/, "per.1"], [/egipto|egypt/, "egy.1"]
  ];
  const STAT = { remates: ["totalShots"], al_arco: ["shotsOnTarget"], recibidas: ["foulsSuffered"], faltas: ["foulsCommitted"], atajadas: ["saves"], tarjetas: ["yellowCards", "redCards"], entradas: null };
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[øØ]/g, "o").replace(/[æÆ]/g, "ae").replace(/[ßẞ]/g, "ss").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const RUIDO = new Set(["fc", "cf", "sc", "afc", "ssc", "kv", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "1", "1899", "04", "05", "calcio", "sporting"]);
  const tokens = s => norm(s).split(" ").filter(t => t.length > 1 && !RUIDO.has(t));
  const parecido = (a, b) => { const A = tokens(a), B = tokens(b); if (!A.length || !B.length) return 0; const co = A.filter(t => B.some(u => u === t || (t.length > 3 && u.startsWith(t)) || (u.length > 3 && t.startsWith(u)))).length; return co / Math.min(A.length, B.length); };
  const liga = n => { const x = norm(n); for (const [re, s] of LIGAS) if (re.test(x)) return s; return null; };
  const json = async u => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error("ESPN " + r.status); return r.json(); };

  const EV = {}; // mid → { slug, id } (o null si ESPN no lo tiene)
  async function buscarEvento(p) {
    if (p.mid in EV) return EV[p.mid];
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
    return (EV[p.mid] = mejor && mp >= 0.5 ? { slug, id: mejor.id } : null);
  }

  // p = { mid, liga, hora, eq: [local, visita] } → estado del partido y stats por jugador
  async function partido(p) {
    const ev = await buscarEvento(p); if (!ev) return { sin: 1 };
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
    return { est: st.type && st.type.state, fin: st.type && st.type.completed, reloj: st.displayClock || (st.type && st.type.shortDetail) || "", det: st.type && st.type.shortDetail, gl: h.score, gv: a.score, jug, cambios, ts: Date.now() };
  }

  function buscarJug(x, nombre) {
    const t = norm(nombre).split(" "), ult = t[t.length - 1];
    let c = x.jug.filter(j => j.t.join(" ") === t.join(" "));
    if (!c.length) c = x.jug.filter(j => j.t[j.t.length - 1] === ult && j.t[0][0] === t[0][0]);
    if (!c.length) c = x.jug.filter(j => j.t.includes(ult) && ult.length > 3);
    if (!c.length) c = x.jug.filter(j => t.filter(z => z.length > 3 && j.t.includes(z)).length >= 1);
    return c.length === 1 ? c[0] : null;
  }
  const valor = (j, s) => STAT[s].reduce((a, k) => a + (j.v[k] || 0), 0);

  // Una pata registrada { jug, s, L } contra el partido en vivo
  function pata(x, pt) {
    if (!x || x.sin) return { sin: "ESPN no tiene este partido" };
    if (!STAT[pt.s]) return { sin: "ESPN no da barridas por jugador en vivo" };
    const j = buscarJug(x, pt.jug); if (!j) return { sin: "no lo encuentro en la planilla de ESPN" };
    let val = valor(j, pt.s), rep = null;
    if (j.sale) { // Suplente+: cuenta lo que haga el que entró por él
      const c = x.cambios.find(c => c.sale === j.id), r = c && x.jug.find(z => z.id === c.entra);
      if (r) { rep = r.n; val += valor(r, pt.s); }
    }
    const nec = pt.s === "tarjetas" ? 1 : pt.L + 0.5;
    return { val, nec, ok: val >= nec, sale: j.sale, rep, noJuega: !j.tit && !j.entra && x.est !== "pre" };
  }

  window.VIVO = { partido, pata, liga };
})();
