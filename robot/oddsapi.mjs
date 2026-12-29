// Cuotas de bet365 desde Odds-API.io → completa p.q (las mismas que usa la app para el valor).
// Solo se le pide Bet365 (la casa elegida en el plan). Si no hay ODDSAPI_KEY, no hace nada.
import "../docs/comun.js"; const COMUN = globalThis.COMUN;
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
// Mismo criterio que la app: Manchester City no es Manchester United (docs/comun.js)
export const mismoEquipo = (a, b) => COMUN.equipo(a, b) > 0;

// "Aleksa Terzic (2)" → { n: "aleksa terzic", lado: 2 }
export const etiqueta = l => { const m = String(l).match(/^(.*?)\s*\((\d)\)\s*$/); return m ? { n: norm(m[1]), lado: +m[2] } : { n: norm(l), lado: 0 }; };
// 3 = igual · 2 = apellido y nombre compatibles · 1 = un solo nombre · 0 = otro. "Mateus Fernandes" no es "Bruno Fernandes"
export const mismoJugador = (a, b) => COMUN.persona(a, b);
// Partido ↔ evento de Odds-API: el que mejor coincide en los DOS equipos y en la hora; si dos empatan, ninguno
export function eventoDe(ev, a, b, h) {
  const c = []; for (const x of ev || []) { if (!(Math.abs(Date.parse(x.date) - h) <= 3 * 3600e3)) continue;
    const d = COMUN.partido([a, b], [x.home, x.away]), i = COMUN.partido([a, b], [x.away, x.home]), pt = Math.max(d, i); if (pt > 0) c.push({ e: x, pt, invertido: i > d }); }
  c.sort((x, y) => y.pt - x.pt); return c.length && !(c[1] && c[1].pt === c[0].pt) ? c[0] : null;
}
// El jugador de la etiqueta. Con un solo nombre, únicamente si en el equipo hay un candidato
export const jugadorDeLista = (n, lista) => COMUN.elegir(n, lista, { eq: 1, de: () => true });

// limpiar: saca antes la cuota anterior de bet365 (si retiraron una línea, no queda la vieja). betanoVieja: borra también la de Betano, que venía de LudoProps
export async function completarB365(data, log = console.log, { limpiar = false, betanoVieja = false } = {}) {
  const KEY = (process.env.ODDSAPI_KEY || "").trim();
  if (!KEY || !data || !data.partidos || !data.partidos.length) return;
  const t = data.partidos.map(p => Date.parse(p.hora)).filter(Boolean);
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  let pedidos = 0;
  const get = async r => { pedidos++; const x = await COMUN.pedir(`${API}${r}${r.includes("?") ? "&" : "?"}apiKey=${encodeURIComponent(KEY)}`); if (!x.ok) throw new Error(`Odds-API ${x.status}`); return x.json(); };
  try {
    const ev = await get(`/events?sport=football&bookmaker=Bet365&status=pending&from=${iso(Math.min(...t) - 6 * 3600e3)}&to=${iso(Math.max(...t) + 6 * 3600e3)}&limit=5000`);
    if (!Array.isArray(ev)) return;
    // Partido de LudoProps ↔ evento de Odds-API: mismos equipos y misma hora (±3 h)
    const pares = [];
    for (const p of data.partidos) {
      const h = Date.parse(p.hora), loc = p.eq.find(e => e.local) || p.eq[0], vis = p.eq.find(e => e !== loc) || p.eq[1];
      const x = eventoDe(ev, loc.n, vis.n, h); if (x) pares.push({ p, e: x.e, invertido: x.invertido });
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
        const cache = {}, nota = {};
        const jugadorDe = lab => {
          if (cache[lab] !== undefined) return cache[lab];
          const { n, lado } = etiqueta(lab), ie = eqDeLado(lado);
          return (cache[lab] = jugadorDeLista(n, (p.j || []).filter(j => ie < 0 || String(j.eq) === String(ie))));
        };
        let algo = false;
        const x12 = M.find(m => m.name === "ML"), o12 = x12 && (x12.odds || [])[0]; // 1X2: quién es favorito (para los arqueros)
        if (o12 && +o12.home > 1 && +o12.draw > 1 && +o12.away > 1) { const a = [+o12.home, +o12.draw, +o12.away]; p.ml = invertido ? a.reverse() : a; con12++; }
        for (const m of M) {
          const s = MERC[m.name]; if (!s) continue;
          for (const x of m.odds || []) {
            const c = +x.over, L = +x.hdp; if (!(c > 1) || !(L >= 0.5) || L % 1 !== 0.5) continue;
            const j = jugadorDe(x.label); if (!j) continue;
            const m0 = COMUN.persona(etiqueta(x.label).n, j.n), k = s + "|" + L, kj = k + "|" + j.id; if ((nota[kj] || 0) > m0) continue; nota[kj] = m0; // una coincidencia peor nunca pisa a una mejor
            const q = p.q || (p.q = {}), fila = q[k] || (q[k] = {}), ant = fila[String(j.id)];
            fila[String(j.id)] = [Math.round(c * 100) / 100, ant ? ant[1] || 0 : 0]; // bet365 de Odds-API; Betano queda el de LudoProps
            cuotas++; algo = true;
          }
        }
        if (algo) { partidosConCuota++; p.oa = 1; }
      }
    }
    data.oa = { ts: Date.now(), partidos: partidosConCuota, cuotas };
    for (const { p } of pares) if (p.oa) p.oaTs = data.oa.ts;
    log(`Odds-API: ${pares.length}/${data.partidos.length} partidos encontrados, ${partidosConCuota} con props de bet365, ${con12} con 1X2, ${cuotas} cuotas (${pedidos} pedidos).`);
    return { partidos: partidosConCuota, cuotas };
  } catch (e) { log("Odds-API:", e.message); data.oa = { ...(data.oa || {}), falla: { ts: Date.now(), msg: e.message.slice(0, 120) } }; }
}
