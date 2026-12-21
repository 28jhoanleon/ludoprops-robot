// Liquidador de respaldo con API-Football: patas que siguen sin resultado 3 h después de su partido
// (copas raras, ligas que LudoProps no trae, partidos que ESPN no detalla). Busca el partido por fecha y equipo,
// baja las estadísticas de cada jugador y marca la pata (1 salió / 0 no) con el número real.
// Plan gratis: 100 pedidos por día. Uso a lo sumo MAX por corrida y guardo lo ya bajado en af-cache.json.
import { gistId, leer, escribir } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import "../docs/futbol/logic.js"; // FB.mismoJugador
const KEY = (process.env.APIFOOTBALL_KEY || "").trim(), B = "https://v3.football.api-sports.io";
const MAX = +(process.env.MAX || 30), SECO = process.env.SECO === "1";
if (!KEY) { console.log("Falta APIFOOTBALL_KEY"); process.exit(0); }
const id = await gistId();
const R = (await leer(id, "reg.json")) || { r: {}, del: {} };
const CACHE = (await leer(id, "af-cache.json")) || { fx: {}, j: {} }; CACHE.fx = CACHE.fx || {}; CACHE.j = CACHE.j || {};
let pedidos = 0;
const pedir = async p => { if (pedidos >= MAX) return null; pedidos++;
  const r = await fetch(B + p, { headers: { "x-apisports-key": KEY } }); const j = await r.json().catch(() => ({}));
  if (j.errors && Object.keys(j.errors).length) { console.log("API-Football:", JSON.stringify(j.errors)); return null; } return j; };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const RUIDO = new Set(["fc", "cf", "sc", "afc", "club", "de", "ac", "as", "sv", "fk", "cd", "ud", "rc", "ca", "the", "1", "calcio", "united", "city"]);
const tok = s => norm(s).split(" ").filter(t => t.length > 2 && !RUIDO.has(t));
const parecido = (a, b) => { const A = tok(a), Bt = tok(b); if (!A.length || !Bt.length) return false; return A.some(t => Bt.some(u => u === t || u.startsWith(t) || t.startsWith(u))); };
const JUV = /\bU\d\d\b|women|femen|reserve|\bII\b/i;
// Qué número del jugador corresponde a cada mercado
const VALOR = { remates: s => s.shots?.total, al_arco: s => s.shots?.on, atajadas: s => s.goals?.saves, faltas: s => s.fouls?.committed,
  recibidas: s => s.fouls?.drawn, entradas: s => s.tackles?.total, tarjetas: s => (s.cards?.yellow || 0) + (s.cards?.red || 0) };
const ART = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10); // fecha en Argentina

// 1) Patas pendientes de partidos que ya deberían haber terminado
const pend = [];
for (const t of Object.values(R.r)) {
  if (R.del[t.id] || !["pendiente", "cashout"].includes(t.estado)) continue;
  (t.patas || []).forEach((p, k) => {
    if (p.res != null || p.nulo || !VALOR[p.s]) return;
    const h = p.hora ? Date.parse(p.hora) : p.fj ? Date.parse(p.fj + "T23:59:00-03:00") : null; if (!h || Date.now() - h < 3 * 3600e3) return;
    if (Date.now() - h > 10 * 864e5) return; // más de 10 días: no insisto
    const eqs = [p.eq, ...(p.eqn || [])].filter(Boolean); if (!eqs.length) return;
    pend.push({ t, k, p, fecha: p.fj || ART(h), eqs });
  });
}
console.log(`Patas pendientes de partidos terminados: ${pend.length}`);

// 2) Partidos por fecha (un pedido por fecha) y jugadores por partido (uno por partido, guardado para siempre)
const porFecha = {};
const parches = {}; let marcadas = 0, sinDatos = 0;
for (const x of pend) {
  if (!(x.fecha in porFecha)) { const j = await pedir(`/fixtures?date=${x.fecha}&timezone=America/Argentina/Buenos_Aires`); porFecha[x.fecha] = j ? j.response || [] : null; }
  const lista = porFecha[x.fecha]; if (!lista) continue;
  const fx = lista.filter(f => !JUV.test(f.teams.home.name + f.teams.away.name + f.league.name) && ["FT", "AET", "PEN"].includes(f.fixture.status.short))
    .find(f => x.eqs.some(e => parecido(e, f.teams.home.name) || parecido(e, f.teams.away.name)));
  if (!fx) continue;
  const fid = fx.fixture.id;
  if (!CACHE.j[fid]) { const j = await pedir(`/fixtures/players?fixture=${fid}`); if (!j) continue;
    CACHE.j[fid] = { ts: Date.now(), n: `${fx.teams.home.name} ${fx.goals.home}-${fx.goals.away} ${fx.teams.away.name}`, p: (j.response || []).flatMap(e => (e.players || []).map(q => [q.player.name, q.statistics[0] || {}])) }; }
  const J = CACHE.j[fid];
  if (!J.p.length) { sinDatos++; console.log(`Sin estadísticas de jugadores: ${J.n} (${x.p.jug})`); continue; }
  // Mismo jugador: el apellido tiene que estar en el nombre de la API ("F. Nmecha", "Felix Nmecha"); si hay nombre o inicial, que coincida
  const mismo = (a, b) => { const A = norm(a).split(" "), Bn = norm(b).split(" "); const ap = A[A.length - 1];
    if (!Bn.includes(ap) && !globalThis.FB.mismoJugador(a, b)) return false; return A.length < 2 || Bn.length < 2 || Bn[0][0] === A[0][0] || globalThis.FB.mismoJugador(a, b); };
  const cand = J.p.filter(([n]) => mismo(x.p.jug, n));
  // En todas las casas de Jhoan, si el jugador no arranca de titular la pata se anula. "No jugó" = no figura entre los que jugaron
  // (ni siquiera su apellido) o figura con 0 minutos. Si hay más de un candidato, no decido.
  const ap = norm(x.p.jug).split(" ").pop(), parecidos = J.p.filter(([n]) => norm(n).split(" ").includes(ap));
  const anular = () => { ((parches[x.t.id] = parches[x.t.id] || { id: x.t.id, p: {} }).p)[x.k] = { set: { nulo: 1, res: null, val: null, auto: 1, af: 1 } }; marcadas++; console.log(`⚪ ${x.p.jug} no jugó en ${J.n}: pata anulada`); };
  if (!cand.length && !parecidos.length) { anular(); continue; }
  if (cand.length !== 1) { console.log(`No ubico a ${x.p.jug} en ${J.n} (${cand.length} candidatos: ${parecidos.map(([n]) => n).join(", ") || "ninguno"})`); continue; }
  const st = cand[0][1];
  // Regla de las casas: si no arrancó de titular, la pata se anula (aunque haya entrado después)
  // Sin Suplente+ (x.p.ss): si entró desde el banco cuenta lo suyo; se anula solo si no jugó
  if (!st.games || !st.games.minutes || (st.games.substitute && !x.p.ss)) { anular(); continue; }
  let val = VALOR[x.p.s](st); if (val == null) continue;
  // Suplente+: si lo cambiaron, suma lo que hizo el que entró en su lugar (un pedido más, guardado)
  let sup = 0;
  if (!x.p.ss && val <= x.p.L && st.games.minutes < 85 && x.p.s !== "atajadas") {
    if (!J.ev) { const e = await pedir(`/fixtures/events?fixture=${fid}&type=subst`); if (e) J.ev = (e.response || []).map(v => [v.player?.name, v.assist?.name]); }
    const yo = cand[0][0], par = (J.ev || []).find(([a, b]) => a === yo || b === yo);
    if (par) { const otro = par[0] === yo ? par[1] : par[0], so = (J.p.find(([n]) => n === otro) || [])[1];
      if (so && so.games && so.games.substitute) { sup = VALOR[x.p.s](so) || 0; val += sup; } }
  }
  const res = val > x.p.L ? 1 : 0;
  ((parches[x.t.id] = parches[x.t.id] || { id: x.t.id, p: {} }).p)[x.k] = { set: { res, val, sin: val - sup, auto: 1, af: 1 } };
  marcadas++; console.log(`${res ? "✅" : "❌"} ${x.p.jug} ${x.p.sel || x.p.s} → ${val}${sup ? ` (incluye ${sup} del que entró, Suplente+)` : ""} (${J.n})`);
}
console.log(`Marcadas: ${marcadas} · partidos sin datos de jugadores: ${sinDatos} · pedidos usados: ${pedidos}`);
if (SECO) { console.log("Modo prueba: no guardo nada."); process.exit(0); }
await escribir(id, { "af-cache.json": CACHE });
const lista = Object.values(parches);
if (lista.length) execFileSync("node", ["robot/futbol-reg.mjs"], { stdio: "inherit", env: { ...process.env, CAMBIOS: JSON.stringify({ parches: lista }) } });
