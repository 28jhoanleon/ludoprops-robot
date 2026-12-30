// ¿Cuánto daba cerrar? Para un ticket ya jugado reconstruye, con el minuto de cada remate (ritmo-DÍA.json de ESPN), la oferta
// de cash out estimada cada 5 minutos. Regla fija: se cierra cuando el último partido llega al 60'. `tope` = la mejor oferta
// que hubo (solo se sabe después). Si el jugador salió, la pata que faltaba vale 0 (no cuenta al reemplazante: queda corto).
import "../docs/comun.js";
import "../docs/futbol/logic.js";
const FB = globalThis.FB;
const CUENTA = { remates: ["R", "A", "G"], al_arco: ["A", "G"], atajadas: ["S"], faltas: ["F"], recibidas: ["W"] };
const pal = n => FB.normT(n).split(" ").filter(w => w.length > 3);
const parecido = (a, b) => { const x = pal(a), y = pal(b); return x.some(w => y.includes(w)) || FB.normT(a) === FB.normT(b); };
export const partidoEspn = (evs, p) => evs.find(v => !v.sin && v.t && Math.abs(Date.parse(v.h) - Date.parse(p.hora)) <= 2 * 3600e3 && ((parecido(v.e[0], p.eq[0].n) && parecido(v.e[1], p.eq[1].n)) || (parecido(v.e[0], p.eq[1].n) && parecido(v.e[1], p.eq[0].n))));
// Minuto de juego a los `t` minutos de reloj desde el arranque (45' + 3 de descuento + 15 de entretiempo)
export const minutoA = t => t <= 0 ? 0 : t <= 48 ? Math.min(t, 45.9) : t <= 63 ? 45.9 : t - 18;
// L = [{ e, m: ritmo, ev: minutos de cada acción, sale: minuto en que salió (o null), res: true/false/"nj" }]
export function cobroDe(L, cuota) {
  const val = min => { // valor del ticket (veces lo apostado) con cada partido en su minuto
    let c = cuota; const ps = [];
    for (const x of L) { const nec = x.e.L + 0.5;
      if (x.res === "nj") { c /= x.c || 1; continue; }
      const m = min(x); if (m >= 94) { if (!x.res) return 0; ps.push({ s: x.e.s, c: 1, mid: x.e.p.id }); continue; }
      const lleva = x.ev.filter(k => k <= m).length; if (lleva < nec && x.sale != null && m > x.sale) return 0;
      ps.push({ s: x.e.s, c: FB.chanceVivo(x.e.s, x.m, lleva, nec - lleva, m), mid: x.e.p.id }); }
    return ps.length ? c * FB.valorVivo(ps).casa : 1; };
  const h0 = Math.min(...L.map(x => Date.parse(x.e.p.hora))), h1 = Math.max(...L.map(x => Date.parse(x.e.p.hora))), en = T => val(x => minutoA((T - Date.parse(x.e.p.hora)) / 60000));
  let tope = 0; for (let T = h0 + 20 * 60000; T <= h1 + 100 * 60000; T += 5 * 60000) tope = Math.max(tope, en(T));
  let x3 = null; for (let T = h0 + 4 * 60000; T < h1 + 78 * 60000 && x3 == null; T += 2 * 60000) { const o = en(T); if (o >= 3) x3 = o; } // regla de las Soñadoras: al triplicar o al 60'
  const r = v => Math.round(v * 100) / 100; return { v: r(en(h1 + 78 * 60000)), tope: r(tope), x3: r(x3 ?? en(h1 + 78 * 60000)) };
}
export function cobroTicket(patas, cuota, { evs, todos, RES, chance }) {
  const L = []; for (const e of patas) {
    if (!CUENTA[e.s]) return null; const R = RES[e.p.id]; if (!R || R.e !== "terminado") return null; const j = R.j && R.j[e.j.id];
    const c = e.b365 || e.cuota || e.betano; if (!j) { L.push({ e, c, res: "nj" }); continue; }
    const v = partidoEspn(evs, e.p); if (!v) return null;
    const m = FB.ritmoCal(todos, e.p.id, e.j.id, e.s) ?? FB.ritmoDe(chance ? chance(e) : e.hit, e.L + 0.5); if (m == null) return null;
    L.push({ e, c, m, res: ((j.s && j.s[e.s] && j.s[e.s][0]) || 0) > e.L, sale: j.m && j.m < 88 ? (j.t ? j.m : null) : null, ev: v.t.filter(x => CUENTA[e.s].includes(x[3]) && FB.mismoJugador(e.j.n, x[1])).map(x => x[0]) });
  }
  return cobroDe(L, cuota);
}
