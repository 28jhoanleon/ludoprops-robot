// Cuotas de bet365 desde Odds-API.io → completa p.q (las mismas que usa la app para el valor).
// Solo se le pide Bet365 (la casa elegida en el plan). Si no hay ODDSAPI_KEY, no hace nada.
const API = "https://api.odds-api.io/v3";
// Mercado de Odds-API → stat de la app
export const MERC = {
  "Player Shots": "remates",
  "Player Shots on Target": "al_arco",
  "Goalkeeper Saves": "atajadas",
  "Player To Be Fouled": "recibidas",
  "Player Fouls": "faltas",
  "Player Tackles": "entradas",
};
export const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const RUIDO = /^(fc|cf|ac|as|sc|ss|ssc|afc|cd|ud|rc|rcd|club|calcio|de|the|and|sv|vfb|vfl|tsg|fk|nk|sk|bk|if|1|07|04|05|1899|1846|1909)$/;
const palabras = t => norm(t).split(" ").filter(w => w.length > 2 && !RUIDO.test(w));
export const mismoEquipo = (a, b) => { const A = palabras(a), B = palabras(b); return A.some(x => B.some(y => x === y || (x.length >= 5 && y.length >= 5 && (x.startsWith(y) || y.startsWith(x))))); };

// "Aleksa Terzic (2)" → { n: "aleksa terzic", lado: 2 }
export const etiqueta = l => { const m = String(l).match(/^(.*?)\s*\((\d)\)\s*$/); return m ? { n: norm(m[1]), lado: +m[2] } : { n: norm(l), lado: 0 }; };
export function mismoJugador(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 3;
  const A = a.split(" "), B = b.split(" "), ua = A[A.length - 1], ub = B[B.length - 1];
  if (ua === ub && ua.length > 2) return A[0][0] === B[0][0] ? 2 : 1;   // mismo apellido (y misma inicial)
  if (A.length === 1 && B.includes(A[0]) || B.length === 1 && A.includes(B[0])) return 1; // un solo nombre ("Vinícius")
  return 0;
}

// limpiar: saca antes la cuota anterior de bet365 (si retiraron una línea, no queda la vieja). betanoVieja: borra también la de Betano, que venía de LudoProps
export async function completarB365(data, log = console.log, { limpiar = false, betanoVieja = false } = {}) {
  const KEY = (process.env.ODDSAPI_KEY || "").trim();
  if (!KEY || !data || !data.partidos || !data.partidos.length) return;
  const t = data.partidos.map(p => Date.parse(p.hora)).filter(Boolean);
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  let pedidos = 0;
  const get = async r => { pedidos++; const x = await fetch(`${API}${r}${r.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(KEY)}`); if (!x.ok) throw new Error(`Odds-API ${x.status}`); return x.json(); };
  try {
    const ev = await get(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(Math.min(...t) - 6 * 3600e3)}&to=${iso(Math.max(...t) + 6 * 3600e3)}&limit=5000`);
    if (!Array.isArray(ev)) return;
    // Partido de LudoProps ↔ evento de Odds-API: mismos equipos y misma hora (±3 h)
    const pares = [];
    for (const p of data.partidos) {
      const h = Date.parse(p.hora), loc = p.eq.find(e => e.local) || p.eq[0], vis = p.eq.find(e => e !== loc) || p.eq[1];
      const e = ev.find(x => Math.abs(Date.parse(x.date) - h) <= 3 * 3600e3 && mismoEquipo(x.home, loc.n) && mismoEquipo(x.away, vis.n))
        || ev.find(x => Math.abs(Date.parse(x.date) - h) <= 3 * 3600e3 && mismoEquipo(x.home, vis.n) && mismoEquipo(x.away, loc.n));
      if (e) pares.push({ p, e, invertido: !mismoEquipo(e.home, loc.n) });
    }
    let partidosConCuota = 0, cuotas = 0, con12 = 0;
    for (let i = 0; i < pares.length; i += 10) {
      const lote = pares.slice(i, i + 10);
      const R = await get(`/odds/multi?eventIds=${lote.map(x => x.e.id).join(",")}&bookmakers=Bet365`);
      for (const o of Array.isArray(R) ? R : []) {
        const par = lote.find(x => String(x.e.id) === String(o.id)); if (!par) continue;
        const { p, invertido } = par, M = (o.bookmakers || {}).Bet365 || [];
        if (limpiar && M.some(m => MERC[m.name])) { for (const [k, f] of Object.entries(p.q || {})) { for (const j of Object.keys(f)) { f[j][0] = 0; if (betanoVieja) f[j][1] = 0; if (!f[j][0] && !f[j][1]) delete f[j]; } if (!Object.keys(f).length) delete p.q[k]; } }
        const loc = p.eq.findIndex(e => e.local) >= 0 ? p.eq.findIndex(e => e.local) : 0;
        // lado 1 = local de Odds-API, 2 = visitante → índice de equipo en LudoProps
        const eqDeLado = lado => lado === 1 ? (invertido ? 1 - loc : loc) : lado === 2 ? (invertido ? loc : 1 - loc) : -1;
        const cache = {};
        const jugadorDe = lab => {
          if (cache[lab] !== undefined) return cache[lab];
          const { n, lado } = etiqueta(lab), ie = eqDeLado(lado);
          let best = null, pts = 0;
          for (const j of p.j || []) { if (ie >= 0 && String(j.eq) !== String(ie)) continue; const v = mismoJugador(n, norm(j.n)); if (v > pts) { pts = v; best = j; } }
          return (cache[lab] = pts >= 2 || (pts === 1 && best) ? best : null);
        };
        let algo = false;
        const x12 = M.find(m => m.name === "ML"), o12 = x12 && (x12.odds || [])[0]; // 1X2: quién es favorito (para los arqueros)
        if (o12 && +o12.home > 1 && +o12.draw > 1 && +o12.away > 1) { const a = [+o12.home, +o12.draw, +o12.away]; p.ml = invertido ? a.reverse() : a; con12++; }
        for (const m of M) {
          const s = MERC[m.name]; if (!s) continue;
          for (const x of m.odds || []) {
            const c = +x.over, L = +x.hdp; if (!(c > 1) || !(L >= 0.5) || L % 1 !== 0.5) continue;
            const j = jugadorDe(x.label); if (!j) continue;
            const k = s + "|" + L, q = p.q || (p.q = {}), fila = q[k] || (q[k] = {}), ant = fila[String(j.id)];
            fila[String(j.id)] = [Math.round(c * 100) / 100, ant ? ant[1] || 0 : 0]; // bet365 de Odds-API; Betano queda el de LudoProps
            cuotas++; algo = true;
          }
        }
        if (algo) { partidosConCuota++; p.oa = 1; }
      }
    }
    data.oa = { ts: Date.now(), partidos: partidosConCuota };
    for (const { p } of pares) if (p.oa) p.oaTs = data.oa.ts;
    log(`Odds-API: ${pares.length}/${data.partidos.length} partidos encontrados, ${partidosConCuota} con props de bet365, ${con12} con 1X2, ${cuotas} cuotas (${pedidos} pedidos).`);
    return { partidos: partidosConCuota, cuotas };
  } catch (e) { log("Odds-API:", e.message); }
}
