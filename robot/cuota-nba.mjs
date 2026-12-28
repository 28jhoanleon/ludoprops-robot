// A mano: cuotas sueltas de bet365 (Odds-API) para unas patas. Q=cuota:GSW:Nombre|puntos|N;…[:minutos] → si se pasan minutos, mira cada 10 y avisa al celular cuando el conjunto sube 12%.
// La cuota armada (Crear Apuesta) no la da nadie: solo se compara cuánto se movió el producto de las sueltas.
import { avisar } from "./lib.mjs";
const K = (process.env.ODDSAPI_KEY || "").trim(), [, eq, ps, mins] = process.env.Q.split(":"), P = ps.split(";").map(x => x.split("|")), log = x => console.log("» " + x), fin = Date.now() + (+mins || 0) * 6e4;
const N = s => String(s).normalize("NFD").replace(/[^a-z ]/gi, "").toLowerCase().trim(), g = async u => { const r = await fetch("https://api.odds-api.io/v3/" + u + "&apiKey=" + encodeURIComponent(K), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error("Odds-API " + r.status); return r.json(); };
const ev = (await g("events?sport=basketball&league=usa-nba&status=pending,live")).find(e => N(e.home + " " + e.away).includes(N(eq)) && +new Date(e.date) < Date.now() + 18 * 36e5); if (!ev) { log("no encuentro el partido"); process.exit(0); }
let base = null, primera = 1;
for (;;) { if (+new Date(ev.date) < Date.now()) { log("ya empezó"); break; }
  try { const o = await g("odds?eventId=" + ev.id + "&bookmakers=Bet365"), M = (o.bookmakers || {}).Bet365 || [];
    if (primera) { primera = 0; log(ev.home + " - " + ev.away + " · " + ev.date + " · mercados " + M.map(m => m.name).join(", ").slice(0, 700)); for (const [n] of P) log(n + ": " + M.flatMap(m => (m.odds || []).filter(x => N(x.label || "").includes(N(n))).map(x => String(x.label).replace(/^.*\((.*)\).*$/, "$1") + " " + (+x.hdp + .5) + "+ " + (x.over || x.odds || x.home || ""))).join(" / ").slice(0, 5000)); }
    const C = P.map(([n, mk, l]) => { let b = null; for (const m of M) for (const x of m.odds || []) if (N(x.label || "").startsWith(N(n)) && N(m.name + " " + x.label).includes(N(mk)) && !/assist.*rebound|rebound.*assist|\+|&|quarter|1st/i.test(m.name + x.label) && +x.hdp === +l - .5 && +x.over > 1) b = +x.over; return b; });
    log(new Date().toISOString().slice(11, 16) + " " + JSON.stringify(C)); if (C.every(Boolean)) { const p = C.reduce((a, b) => a * b, 1); if (base == null) base = p; if (p >= base * 1.12) { await avisar("📈 Subió la cuota en bet365", P.map((x, i) => x[0].split(" ").pop() + " " + x[2] + "+ a " + String(C[i]).replace(".", ",")).join(" · ") + ". Mirá cuánto paga armada.", "cuota-nba", "./").catch(e => log("aviso: " + e.message)); base = p; } }
  } catch (e) { log(e.message); }
  if (Date.now() + 6e5 > fin) break; await new Promise(r => setTimeout(r, 6e5)); }
