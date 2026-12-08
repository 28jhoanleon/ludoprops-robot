// Alineaciones confirmadas desde la API pública de ESPN (más rápida que LudoProps para anunciar el XI oficial).
// Busca el partido por liga, equipos y horario; si ESPN ya tiene los 11 titulares de cada equipo,
// devuelve los nombres para cruzarlos con los jugadores de LudoProps.

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
// Nombre de liga de LudoProps (normalizado) → código de ESPN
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
export const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const RUIDO = new Set(["fc", "cf", "sc", "afc", "ssc", "kv", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "1", "1899", "04", "05", "calcio", "sporting"]);
const tokens = s => norm(s).split(" ").filter(t => t.length > 1 && !RUIDO.has(t));
const parecido = (a, b) => { const A = tokens(a), B = tokens(b); if (!A.length || !B.length) return 0; const co = A.filter(t => B.some(u => u === t || (t.length > 3 && u.startsWith(t)) || (u.length > 3 && t.startsWith(u)))).length; return co / Math.min(A.length, B.length); };

export function ligaEspn(nombre) { const n = norm(nombre); for (const [re, slug] of LIGAS) if (re.test(n)) return slug; return null; }

async function json(url) {
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error("ESPN HTTP " + r.status);
  return r.json();
}

const cacheTablero = {};
async function eventos(slug, fechaISO) {
  // ESPN agrupa por día de EE.UU.: pido el día UTC y el anterior para no perder partidos de la noche
  const t = new Date(fechaISO), dias = new Set([t.toISOString().slice(0, 10), new Date(t - 6 * 3600e3).toISOString().slice(0, 10)]);
  const out = [];
  for (const d of dias) {
    const k = slug + "|" + d;
    if (!cacheTablero[k]) cacheTablero[k] = json(`${ESPN}${slug}/scoreboard?dates=${d.replace(/-/g, "")}`).then(j => j.events || []).catch(() => []);
    out.push(...await cacheTablero[k]);
  }
  return out;
}

// Devuelve { confirmado, local: [nombres titulares], visita: [...], evento } o null si ESPN no lo tiene
export async function xiEspn(p) {
  const slug = ligaEspn(p.liga);
  if (!slug) return null;
  const [A, B] = p.eq, inicio = new Date(p.hora).getTime();
  let mejor = null, mejorP = 0;
  for (const ev of await eventos(slug, p.hora)) {
    const comp = ev.competitions && ev.competitions[0]; if (!comp) continue;
    if (Math.abs(new Date(ev.date).getTime() - inicio) > 3 * 3600e3) continue;
    const casa = (comp.competitors || []).find(c => c.homeAway === "home"), fuera = (comp.competitors || []).find(c => c.homeAway === "away");
    if (!casa || !fuera) continue;
    const nc = casa.team.displayName + " " + (casa.team.shortDisplayName || ""), nf = fuera.team.displayName + " " + (fuera.team.shortDisplayName || "");
    const pts = Math.min(parecido(A.n, nc), parecido(B.n, nf));
    if (pts > mejorP) { mejorP = pts; mejor = ev; }
  }
  if (!mejor || mejorP < 0.5) return null;
  const s = await json(`${ESPN}${slug}/summary?event=${mejor.id}`);
  const rosters = s.rosters || [];
  const tit = lado => { const r = rosters.find(x => x.homeAway === lado); return r && r.roster ? r.roster.filter(x => x.starter).map(x => x.athlete && (x.athlete.displayName || x.athlete.fullName)).filter(Boolean) : []; };
  const local = tit("home"), visita = tit("away");
  return { confirmado: local.length >= 11 && visita.length >= 11, local, visita, evento: mejor.id, nombre: mejor.name };
}

// Cruza nombres de ESPN con los jugadores de LudoProps de un equipo (lista de { id, nombre })
export function cruzar(nombresEspn, plantel) {
  const ids = [], sinMatch = [];
  const P = plantel.map(j => ({ ...j, t: norm(j.nombre).split(" ") }));
  for (const n of nombresEspn) {
    const t = norm(n).split(" "), ult = t[t.length - 1];
    let c = P.filter(j => norm(j.nombre) === norm(n));
    if (!c.length) c = P.filter(j => j.t[j.t.length - 1] === ult && j.t[0][0] === t[0][0]);
    if (!c.length) c = P.filter(j => j.t.includes(ult) && ult.length > 3);
    if (!c.length) c = P.filter(j => t.some(x => x.length > 3 && j.t.includes(x)));
    if (c.length === 1) ids.push(c[0].id); else sinMatch.push(n);
  }
  return { ids, sinMatch };
}
