/* Lógica de props de fútbol (v2, sin dependencias). Deja todo en globalThis.FB.
   Criterios (ver CRITERIOS.md):
   - Cada pata se evalúa contra su cuota de bet365: break-even = 1/cuota, edge = acierto de los últimos 40 (con Suplente+) − break-even.
   - ✅ Valor: edge > +3 pts · ➖ Justa: ±3 · ⚠ Floja: entre −3 y −5 · ❌ Mala: menos de −5.
   - Siempre se muestran últimos 10, 20, 40 y total, con y sin Suplente+.
   - Modo ticket: 3 patas de remates o atajadas del mismo partido, todas con edge, cuota combinada 8 a 30. */
(function () {
  const COMUN = globalThis.COMUN;
  const NOMBRE = { remates: "Remates", al_arco: "Remates al arco", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas (entradas)", atajadas: "Atajadas", tarjetas: "Tarjeta" };
  const CORTO = { remates: "remates", al_arco: "al arco", recibidas: "faltas recibidas", faltas: "faltas cometidas", entradas: "barridas", atajadas: "atajadas", tarjetas: "tarjeta" };
  const LINEAS = { remates: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5], al_arco: [0.5, 1.5, 2.5], recibidas: [0.5, 1.5, 2.5, 3.5], faltas: [0.5, 1.5, 2.5], entradas: [0.5, 1.5, 2.5, 3.5, 4.5], atajadas: [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5], tarjetas: [0.5] };
  const STATS_JUG = ["remates", "al_arco", "recibidas", "faltas", "entradas", "tarjetas"];
  const STATS_TICKET = ["remates", "atajadas"];
  const EQ_STATS = ["remates", "al_arco", "corners", "faltas", "tarjetas"];
  const POS = { POR: "Arquero", DEF: "Defensor", MED: "Mediocampista", DEL: "Delantero" };
  const CLASE = { valor: "✅ Valor", justa: "➖ Justa", floja: "⚠ Floja", mala: "❌ Mala", sin: "Sin cuota" };
  const VENTANAS = [10, 20, 40, 0]; // 0 = total disponible
  const MIN_TIT = 10; // desde 10 partidos de titular, el acierto sale solo de esos (entrar de suplente no cuenta: la pata se anula)
  const MIN_N = 10; // menos partidos que esto: solo en Explorar (muestra demasiado corta para recomendar)
  /* Filtros de Simples (y de las combinadas que salen de ellas), decididos con 12 días de auditoría (8–19 dic):
     - Solo remates y al arco: faltas, recibidas, entradas y tarjetas perdieron como simples (ROI −10% a −80% en el top 20).
     - Puntaje mínimo 40: debajo de 40 el top 20 rindió −49% / −64%; de 40 para arriba, −10% / +5%.
     - Cuota máxima 3,5: las de más de 3,5 salieron 8% contra 16% que pedía la cuota (prometían 31%).
     Los demás mercados siguen en Explorar, Partidos y en los tickets armados. */
  const MERC_SIMPLES = new Set(["remates", "al_arco"]), PJ_MIN = 40, CUOTA_MAX = 3.5;

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
  const pct = x => x == null ? "–" : Math.round(x * 100) + "%";
  const pts = x => { if (x == null) return "–"; const v = Math.round(x * 1000) / 10; return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + " pts"; };
  const sel = (s, L) => s === "tarjetas" ? "Recibe tarjeta" : (L + 0.5) + "+ " + CORTO[s];
  const dec = str => str ? Array.from(str, c => c === "." ? null : parseInt(c, 36)) : null;
  const decMin = str => { const o = []; for (let i = 0; i + 1 < (str || "").length; i += 2) { const t = str.slice(i, i + 2); o.push(t === ".." ? null : parseInt(t, 36)); } return o; };
  function poisMas(l, L) { // P(X > L), X ~ Poisson(l)
    const k = Math.floor(L); if (k < 0) return 1;
    if (l <= 0) return 0;
    let p = Math.exp(-l), acc = p;
    for (let i = 1; i <= k; i++) { p *= l / i; acc += p; }
    return clamp(1 - acc, 0, 1);
  }
  const clase = edge => edge == null ? "sin" : edge > 0.03 ? "valor" : edge >= -0.03 ? "justa" : edge >= -0.05 ? "floja" : "mala";

  /* ---------- Jugador decodificado (con caché) ---------- */
  function prep(D) {
    for (const p of D.partidos || []) {
      p.eq.forEach(e => { e._loc = e.loc || ""; });
      for (const j of p.j || []) {
        if (j._ok) continue;
        j._s = {}; j._v = {};
        for (const k of Object.keys(j.s || {})) j._s[k] = dec(j.s[k]);
        for (const k of Object.keys(j.v || {})) j._v[k] = dec(j.v[k]);
        j._min = decMin(j.min); j._ti = Array.from(j.ti || "", c => c === "." ? null : c === "1");
        j._ok = 1;
      }
    }
  }
  function ventana(serie, idx, L, n) {
    const l = n ? Math.min(n, idx.length) : idx.length; let h = 0;
    for (let i = 0; i < l; i++) if (serie[idx[i]] > L) h++;
    return { h, n: l, pct: l ? h / l : null };
  }

  /* ---------- Contexto: medias por liga para el cruce ---------- */
  function contexto(D) {
    const porLiga = {}, todas = [];
    for (const p of D.partidos || []) for (const e of p.eq || []) { (porLiga[p.ligaId] = porLiga[p.ligaId] || []).push(e); todas.push(e); }
    const media = (eqs, s, lado) => { const xs = eqs.map(e => e.res && e.res[s] && e.res[s][lado]).filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
    const cache = {};
    return {
      media(ligaId, s, lado) {
        const k = ligaId + "|" + s + "|" + lado;
        if (!(k in cache)) { const eqs = (porLiga[ligaId] || []).length >= 6 ? porLiga[ligaId] : todas; cache[k] = media(eqs, s, lado); }
        return cache[k];
      }
    };
  }
  // Volumen del equipo: últimos 10 (60%) mezclado con la misma sede de hoy (40%)
  function vol(e, s, lado) {
    const g = e && e.res && e.res[s] ? e.res[s][lado] : null;
    const h = e && e.sede && e.sede[s] && e.nSede >= 3 ? e.sede[s][lado] : null;
    if (g == null) return h; if (h == null) return g;
    return 0.6 * g + 0.4 * h;
  }
  const lado = f => f >= 1.1 ? "favorece el over" : f <= 0.9 ? "favorece el under" : "neutro";
  function cruce(p, j, s, C) {
    const T = p.eq[j.eq], R = p.eq[1 - j.eq];
    if (!T || !R) return { f: 1, lado: "neutro", txt: "sin datos del rival" };
    const donde = R.local ? "de local" : "de visitante";
    if (s === "tarjetas") {
      const a = p.arb;
      if (a && a.am && a.aml) { const f = a.am / a.aml; return { f, lado: lado(f), txt: `árbitro ${a.n}: ${r1(a.am)} amarillas por partido contra ${r1(a.aml)} de la liga` }; }
      return { f: 1, lado: "neutro", txt: "sin datos del árbitro" };
    }
    // Qué se mira del rival según el mercado, en la sede de hoy, contra la media de su liga
    const mapa = { remates: ["remates", 1, "concede", "remates"], al_arco: ["al_arco", 1, "concede", "remates al arco"], recibidas: ["faltas", 0, "comete", "faltas"], faltas: ["recibidas", 0, "recibe", "faltas"], entradas: ["entradas", 1, "", ""], atajadas: ["al_arco", 0, "patea", "remates al arco"] };
    const [k, ld, verbo, que] = mapa[s];
    const enSede = R.sede && R.sede[k] && R.nSede >= 3 && R.sede[k][ld] != null ? R.sede[k][ld] : null;
    const val = enSede != null ? enSede : R.res && R.res[k] ? R.res[k][ld] : null;
    const m = C.media(p.ligaId, k, ld);
    if (val == null || !m) return { f: 1, lado: "neutro", txt: "sin datos del rival" };
    const f = val / m;
    const txt = s === "entradas"
      ? `los rivales de ${R.n}${enSede != null ? " (" + donde + ")" : ""} hacen ${r1(val)} barridas por partido (media de la liga ${r1(m)})`
      : `${R.n}${enSede != null ? " " + donde : ""} ${verbo} ${r1(val)} ${que} por partido (media de la liga ${r1(m)})`;
    return { f, lado: lado(f), txt };
  }

  // Lo que no depende de la línea se calcula una sola vez por jugador y mercado (antes, una vez por cada línea)
  function indices(j, s, T) {
    const K = j._ix || (j._ix = {}), k = s + "|" + (T.local ? 1 : 0); if (K[k]) return K[k];
    const t = j._s[s], idx = []; for (let i = 0; i < t.length; i++) if (t[i] != null) idx.push(i);
    const sum = n => { const l = Math.min(n, idx.length); let a = 0; for (let i = 0; i < l; i++) a += t[idx[i]]; return a / l; }, loc = T._loc || "", yo = !!T.local;
    return K[k] = { idx, idxT: idx.filter(i => j._ti && j._ti[i] === true), sedeIdx: idx.filter(i => (loc[i] === "1") === yo).slice(0, 20), avg: sum(40), avg20: sum(20), ult10: idx.slice(0, 10).map(i => t[i]) };
  }

  /* ---------- Evaluación de una línea ---------- */
  function evaluar(p, j, s, L, C, mis, D) {
    const t = j._s[s]; if (!t) return null;
    const T = p.eq[j.eq], X = indices(j, s, T), { idx, idxT, sedeIdx, avg, avg20, ult10 } = X;
    if (!idx.length) return null;
    const v = j._v[s] || null;
    const vDisp = !!v || !D.vParcial || s === "remates";
    const vv = v || t; // sin serie aparte: nunca lo cambiaron con impacto (misma serie)
    const W = {}, WV = {};
    for (const n of VENTANAS) { W[n] = ventana(t, idx, L, n); WV[n] = vDisp ? ventana(vv, idx, L, n) : null; }
    const sede = ventana(t, sedeIdx, L, 0);
    const q = p.q && p.q[s + "|" + L] && p.q[s + "|" + L][String(j.id)];
    const manual = mis && mis[clave(p, j, s, L)];
    const b365 = q && q[0] || null, betano = q && q[1] || null;
    // La mejor cuota disponible entre bet365 y Betano (la tuya, si la cargaste, manda)
    const mejorCasa = betano && (!b365 || betano > b365) ? "Betano" : b365 ? "bet365" : null;
    const cuota = manual || (mejorCasa === "Betano" ? betano : b365) || null;
    const be = cuota ? 1 / cuota : null;
    // El acierto principal sale de los partidos en que arrancó de titular (últimos 40). Mezclados con los que entró desde el banco, bajaba 5 puntos.
    // W (todos los partidos) sigue igual: con esa muestra se midieron Techo, Armados y formatos, y con esa se calcula la calibración.
    const deTit = idxT.length >= MIN_TIT, WT = deTit ? ventana(t, idxT, L, 40) : null, B = WT || W[40];
    // Calibración automática por mercado (sale de la auditoría diaria; 1 = sin ajuste). C.pas la pasa de "todos los partidos" a "de titular"
    const cal = (C.cal && C.cal[s]) || 1, hit = Math.min(0.99, B.pct * cal * (deTit && cal !== 1 && C.pas ? C.pas(s) : 1)), hitRaw = W[40].pct;
    const edge = cuota ? hit - be : null;
    return {
      p, j, s, L, W, WV, vDisp, sede, sedeTxt: T.local ? "de local" : "de visitante", avg, avg20, ult10,
      piso: Math.min(...ult10), techo: Math.max(...ult10), n: idx.length, hit, hitRaw, cal, WT, B, cuota, b365, betano,
      fuente: manual ? "tuya" : mejorCasa, be, edge, clase: clase(edge), cr: cruce(p, j, s, C),
      justa: hit > 0 ? 1 / hit : null, desde: hit > 0.03 ? 1 / (hit - 0.03) : null
    };
  }
  const clave = (p, j, s, L) => p.id + "|" + j.id + "|" + s + "|" + L;

  function alertas(e) {
    const a = [], j = e.j, w10 = e.W[10], w40 = e.W[40];
    if (!j.tit) a.push("no está en el XI previsto");
    if (j.baja) a.push("figura con baja: " + (j.baja.t || "") + (j.baja.v ? " (" + j.baja.v + ")" : ""));
    if (w10.n >= 8 && w40.n >= 15 && Math.abs(w10.pct - w40.pct) >= 0.25)
      a.push(w10.pct > w40.pct ? `racha reciente (${w10.h}/${w10.n}) contra ${pct(w40.pct)} en los últimos ${w40.n}: no necesariamente estable` : `bajón reciente (${w10.h}/${w10.n}) contra ${pct(w40.pct)} en los últimos ${w40.n}`);
    if (e.n < 15) a.push(`muestra corta: ${e.n} partidos con el club actual`);
    if (e.sede.n >= 5 && Math.abs(e.sede.pct - w40.pct) >= 0.15) a.push(`${e.sedeTxt} cambia: ${e.sede.h}/${e.sede.n} (${pct(e.sede.pct)})`);
    if (e.cr.lado === "favorece el under") a.push("cruce en contra: " + e.cr.txt);
    if (e.p.xi === "predicted") a.push("XI probable: se confirma más o menos 1 hora antes del partido");
    else if (e.p.xi !== "confirmed") a.push("todavía no hay XI probable: figura como titular porque jugó de titular el último partido");
    return a;
  }

  /* ---------- Alineaciones (xi.json del robot de alineaciones) ---------- */
  // Aplica el XI más nuevo sobre los datos del día. Guarda el titular original en tit0 para marcar cambios.
  // Suma lo leído de la foto oficial del club (xi-ig.json): con los dos equipos queda confirmado; con uno solo, confirma ese lado
  function unirXI(XIS, IG) {
    const R = { ...(XIS || {}) };
    for (const [id, g] of Object.entries(IG || {})) {
      const X = R[id], l = (g && g.l) || {}; if (X && (X.xi === "confirmed" || X.xi === "standard")) continue;
      if (l[0] && l[1]) R[id] = { xi: "confirmed", src: "club", ts: Math.max(l[0].ts, l[1].ts), tit: [...l[0].tit, ...l[1].tit], nom: { ...l[0].nom, ...l[1].nom }, extra: [...(l[0].fuera || []), ...(l[1].fuera || [])] };
      else if (l[0] || l[1]) R[id] = { ...(X || { xi: null, ts: 0, tit: [] }), lado: l };
    }
    return R;
  }
  function aplicarXI(D, XIS) {
    if (!D || !D.partidos) return;
    for (const p of D.partidos) {
      for (const j of p.j || []) { if (j.tit0 == null) j.tit0 = j.tit; j.ded = 0; j.tit = j.tit0; j.xiCambio = null; }
      if (p.xi === "deducido") p.xi = null;
      if (p.xi0 == null) p.xi0 = p.xi === "standard" ? "confirmed" : (p.xi || null); // "standard" = XI oficial en LudoProps
      p.xi = p.xi0; p.xiTs = null; p.xiSrc = null; p.xiL = null;
      const X = XIS && XIS[p.id];
      const xx = X && (X.xi === "standard" ? "confirmed" : X.xi);
      const unLado = () => { if (!X || !X.lado || p.xi === "confirmed") return; p.xiL = {};
        for (const ie of [0, 1]) { const l = X.lado[ie]; if (!l) continue; p.xiL[ie] = l.ts; const s = new Set(l.tit); for (const j of p.j || []) if (j.eq === ie) { j.tit = s.has(j.id) ? 1 : 0; j.xiCambio = j.tit0 && !j.tit ? "sale" : !j.tit0 && j.tit ? "entra" : null; } } };
      if (!X || !(xx === "confirmed" || X.ts > D.ts)) { unLado(); continue; }
      const s = new Set(X.tit);
      p.xi = xx; p.xiTs = X.ts; p.xiSrc = X.src || "ludoprops";
      for (const j of p.j || []) {
        j.tit = s.has(j.id) ? 1 : 0;
        j.xiCambio = j.tit0 && !j.tit ? "sale" : !j.tit0 && j.tit ? "entra" : null;
      }
      unLado();
    }
  }
  // Partidos a varios días: LudoProps todavía no manda el XI probable, pero bet365 ya tiene cuotas. Tomo como titulares a los habituales
  // (arrancaron casi siempre en los últimos 6, pesan más los recientes): con 2 temporadas, 84 de cada 100 vuelven a arrancar.
  const PESO_TI = [1, 0.85, 0.7, 0.6, 0.5, 0.4];
  function deducirXI(D) {
    for (const p of D.partidos || []) { if (p.xi === "deducido") p.xi = p.xi0 || null; if (p.xi === "confirmed" || p.xi === "predicted" || !(p.j || []).length || p.j.some(j => j.tit && !j.ded && !(p.xiL && p.xiL[j.eq]))) continue;
      if (p.xi0 === undefined) p.xi0 = p.xi || null; let n = 0;
      for (const ie of [0, 1]) if (!(p.xiL && p.xiL[ie])) p.j.filter(j => j.eq === ie && !j.baja).map(j => ({ j, w: PESO_TI.reduce((a, x, i) => a + (j._ti[i] ? x : 0), 0) })).filter(x => x.w >= 3.2).sort((a, b) => b.w - a.w).slice(0, 11).forEach(({ j }) => { if (j.tit0 == null) j.tit0 = 0; j.tit = 1; j.ded = 1; n++ });
      if (n) p.xi = "deducido"; }
  }
  // Estado del jugador en la alineación, para mostrar en cada tarjeta
  function xiEstado(p, j) {
    if (p.xi === "confirmed" || (p.xiL && p.xiL[j.eq])) {
      if (!j.tit) return { k: "banco", txt: "❌ Suplente en el XI confirmado" };
      if (j.xiCambio === "entra") return { k: "entra", txt: "⬆ Pasó a titular (XI confirmado)" };
      return { k: "ok", txt: "✅ Titular confirmado" };
    }
    if (p.xi === "deducido") return j.tit ? { k: "ded", txt: "⚪ Todavía no hay formación: suele ser titular" } : { k: "banco", txt: "Todavía no hay formación: no suele arrancar" };
    if (p.xi === "predicted") return j.tit ? { k: "prob", txt: "🟡 Titular en el XI probable" } : { k: "banco", txt: "Suplente en el XI probable" };
    return j.tit ? { k: "ult", txt: "⚪ Sin XI probable: titular en su último partido" } : { k: "banco", txt: "No fue titular en su último partido" };
  }

  /* ---------- Suplente+ ---------- */
  function perfilSuplente(j, s, D) {
    if (j.pos === "POR") return { txt: "Arquero: casi nunca lo cambian, así que Suplente+ prácticamente no juega.", corto: "arquero: no aplica" };
    const ini = [];
    for (let i = 0; i < j._ti.length && ini.length < 20; i++) if (j._ti[i] === true && j._min[i] != null) ini.push(i);
    if (ini.length < 5) return { txt: "Pocas titularidades recientes para medir cuándo lo cambian.", corto: "pocas titularidades para medirlo" };
    const sale = ini.filter(i => j._min[i] < 85);
    const pctSale = sale.length / ini.length;
    const minSale = sale.length ? sale.reduce((a, i) => a + j._min[i], 0) / sale.length : null;
    const t = j._s[s], v = j._v[s];
    const hayV = !!v || !D.vParcial || s === "remates";
    const repl = hayV && sale.length ? sale.reduce((a, i) => a + ((t[i] || 0) - ((v || t)[i] || 0)), 0) / sale.length : null;
    const ideal = pctSale >= 0.4 && minSale >= 58 && minSale <= 78;
    let txt;
    if (ideal) {
      txt = `Perfil ideal para Suplente+: sale en ${pct(pctSale)} de sus titularidades, en promedio al ${Math.round(minSale)}'.`;
      if (repl != null) txt += repl >= 0.5 ? ` El reemplazo suma ${r1(repl)} ${CORTO[s]} por partido: el banco aporta.` : repl < 0.3 ? ` Ojo: el reemplazo casi no suma (${r1(repl)}): Suplente+ protege poco.` : ` El reemplazo suma ${r1(repl)} por partido.`;
      else txt += " (Sin el detalle del reemplazo para este mercado.)";
    } else if (pctSale < 0.2) txt = `Juega casi siempre completo (lo sacan en ${pct(pctSale)} de sus titularidades): Suplente+ casi no entra en juego.`;
    else txt = `Lo sacan en ${pct(pctSale)} de sus titularidades${minSale ? ", en promedio al " + Math.round(minSale) + "'" : ""}.` + (repl != null ? ` El reemplazo suma ${r1(repl)} por partido.` : "");
    const corto = ideal ? `sale en ${pct(pctSale)} (~${Math.round(minSale)}')` + (repl != null ? `, el reemplazo suma ${r1(repl)}` : "") : pctSale < 0.2 ? "juega completo: Suplente+ casi no entra" : `sale en ${pct(pctSale)}` + (minSale ? ` (~${Math.round(minSale)}')` : "");
    return { txt, corto, pctSale, minSale, repl, ideal };
  }

  /* ---------- Lectura del partido ---------- */
  function lectura(p, C) {
    const [A, B] = p.eq; if (!A || !B) return { tags: [] };
    const a0 = vol(A, "remates", 0), a1 = vol(A, "remates", 1), b0 = vol(B, "remates", 0), b1 = vol(B, "remates", 1);
    if ([a0, a1, b0, b1].some(x => x == null)) return { tags: [] };
    const ra = (a0 + b1) / 2, rb = (b0 + a1) / 2;
    const m = C.media(p.ligaId, "remates", 0) || 12;
    const tags = [];
    let asedio = null;
    if (ra >= 1.6 * rb && ra >= 1.05 * m) asedio = 0; else if (rb >= 1.6 * ra && rb >= 1.05 * m) asedio = 1;
    if (asedio != null) { const F = p.eq[asedio], E = p.eq[1 - asedio]; tags.push({ k: "asedio", txt: `Asedio de ${F.n}: proyecta ${r1(asedio ? rb : ra)} remates contra ${r1(asedio ? ra : rb)} de ${E.n}. Suben los remates de ${F.n} y las atajadas del arquero de ${E.n}.` }); }
    const abierto = ra >= 0.95 * m && rb >= 0.95 * m && ra + rb >= 2.2 * m;
    if (abierto) tags.push({ k: "abierto", txt: `Partido abierto: los dos proyectan muchos remates (${r1(ra)} y ${r1(rb)}, media de la liga ${r1(m)}). Las patas de remates suben juntas.` });
    if (ra + rb <= 1.7 * m) tags.push({ k: "cerrado", txt: `Partido cerrado: proyectan ${r1(ra + rb)} remates entre los dos (media ${r1(2 * m)}). Cuidado con los overs.` });
    return { tags, ra, rb, asedio, abierto, m };
  }
  function alineada(e, lec) {
    if (!lec) return false;
    if (lec.asedio != null) {
      if (e.s === "remates" && e.j.eq === lec.asedio) return true;
      if (e.s === "atajadas" && e.j.eq !== lec.asedio) return true;
    }
    return !!(lec.abierto && e.s === "remates");
  }

  /* ---------- Stake y cashout ---------- */
  function stake(e) {
    if (e.clase !== "valor") return { u: 0, r: "No apostar" };
    if (e.edge >= 0.10 && e.n >= 15) return { u: 1, r: "Medio" };
    return { u: 0.5, r: "Medio-alto" };
  }
  function cashoutSimple(e) {
    if (e.s === "tarjetas") return "Un solo evento: no hay cashout parcial útil. Cerrá solo si la oferta supera el valor justo (calculadora).";
    const k = e.L + 0.5;
    const senal = "Señales para cerrar antes: remates que caen a la mitad en el segundo tiempo, expulsión en su equipo, o que la pata ya dependa del suplente.";
    if (k === 1) return `Con el primer ${e.s === "atajadas" ? "evento" : CORTO[e.s].replace(/s$/, "")} ya está en verde. Si al 70' sigue en 0, mandalo a la calculadora y cerrá si la oferta supera el valor justo. ${senal}`;
    return `Si a los 60' ya lleva ${k - 1}, el ritmo suele alcanzar. Si va atrasado, mandalo a la calculadora con el minuto y lo que lleva, y cerrá solo si bet365 ofrece más que el valor justo. ${senal}`;
  }

  /* ---------- Puntaje "mejor" ----------
     Valor (criterio de Kelly: cuánto de la banca justificaría el edge a esa cuota) × confianza del dato.
     Kelly pondera edge y cuota a la vez: no premia solo la cuota alta ni solo la pata segura. */
  function confianza(e) {
    const f = [];
    let c = 0.85 + 0.15 * clamp((e.n - 10) / 30, 0, 1);
    f.push(["muestra", e.n >= 40 ? "40+ partidos" : e.n + " partidos", c]);
    const w10 = e.W[10], w40 = e.W[40];
    if (w10.n >= 8 && Math.abs(w10.pct - w40.pct) >= 0.25) { c *= 0.85; f.push(["racha", w10.pct > w40.pct ? "racha que no coincide con los 40" : "bajón reciente", 0.85]); }
    if (e.cr.lado === "favorece el over") { c *= 1.08; f.push(["cruce", "rival a favor", 1.08]); }
    else if (e.cr.lado === "favorece el under") { c *= 0.8; f.push(["cruce", "rival en contra", 0.8]); }
    if (e.sede.n >= 5 && e.be && e.sede.pct < e.be) { c *= 0.85; f.push(["sede", "en esta sede no llega al break-even", 0.85]); }
    if (e.p.xi === "confirmed" && e.j.tit) { c *= 1.05; f.push(["XI", "titular confirmado", 1.05]); }
    else if (e.p.xi !== "predicted" && e.p.xi !== "confirmed") { c *= 0.9; f.push(["XI", "sin XI probable", 0.9]); }
    if (e.alineada) { c *= 1.05; f.push(["lectura", "a favor de la lectura del partido", 1.05]); }
    return { c: clamp(c, 0, 1.2), f };
  }
  const kelly = (p, c) => c > 1 ? (p * c - 1) / (c - 1) : 0;
  // Piso razonable del acierto (límite inferior de Wilson, 80%): 40/40 no es "100% seguro", y 5/5 vale mucho menos que 38/40
  function piso(h, n, z = 1.28) {
    if (!n) return 0;
    const p = h / n, z2 = z * z;
    return (p + z2 / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  }
  function puntajeSimple(e) {
    if (!e.cuota || e.edge == null) return null;
    const pl = piso(e.B.h, e.B.n), k = kelly(pl, e.cuota), cf = confianza(e);
    const v = k <= 0 ? 0 : Math.round(100 * (1 - Math.exp(-(k * cf.c) / 0.25)));
    return { v, k, pl, conf: cf.c, f: cf.f };
  }
  function puntajeTicket(t, cuota) {
    const c = cuota || t.cuota, pl = t.patas.reduce((a, e) => a * piso(e.B.h, e.B.n), 1), k = kelly(pl, c);
    const conf = t.patas.reduce((a, e) => a + (e.pj ? e.pj.conf : confianza(e).c), 0) / t.patas.length * (1 + 0.04 * t.alin);
    return { v: k <= 0 ? 0 : Math.round(100 * (1 - Math.exp(-(k * conf) / 0.06))), k, pl, conf };
  }
  // Clave de una apuesta (para los códigos de Betano que genera el robot)
  const claveBk = patas => patas.map(e => [e.p.id, e.j.id, e.s, e.L].join("|")).sort().join(",");

  const MEMO = new WeakMap(); // datos del día → lo calculado de cada partido
  const firmaP = (p, mis) => [p.xi, p.xi0, p.xiTs, JSON.stringify(p.q || {}), JSON.stringify(p.ml || 0), (p.j || []).map(j => j.id + ":" + j.tit + (j.ded || 0) + (j.xiCambio || "") + (j.baja ? 1 : 0)).join(), Object.keys(mis || {}).filter(k => k.startsWith(p.id + "|")).map(k => k + mis[k]).join()].join("~");
  /* La calibración se mide sobre todos los partidos (así es comparable con lo ya auditado). Para usarla sobre "de titular" se corrige por
     cuánto más alto da esa muestra ese mismo día: el promedio queda igual de calibrado y solo cambia el orden entre jugadores. */
  function pasaje(D) {
    const M = {}; return s => { if (s in M) return M[s]; let a = 0, b = 0;
      for (const p of D.partidos || []) for (const j of p.j || []) { const t = j.tit && j._s && j._s[s]; if (!t) continue; const { idx: I, idxT: T } = indices(j, s, p.eq[j.eq]); if (T.length < MIN_TIT) continue;
        for (const L of LINEAS[s]) { a += ventana(t, I, L, 40).pct; b += ventana(t, T, L, 40).pct; } }
      return M[s] = a > 0 && b > 0 ? clamp(a / b, 0.7, 1.1) : 1; };
  }
  const porPartido = todos => { const M = new Map(); for (const e of todos) { const l = M.get(e.p.id); if (l) l.push(e); else M.set(e.p.id, [e]); } return M; };
  // Cuota estimada de un ticket: las sueltas multiplicadas, bajadas por las patas que comparten partido (la casa paga menos: @141 donde daba @248)
  const topeDe = patas => COMUN.tope(patas, e => e.p.id);

  /* ---------- Análisis del día ---------- */
  function analizar(D, mis, cal) {
    if (!D || D.v !== 2) return null;
    prep(D); deducirXI(D);
    const C = contexto(D); C.cal = cal || {}; C.pas = pasaje(D);
    const todos = [], picks = [], arq = [], lecturas = {};
    // Por partido: si en este no cambió nada (cuotas, formación, tus cuotas), reuso lo ya calculado. Así una formación nueva no rehace los otros 44
    const base = JSON.stringify(C.cal), G = MEMO.get(D) && MEMO.get(D).base === base ? MEMO.get(D) : { base, p: new Map() }; MEMO.set(D, G);
    for (const p of D.partidos || []) {
      const firma = firmaP(p, mis), M = G.p.get(p); if (M && M.firma === firma) { lecturas[p.id] = M.lec; todos.push(...M.todos); picks.push(...M.picks); arq.push(...M.arq); for (const e of M.todos) delete e.vale; continue; }
      const n0 = [todos.length, picks.length, arq.length], guarda = () => G.p.set(p, { firma, lec: lecturas[p.id], todos: todos.slice(n0[0]), picks: picks.slice(n0[1]), arq: arq.slice(n0[2]) });
      lecturas[p.id] = lectura(p, C);
      for (const j of p.j || []) {
        const stats = j.pos === "POR" ? ["atajadas"] : STATS_JUG;
        for (const s of stats) {
          if (!j._s[s]) continue;
          const evs = LINEAS[s].map(L => evaluar(p, j, s, L, C, mis, D)).filter(Boolean);
          if (!evs.length) continue;
          const sup = perfilSuplente(j, s, D);
          const conC = evs.filter(e => e.cuota);
          const mejor = conC.length ? conC.reduce((a, b) => b.edge > a.edge ? b : a) : null;
          evs.forEach(e => { e.escalera = evs; e.mejorEscalon = mejor === e; e.alertas = alertas(e); e.sup = sup; e.st = stake(e); e.co = cashoutSimple(e); e.alineada = alineada(e, lecturas[p.id]); e.pj = puntajeSimple(e); todos.push(e); });
          if (s === "atajadas") { if (j.tit) arq.push({ j, p, evs, mejor, cr: evs[0].cr, sup }); continue; }
          if (mejor && mejor.clase === "valor" && j.tit && mejor.n >= MIN_N && MERC_SIMPLES.has(s) && mejor.pj && mejor.pj.v >= PJ_MIN && mejor.cuota <= CUOTA_MAX) picks.push(mejor);
        }
      }
      guarda();
    }
    picks.sort((a, b) => b.pj.v - a.pj.v || b.edge - a.edge);
    const simples = armarSimples(todos);
    arq.sort((a, b) => ((b.mejor && b.mejor.clase === "valor") ? 1 : 0) - ((a.mejor && a.mejor.clase === "valor") ? 1 : 0) || b.cr.f * b.evs[0].avg - a.cr.f * a.evs[0].avg);
    return { C, todos, picks: simples, picksV: picks, arq, arqAlta: arqAlta(arq, lecturas), tickets: armarTickets(D, todos, lecturas), techo: armarTecho(D, todos, lecturas), techitos: armarTechitos(D, todos), cashout: armarCashout(D, todos), exig: armarExigidos(D, todos), cobrar: armarCobrar(D, todos), armados: armarArmados(D, todos), formatos: armarFormatos(D, todos), comb: armarCombinadas(picks), lecturas, equipos: equipos(D, lecturas) };
  }

  /* ---------- Modo ticket ---------- */
  function armarTickets(D, todos, lecturas) {
    const out = [], DEP = porPartido(todos);
    for (const p of D.partidos || []) {
      // Una pata por jugador y mercado: su mejor escalón con valor (remates o atajadas), titular y sin baja
      const porJug = {};
      for (const e of DEP.get(p.id) || []) {
        if (!STATS_TICKET.includes(e.s) || e.clase !== "valor" || !e.j.tit || e.j.baja || e.n < MIN_N || !posTiro(e)) continue;
        const k = e.j.id + "|" + e.s;
        if (!porJug[k] || e.edge > porJug[k].edge) porJug[k] = e;
      }
      const cand = Object.values(porJug).sort((a, b) => b.edge - a.edge).slice(0, 12);
      const arm = [];
      for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) for (let c = b + 1; c < cand.length; c++) {
        const patas = [cand[a], cand[b], cand[c]];
        if (new Set(patas.map(x => x.j.id)).size < 3) continue;
        const cuota = patas.reduce((x, y) => x * y.cuota, 1);
        if (cuota < 8 || cuota > 30) continue;
        const prob = patas.reduce((x, y) => x * y.hit, 1);
        if (prob - 1 / (cuota * topeDe(patas)) <= 0) continue; // el valor, con lo que de verdad paga la casa
        arm.push(ticket(p, patas, lecturas[p.id]));
      }
      arm.sort((x, y) => y.pj.v - x.pj.v || y.ev - x.ev);
      out.push(...arm.slice(0, 2));
    }
    return out.sort((x, y) => y.pj.v - x.pj.v || y.ev - x.ev).slice(0, 12);
  }

  /* ---------- Modo Techo: tickets de cuota alta con un guion de partido ----------
     No son apuestas de valor: son loterías con lógica. Cada pata viene en alza (últimos 10 ≥ últimos 40),
     el rival la favorece y todas dependen del mismo guion (un equipo que ataca, un partido abierto, un partido
     con roce, arqueros que van a trabajar), así que tienden a salir juntas. Stake chico y fijo. */
  const TECHO_MIN = 40, TECHO_MAX = 600, CORR = 1.12;
  // Ataque y Partido abierto: 3 o 4 patas de @25 a @200 (para jugar con cash out), solo atacantes con 3+ remates o más
  const TECHO_ATAQUE = { sizes: [3, 4], min: 25, max: 200 };
  const atacante = lado => e => (e.s === "remates" && e.L >= 2.5 || (globalThis.FB_OPC && globalThis.FB_OPC.alArco === true && e.s === "al_arco" && e.L >= 1.5)) /* al arco 2+ salió del Techo el 22/12: 9 de 269 y −96u contra 9 de 195 y +19u sin él; quedó en "Tus formatos" */ && e.j.eq === lado && (e.j.pos === "DEL" || e.j.pos === "MED");
  function probTecho(e, sinCal) {
    const w10 = e.W[10].pct, w20 = e.W[20].pct, w40 = e.W[40].pct;
    if (w10 == null || w40 == null) return null;
    let pr = 0.45 * w10 + 0.3 * (w20 ?? w40) + 0.25 * w40;
    const f = e.cr && e.cr.f ? Math.min(1.3, Math.max(0.75, Math.sqrt(e.cr.f))) : 1;
    pr *= f; if (e.alineada) pr *= 1.08;
    if (!sinCal && e.cal) pr *= Math.min(1.05, e.cal); // la misma calibración por mercado que el resto de la app
    return Math.min(0.95, pr);
  }
  // Remates y al arco en tickets: solo delanteros y mediocampistas. Auditoría 8-11/12: al arco en tickets salió
  // 60% en delanteros (prometía 67%), 27% en medios (43%) y 0 de 6 en defensores (27%).
  const posTiro = e => !(e.s === "remates" || e.s === "al_arco") || e.j.pos === "DEL" || e.j.pos === "MED" || !e.j.pos;
  // Medios en remates/al arco: la auditoría los muestra muy por debajo de lo prometido; los penalizo al elegir
  const pesoPos = e => (e.s === "remates" || e.s === "al_arco") && e.j.pos === "MED" ? 0.85 : 1;
  /* Arqueros para cuota alta. Las casas tienen atajadas alternativas (3+, 4+, 5+ a @3–@9) pero LudoProps no publica
     esas cuotas, así que no pueden entrar al Techo normal (que compara contra la cuota). Acá elijo por arquero el
     escalón más alto con chance razonable y digo desde qué cuota conviene; las combinadas, entre partidos distintos. */
  function arqAlta(arq, lecturas) {
    const lista = [], lista3 = [], listaC = {}; // listaC: por arquero, la línea con cuota de bet365 de más valor (para las combinadas con cuota)
    for (const g of arq) {
      if (g.j.baja) continue;
      let best = null;
      for (const e of g.evs) {
        if (e.L < 2 || e.L > 5 || e.n < MIN_N) continue;              // 3+, 4+ y 5+ (las alternativas que ofrece bet365)
        if (e.W[10].pct != null && e.W[40].pct != null && e.W[10].pct < e.W[40].pct - 0.08) continue; // en baja
        if (e.cr && e.cr.lado === "under") continue;                    // el rival casi no patea
        let pr = probTecho(e); if (pr == null) continue;
        const lec = lecturas[g.p.id]; if (lec && lec.asedio != null && lec.asedio !== e.j.eq) pr = Math.min(0.95, pr * 1.1); // el rival lo va a bombardear
        if (e.W[40].pct != null) pr = Math.min(pr, e.W[40].pct * 1.25 + 0.02);  // sin inflar demasiado lo que ya muestra la historia
        const umbral = e.L >= 4 ? 0.14 : e.L >= 3 ? 0.22 : 0.35;         // 5+ alcanza con ~14%; 3+ tiene que ser bastante probable
        if (pr < umbral) continue;
        const c = e.b365 || null, valor = c ? pr * c : null;          // cuota real de bet365 (Odds-API), si está
        const x = { e, pr, minC: 1 / pr * 1.05, c, valor };
        if (e.L === 2.5 && pr >= 0.6) lista3.push(x);
        // Backtest 18–20/12 con cuotas reales: las combinadas del mismo horario con cada pata a @1.5 o más y chance ≥45%
        // fueron las que ganaron plata (dobles +81%, triples +103% a +168% de ROI; pocas, hay que seguir midiendo)
        if (c && c >= 1.5 && pr >= 0.45 && e.L <= 4.5) { const k = g.j.id; if (!listaC[k] || pr * c > listaC[k].pr * listaC[k].c) listaC[k] = x; }
        // Con cuota: el escalón de más valor (si dos valen parecido, el más alto). Sin cuota: el más alto que pasa.
        if (!best) best = x;
        else if (c && best.c) { if (valor > best.valor * 1.03 || (valor >= best.valor * 0.97 && e.L > best.e.L)) best = x; }
        else if (c && !best.c) { if (valor >= 1 || e.L >= best.e.L) best = x; }
        else if (!c && !best.c && e.L > best.e.L) best = x;
      }
      if (best) lista.push(best);
    }
    lista.sort((a, b) => ((b.valor || 0) >= 1) - ((a.valor || 0) >= 1) || b.e.L - a.e.L || b.pr - a.pr);
    // Para las combinadas: con cuota, solo las de valor y por valor; sin cuota, por chance × línea
    const porPr = lista.filter(x => !x.c || x.valor >= 1).sort((a, b) => (b.valor || b.pr * (b.e.L + 0.5)) - (a.valor || a.pr * (a.e.L + 0.5)));
    // Combinadas de arqueros de partidos que empiezan a la misma hora (±20 min): avanzan juntas y el cash out se puede
    // ir siguiendo; mezclar un partido de las 11 con uno de las 17 deja el ticket colgado medio día.
    const turnos = [];
    for (const [k, l] of [["xs", porPr], ["x3", lista.filter(x => x.e.L === 2.5).sort((a, b) => b.pr - a.pr)], ["xc", Object.values(listaC).sort((a, b) => b.pr * b.c - a.pr * a.c)]]) for (const x of l) { const t = new Date(x.e.p.hora).getTime(); let g = turnos.find(g => Math.abs(g.t - t) <= 20 * 60000); if (!g) turnos.push(g = { t, xs: [], x3: [], xc: [] }); g[k].push(x) }
    const combos = [];
    // Por turno: la de más cuota (los escalones más altos) y una "segura" con los arqueros que la app marca en 3+
    // (el 20/12 salieron 12 de 13). No uso el 3+ de los que la app marca en 4+/5+: el 20/12 esos fallaron (Krahl, Feller).
    for (const g of turnos) for (const [n, xs, segura] of [[2, g.xc, 2], [3, g.xc, 2], [2, g.x3, 1], [3, g.x3, 1], [2, g.xs, 0], [3, g.xs, 0]]) {
      const ps = [], vistos = new Set(); // los dos arqueros del mismo partido también valen (Crear Apuesta, como Perri + Caprile)
      for (const x of xs) { if (vistos.has(x.e.j.id)) continue; vistos.add(x.e.j.id); ps.push(x); if (ps.length === n) break }
      if (ps.length < n) continue;
      const prob = ps.reduce((a, x) => a * x.pr, 1), conC = ps.every(x => x.c);
      const cuota = conC ? ps.reduce((a, x) => a * x.c, 1) : null;
      combos.push({ patas: ps, prob, minC: 1 / prob * 1.05, cuota, valor: cuota ? prob * cuota : null, hora: g.t, segura });
    }
    // Las mejores primero (más chance), sin repetir arqueros entre las de 2 y las de 3 del mismo turno
    const ya = new Set(), unicos = combos.filter(c => { const k = c.patas.map(x => x.e.j.id + "|" + x.e.L).sort().join(); if (ya.has(k)) return false; ya.add(k); return true });
    unicos.sort((a, b) => b.prob - a.prob);
    // Primero las de cuota real (por valor), después las seguras 3+ y unas pocas de cuota alta
    const conC = unicos.filter(c => c.segura === 2).sort((a, b) => (b.valor || 0) - (a.valor || 0));
    return { lista, combos: [...conC.slice(0, 4), ...unicos.filter(c => c.segura === 1).slice(0, 3), ...unicos.filter(c => !c.segura).slice(0, 2)] };
  }
  function candTecho(todos, filtro, todasLineas) {
    const porJug = {}, todas = [];
    for (const e of todos) {
      if (!filtro(e) || !e.j.tit || e.j.baja || e.n < MIN_N || !posTiro(e)) continue;
      const c = e.betano || e.b365; if (!c || c < 1.6 || c > 9) continue;
      // El Techo es para jugar con cash out: elijo con los números sin calibrar (la calibración baja parejo todo el
      // mercado, así que no cambia el orden; solo vaciaba la lista) y muestro la chance ya calibrada.
      const raw0 = probTecho(e, true), prR = raw0 == null ? null : raw0 * pesoPos(e); if (prR == null || prR < 0.12) continue;
      const pr = probTecho(e) * pesoPos(e);
      if (e.W[10].pct < e.W[40].pct - 0.05) continue;          // en baja: afuera
      if (e.cr && e.cr.lado === "under") continue;              // el rival lo frena
      const valor = prR * c;                                    // ≥ 1 = la casa paga más de lo que dice su historia
      if (valor < ((globalThis.FB_OPC && globalThis.FB_OPC.valorTecho) || 0.85)) continue;
      const k = e.p.id + "|" + e.j.id;
      // Por jugador, el escalón más alto que todavía tiene sentido (más cuota con valor parecido)
      const x = { e, pr, c, valor }; todas.push(x);
      if (!porJug[k] || x.c * Math.min(1.2, x.valor) > porJug[k].c * Math.min(1.2, porJug[k].valor)) porJug[k] = x;
    }
    return (todasLineas ? todas : Object.values(porJug)).sort((a, b) => b.valor - a.valor || b.pr - a.pr);
  }
  function armarUnTecho(titulo, emoji, cand, mismo, lec, op) {
    const out = [], MIN = (op && op.min) || TECHO_MIN, MAX = (op && op.max) || TECHO_MAX;
    const sizes = (op && op.sizes) || [4, 5, 6];
    for (const n of sizes) {
      if (cand.length < n) break;
      // Ventana deslizante sobre los mejores candidatos: distintas combinaciones de n patas
      for (let ini = 0; ini + n <= Math.min(cand.length, n + 3); ini++) {
        const patas = cand.slice(ini, ini + n);
        if (new Set(patas.map(x => x.e.j.id)).size < n) continue;
        const mult = patas.reduce((a, x) => a * x.c, 1), cuota = mult * topeDe(patas.map(x => x.e));
        if (mult < MIN || mult > MAX) continue; // qué tickets entran no cambia; sí la cuota que se muestra y el valor
        const ind = patas.reduce((a, x) => a * x.pr, 1);
        const prob = Math.min(0.5, mismo ? ind * Math.pow(CORR, n - 1) : ind);
        out.push({ tipo: "techo", titulo, emoji, p: patas[0].e.p, ps: [...new Set(patas.map(x => x.e.p))], patas: patas.map(x => x.e), pr: patas.map(x => x.pr), cs: patas.map(x => x.c), cuota, mult, ind, prob, ev: prob * cuota - 1, mismo, lec });
      }
    }
    return out.sort((a, b) => b.ev - a.ev).slice(0, 2);
  }
  /* Techitos dobles (experimental): en cada partido, un Crear Apuesta de 3 atacantes de cualquiera de los dos equipos
     (los mismos filtros del Techo; cada bloque @6 a @60 sueltas, que en el Crear Apuesta paga menos), combinado con el de otro partido que empieza a la misma hora (±20 min), así los dos
     bloques avanzan juntos y el cash out se puede ir siguiendo. Como tu Chelsea–Villa + Athletic–Betis @490. */
  function armarTechitos(D, todos) {
    const mini = [], DEP = porPartido(todos);
    for (const p of D.partidos || []) {
      const c = candTecho(DEP.get(p.id) || [], e => atacante(0)(e) || atacante(1)(e), true).slice(0, 12), opc = [], N = c.length;
      // Todas las líneas de cada atacante: 3 jugadores distintos; prefiero la chance (como armás vos: 3+/4+ que salen) sobre la cuota
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = j + 1; k < N; k++) {
        const ps = [c[i], c[j], c[k]]; if (new Set(ps.map(x => x.e.j.id)).size < 3) continue;
        const cu = ps.reduce((a, x) => a * x.c, 1); if (cu < 6 || cu > 60) continue;
        const pr = Math.min(0.6, ps.reduce((a, x) => a * x.pr, 1) * CORR * CORR);
        opc.push({ p, ps, cu, pr, nota: pr * Math.sqrt(cu) });
      }
      opc.sort((a, b) => b.nota - a.nota); if (opc[0]) mini.push(opc[0]);
    }
    const out = [], usos = {};
    const pares = [];
    for (let i = 0; i < mini.length; i++) for (let j = i + 1; j < mini.length; j++) {
      const a = mini[i], b = mini[j]; if (Math.abs(Date.parse(a.p.hora) - Date.parse(b.p.hora)) > 20 * 60000) continue;
      const prob = a.pr * b.pr, cuota = a.cu * b.cu * topeDe([...a.ps, ...b.ps].map(x => x.e)); pares.push({ a, b, prob, cuota, ev: prob * cuota - 1 });
    }
    pares.sort((x, y) => y.ev - x.ev || y.prob - x.prob);
    for (const x of pares) {
      if ((usos[x.a.p.id] || 0) >= 2 || (usos[x.b.p.id] || 0) >= 2) continue;
      usos[x.a.p.id] = (usos[x.a.p.id] || 0) + 1; usos[x.b.p.id] = (usos[x.b.p.id] || 0) + 1;
      const ps = [...x.a.ps, ...x.b.ps];
      out.push({ tipo: "techito", titulo: "Techito doble", emoji: "🎯", p: x.a.p, ps: [x.a.p, x.b.p], patas: ps.map(y => y.e), pr: ps.map(y => y.pr), cs: ps.map(y => y.c), cuota: x.cuota, ind: x.prob, prob: x.prob, ev: x.ev, mismo: false, bloques: [{ p: x.a.p, cuota: x.a.cu, pr: x.a.pr }, { p: x.b.p, cuota: x.b.cu, pr: x.b.pr }] });
      if (out.length >= 3) break;
    }
    return out;
  }
  /* 🧲 Cash out (21/12): como los tickets que más cobraste. En cada partido un Crear Apuesta de 3 patas MUY seguras de
     línea baja (faltas cometidas, faltas recibidas, barridas, al arco y remates 1+/2+), de titulares, con ≥70% en los
     últimos 10 y ≥65% en los últimos 40; y 3–4 partidos del MISMO horario combinados. No apunta a ganarlo entero:
     apunta a que los bloques se cumplan temprano y el cash out suba. Backtest con 24.445 jugadores (~40 partidos c/u):
     los bloques salen 59% (el historial decía 70% → se ajusta ×0.945 por pata); 4 bloques: 13% enteras, 33% 3 de 4. */
  const CO_ST = ["faltas", "recibidas", "entradas", "al_arco", "remates"];
  function armarCashout(D, todos) {
    const bloques = [], DEP = porPartido(todos);
    for (const p of D.partidos || []) {
      const porJ = {};
      for (const e of DEP.get(p.id) || []) {
        if (!CO_ST.includes(e.s) || e.L > 1.5 || e.j.tit === 0 || e.j.baja || e.j.pos === "POR") continue;
        const w10 = e.W[10], w40 = e.W[40]; if (!w10 || !w40 || w10.pct == null || w40.pct == null || w10.n < 6) continue;
        if (w10.pct < 0.7 || w40.pct < 0.65) continue;
        const pr = (0.5 * w10.pct + 0.5 * w40.pct) * 0.945, c = e.betano || e.b365 || null;
        const x = { e, pr, c, ce: c || Math.max(1.08, 0.92 / pr) };
        // por jugador: la línea más alta que sigue siendo muy segura (paga más), si no la más segura
        const k = e.j.id, y = porJ[k];
        if (!y || (x.e.L > y.e.L && x.pr >= 0.62) || (x.e.L === y.e.L && x.pr > y.pr)) porJ[k] = x;
      }
      const L = Object.values(porJ).sort((a, b) => b.pr - a.pr).slice(0, 3);
      if (L.length < 3) continue;
      const pr = L.reduce((a, x) => a * x.pr, 1), cu = L.reduce((a, x) => a * x.ce, 1);
      bloques.push({ p, ps: L, pr, cuota: cu, h: Date.parse(p.hora) });
    }
    bloques.sort((a, b) => a.h - b.h);
    const out = [], usados = new Set();
    for (let i = 0; i < bloques.length; i++) {
      const mismo = bloques.filter(b => Math.abs(b.h - bloques[i].h) <= 20 * 60000 && !usados.has(b.p.id)).sort((a, b) => b.pr - a.pr);
      if (mismo.length < 3) continue;
      const elig = mismo.slice(0, 4); elig.forEach(b => usados.add(b.p.id));
      const patas = elig.flatMap(b => b.ps.map(x => x.e));
      out.push({ tipo: "cashout", titulo: "Cash out", emoji: "🧲", p: elig[0].p, ps: elig.map(b => b.p), patas, pr: elig.flatMap(b => b.ps.map(x => x.pr)), cs: elig.flatMap(b => b.ps.map(x => x.c)),
        cuota: elig.reduce((a, b) => a * b.cuota, 1) * topeDe(patas), est: elig.some(b => b.ps.some(x => !x.c)), prob: elig.reduce((a, b) => a * b.pr, 1), ind: elig.reduce((a, b) => a * b.pr, 1),
        ev: 0, mismo: false, bloques: elig.map(b => ({ p: b.p, cuota: b.cuota, pr: b.pr })),
        tres: (() => { const q = elig.map(b => b.pr); let s = 0; for (let k = 0; k < q.length; k++) s += q.reduce((a, v, i) => a * (i === k ? 1 - v : v), 1); return s; })() });
      if (out.length >= 3) break;
    }
    return out;
  }
  /* ---------- Arqueros exigidos (en prueba desde el 22/12) ----------
     Atajadas esperadas = promedio entre lo que el rival patea al arco (últ. 10, ×0,68) y lo que viene atajando el arquero
     (últ. 15 de titular), los dos arrimados a la media. La tabla es lo que REALMENTE hicieron 3.053 arqueros (ago–dic 2026)
     según ese número: no usa cuotas ni promete ganancia; sirve para saber desde qué cuota tendría sentido. */
  const EX_C = [2.6, 3.15, 3.45, 3.72, 4.1], EX_T = { 3: [50, 57, 66, 68, 78], 4: [31, 37, 48, 52, 60], 5: [17, 22, 30, 33, 48], 6: [7, 13, 17, 21, 36], 7: [4, 6, 10, 11, 22] };
  function probAtaj(esp, n) { const t = EX_T[n]; if (!t || esp == null) return null; if (esp <= EX_C[0]) return t[0] / 100; for (let i = 1; i < EX_C.length; i++) if (esp <= EX_C[i]) return (t[i - 1] + (t[i] - t[i - 1]) * (esp - EX_C[i - 1]) / (EX_C[i] - EX_C[i - 1])) / 100; return t[t.length - 1] / 100 }
  function esperadoArq(p, j) {
    const riv = p.eq[1 - j.eq], a = riv && riv.res && riv.res.al_arco && riv.res.al_arco[0], n = Math.min(10, (riv && riv.pj) || 0), at = j._s && j._s.atajadas; if (a == null || n < 4 || !at) return null;
    const mio = at.filter((v, i) => v != null && (!j._ti || j._ti[i] !== false)).slice(0, 15); if (mio.length < 4) return null;
    return ((a * n + 4 * 4.3) / (n + 4) * 0.68 + (mio.reduce((x, y) => x + y, 0) + 12) / (mio.length + 4)) / 2;
  }
  function armarExigidos(D, todos) {
    const lista = [];
    for (const p of D.partidos || []) for (const j of p.j || []) {
      if (j.pos !== "POR" || !j.tit || j.baja) continue; const esp = esperadoArq(p, j); if (esp == null || esp < 3.3) continue;
      const lin = [3, 4, 5, 6, 7].map(n => { const pr = probAtaj(esp, n), e = todos.find(e => e.p === p && e.j === j && e.s === "atajadas" && e.L === n - 0.5), q = p.q && p.q["atajadas|" + (n - 0.5)] && p.q["atajadas|" + (n - 0.5)][String(j.id)], c = (e && (e.b365 || e.betano)) || (q && (q[0] || q[1])) || null; return { n, pr, min: 1 / pr * 1.05, c, e } });
      lista.push({ p, j, esp, lin });
    }
    lista.sort((a, b) => b.esp - a.esp);
    // 2 o 3 del mismo horario (±20 min), partidos distintos, a 5+
    const combos = [], us = new Set();
    for (const x of lista) { if (us.has(x.p.id)) continue; const g = [x]; for (const y of lista) if (y !== x && !us.has(y.p.id) && !g.some(z => z.p.id === y.p.id) && Math.abs(Date.parse(y.p.hora) - Date.parse(x.p.hora)) <= 20 * 60000 && g.length < 3) g.push(y);
      if (g.length < 2) continue; g.forEach(z => us.add(z.p.id)); const l = g.map(z => z.lin.find(q => q.n === 5)), pr = l.reduce((a, q) => a * q.pr, 1); combos.push({ xs: g, pr, min: 1 / pr * 1.1, c: l.every(q => q.c) ? l.reduce((a, q) => a * q.c, 1) : null }) }
    return { lista, combos };
  }

  /* ---------- Arqueros de Armados (26/12) ----------
     Los tickets de arqueros que cobró Jhoan: el del equipo más débil, casi siempre visitante, contra uno que lo bombardea, a líneas que pagan
     entre 2 y 5. Atajadas esperadas con: lo que patea al arco el rival (en general y en esa sede), lo que le patean a su equipo, lo que ataja él,
     quién es favorito y si es visitante; después se mezcla con la cuota. Ajustado con 10.985 arqueros (ago 25–dic 26) y probado cruzando
     temporadas con cuotas de cierre de bet365: 199 dobles, $115 ±39 de cada $100, salen 14 de cada 100 (antes 3 de cada 100). */
  const AQ = { b: [-0.1501, 0.3362, 0.1621, 0.1615, 0.2263, 0.1561, -0.022, 0.0835], k: 15.654, w: [-0.066, 0.6187, 0.3655], min: 0.3, v: 1, cmin: 1.7 };
  const COPA_EU = p => /champions|europa|conference/i.test(p.liga || "") && !/afc|caf|concacaf|asia|women|femen/i.test(p.liga || "");
  // Cuánto mejor es el rival, en puntos tipo Elo: de las cuotas 1X2 si están; si no, de la diferencia de gol (dentro de la misma liga)
  function favRival(p, ie) {
    const l = p.eq.findIndex(e => e.local), loc = l < 0 ? 0 : l;
    if (p.ml && p.ml.every(c => c > 1)) { const [a, b, c] = p.ml.map(x => 1 / x), t = a + b + c, el = (a + b / 2) / t, r = ie === loc ? 1 - el : el; return Math.max(-450, Math.min(450, 400 * Math.log10(r / (1 - r)))) }
    if (COPA_EU(p)) return null; // equipos de ligas distintas: sin 1X2 no se puede comparar
    const g = e => { const x = e.res && e.res.goles, n = Math.min(10, e.pj || 0); return x && x[0] != null && x[1] != null ? (x[0] - x[1]) * n / (n + 3) : null }, a = g(p.eq[1 - ie]), b = g(p.eq[ie]);
    return a == null || b == null ? null : Math.max(-450, Math.min(450, 115.9 * (a - b) + (ie === loc ? -62.9 : 62.9)));
  }
  function arqEspera(p, j) {
    const riv = p.eq[1 - j.eq], mio = p.eq[j.eq], at0 = j._s && j._s.atajadas, x = e => (e.res && e.res.al_arco) || [], n = e => Math.min(10, e.pj || 0); if (x(riv)[0] == null || x(mio)[1] == null || n(riv) < 4 || !at0) return null;
    const at = at0.filter((v, i) => v != null && (!j._ti || j._ti[i] !== false)).slice(0, 15), de = favRival(p, j.eq), vis = mio.local ? 0 : 1; if (at.length < 4 || de == null) return null;
    const s = riv.sede && riv.sede.al_arco && riv.sede.al_arco[0], ns = s == null ? 0 : Math.min(8, riv.nSede || 0), rv = (x(riv)[0] * n(riv) + 17.2) / (n(riv) + 4), rs = ((s || 0) * ns + 17.2 * (vis ? 1.1 : 0.9)) / (ns + 4), ag = (x(mio)[1] * n(mio) + 17.2) / (n(mio) + 4), q = de / 200, B = AQ.b;
    return Math.exp(B[0] + B[1] * Math.log(rv) + B[2] * Math.log(rs) + B[3] * Math.log(ag) + B[4] * Math.log((at.reduce((a, b) => a + b, 0) + 12) / (at.length + 4)) + B[5] * q + B[6] * Math.max(0, q) ** 2 + B[7] * vis);
  }
  // Chance de llegar a n atajadas (binomial negativa) mezclada con la que da la cuota
  function arqProb(l, n, c) { const p = AQ.k / (AQ.k + l); let t = p ** AQ.k, s = 0; for (let i = 0; i < n; i++) { s += t; t *= (AQ.k + i) / (i + 1) * (1 - p) } const f = q => Math.log(q / (1 - q)), z = Math.min(0.99, Math.max(0.002, 1 - s)); return 1 / (1 + Math.exp(-(AQ.w[0] + AQ.w[1] * f(z) + AQ.w[2] * f(1 / c)))) }
  // Championship afuera (1/1, lo pidió Jhoan): 290 arqueros a 3+/4+/5+ devolvieron $80 ±8 de cada $100, igual en las dos mitades; el resto, $100 (1.818)
  const ARQ_SIN = new Set([48]);
  function arqArmados(todos) {
    const M = new Map();
    for (const e of todos) { if (e.s !== "atajadas" || !e.j.tit || e.j.baja || ARQ_SIN.has(+e.p.ligaId)) continue; const n = e.L + 0.5, c = e.b365; if (n < 3 || n > 7 || !c || c < AQ.cmin) continue; const l = arqEspera(e.p, e.j); if (l == null) continue;
      const pr = arqProb(l, n, c), v = pr * c, k = e.p.id + "|" + e.j.id; if (pr < AQ.min || v < AQ.v) continue; if (!M.has(k) || M.get(k).v < v) M.set(k, { e, c, pr, v }) }
    return [...M.values()].sort((a, b) => COPA_EU(b.e.p) - COPA_EU(a.e.p) || b.v - a.v);
  }

  /* ---------- Tus formatos (22/12) ----------
     Las formas que se repiten en tus tickets cobrados, con lo que pasó al jugarlas TODAS del 8 al 21/12 con cuotas de bet365
     (200 partidos). Se muestran para que elijas, no como recomendación: cada una dice si la cuota paga o no. */
  // Chance calibrada con 5.757 patas reales (8–21/12): pesa mucho más la cuota de la casa que el historial. Probada en la
  // segunda semana, prometió 23,8% donde salió 23,5%. `j` = cuánto más salen juntas que por separado (también medido).
  const logit = p => Math.log(p / (1 - p));
  function probCal(e, c) { const a = e.W[10].pct, b = e.W[40].pct; if (a == null || b == null || !c) return null; const m = Math.min(0.95, Math.max(0.03, 0.55 * a + 0.45 * b)); return 1 / (1 + Math.exp(-(-0.232 + 0.228 * logit(m) + 0.753 * logit(1 / c)))) }
  const FORMATOS = [
    { k: "rem3", t: "3 de remates, mismo equipo", e: "🎯", n: 3, mismo: 1, ok: e => e.s === "remates" && (e.L === 2.5 || e.L === 3.5), min: 12, max: 250, j: 1.96, real: { sale: 2, roi: -26 } },
    { k: "rem2", t: "2 de remates altos, mismo equipo", e: "💥", n: 2, mismo: 1, ok: e => e.s === "remates" && e.L >= 3.5, min: 12, max: 250, j: 1.27, real: { sale: 2.8, roi: -36 } },
    { k: "arco3", t: "3 de al arco 2+, mismo partido", e: "🥅", n: 3, mismo: 0, ok: e => e.s === "al_arco" && e.L === 1.5, min: 12, max: 250, j: 1.27, real: { sale: 0.9, roi: -39 } }];
  function armarFormatos(D, todos) {
    const out = [], DEP = porPartido(todos);
    for (const f of FORMATOS) {
      const l = [];
      for (const p of D.partidos || []) for (const lado of f.mismo ? [0, 1] : [null]) {
        const c = (DEP.get(p.id) || []).filter(e => e.p === p && f.ok(e) && (lado == null || +e.j.eq === lado) && !e.j.baja && e.n >= 6 && (e.j.pos === "DEL" || e.j.pos === "MED")).map(e => { const c = e.b365 || e.betano, pr = c && c >= 1.6 && c <= 11 ? probCal(e, c) : null; return pr ? { e, c, pr } : null }).filter(Boolean);
        c.sort((a, b) => b.pr - a.pr); const m = c.slice(0, 12); let best = null;
        const ver = ps => { if (new Set(ps.map(x => x.e.j.id)).size < f.n) return; const cu = ps.reduce((a, x) => a * x.c, 1); if (cu < f.min || cu > f.max) return; const pr = Math.min(0.5, ps.reduce((a, x) => a * x.pr, 1) * f.j), v = pr * (ps.some(x => !x.e.j.tit) ? 0.7 : 1); if (!best || v > best.v) best = { ps, cu, pr, v } };
        for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { if (f.n === 2) ver([m[i], m[j]]); else for (let k = j + 1; k < m.length; k++) ver([m[i], m[j], m[k]]) }
        if (best) l.push({ tipo: "formato", fk: f.k, titulo: f.t, emoji: f.e, p, ps: [p], patas: best.ps.map(x => x.e), pr: best.ps.map(x => x.pr), cs: best.ps.map(x => x.c), cuota: best.cu * topeDe(best.ps.map(x => x.e)), mult: best.cu, ind: best.ps.reduce((a, x) => a * x.pr, 1), prob: best.pr, ev: best.pr * best.cu * topeDe(best.ps.map(x => x.e)) - 1, mismo: true, real: f.real, sinTit: best.ps.filter(x => !x.e.j.tit).map(x => x.e.j.n) });
      }
      l.sort((a, b) => b.prob - a.prob); out.push(...l.slice(0, 4));
    }
    return out;
  }

  /* ---------- Para cobrar (22/12) ----------
     Dobles de remates de partidos distintos que arrancan juntos, pensadas para cerrar con cash out. Chance de cada pata: ritmo de
     titular (últ. 20) + cuota de bet365 + cuánto deja rematar el rival. Ajustada con 1.971 partidos (14/8–21/12). Entran las que
     valen al menos su cuota (chance × cuota ≥ 1). En la parte que el ajuste no vio: sueltas $100 de cada $100; dobles cerradas
     al 60' $147 ($125 si la casa ofrece 15% menos). El cash out está ESTIMADO, no son ofertas reales. Triples: no aguantaron. */
  const PR_REM = { DEL: 2.4, MED: 1.3, DEF: 0.6 }, COB = { v: 1, min: 1.5, max: 9, pmin: 6, pmax: 400 };
  function chanceRem(e, c) {
    const pr = PR_REM[e.j.pos], R = e.p.eq[1 - e.j.eq], q = R && R.res && R.res.remates && R.res.remates[1]; if (!pr || !c || q == null) return null;
    const S = (e.j._v && e.j._v.remates) || (e.j._s && e.j._s.remates); if (!S) return null;
    const t = S.filter((v, i) => v != null && e.j._ti && e.j._ti[i]).slice(0, 20); if (t.length < 4) return null;
    const m = (t.reduce((a, b) => a + b, 0) + pr * 4) / (t.length + 4), h = Math.min(0.97, Math.max(0.02, poisMas(m, e.L))), n = Math.min(10, R.pj || 10), riv = (q * n + 13.97 * 5) / (n + 5) / 13.97;
    return 1 / (1 + Math.exp(-(-0.125 + 0.341 * logit(h) + 0.67 * logit(1 / c) + 0.89 * Math.log(riv))));
  }
  /* Simples (23/12): una por jugador, solo remates, con chance × cuota de bet365 de 1 o más, ordenadas por ese valor.
     La regla anterior (puntaje de Kelly con el acierto crudo) ponía arriba lo que peor rendía: 10 primeras $61 de cada $100.
     Prueba: 1.971 partidos, cuota 1,3–5 → $109 en la mitad del ajuste y $111 (±14) en la no vista. Con las cuotas que mostró la
     app del 8 al 21/12: $99 (±25) contra $77 (±9) de la anterior. En al arco, faltas y barridas la cuenta no se sostuvo. */
  const SIM = { v: 1, min: 1.3, max: 5 };
  function armarSimples(todos) {
    const M = new Map();
    for (const e of todos) { if (e.s !== "remates" || !e.j.tit || e.j.baja) continue; const c = e.b365; if (!c || c < SIM.min || c > SIM.max) continue;
      const pr = chanceRem(e, c); if (!pr || pr * c < SIM.v) continue; e.vale = { pr, c, v: pr * c }; const k = e.p.id + "|" + e.j.id; if (!M.has(k) || M.get(k).vale.v < e.vale.v) M.set(k, e) }
    return [...M.values()].sort((a, b) => b.vale.v - a.vale.v);
  }
  /* Armados (24/12): dobles y triples para cobrar al triplicar. Probados con 4.455 partidos (dic 25–dic 26) y cuotas de cierre:
     dobles (valor ≥ 0,92) $112 ±25 de cada $100 en 522; triples (valor ≥ 0,95) $115 ±44 en 118, ninguna llegó al verde.
     Cada jugador va a lo sumo en una doble y una triple. */
  /* Suplente+ por liga (24/12). bet365 no publica la lista: vale el cartelito del mercado. 1 = visto en tickets de Jhoan o publicado
     (Premier, Copa de la Liga, LaLiga, Serie A, Bundesliga, Ligue 1, Champions, Europa, copas de Italia); 0 = visto SIN (Turquía, Arabia; Championship, Escocia y Bélgica confirmadas por Jhoan el 24/12).
     El resto queda sin confirmar y no entra en Armados: sin Suplente+ las mismas dobles bajan de $110 a $91 de cada $100.
     FB_SS = lo que el usuario confirmó mirando bet365 ({ ligaId: 1|0 }). */
  const SS_BASE = { 47: 1, 133: 1, 87: 1, 55: 1, 54: 1, 53: 1, 42: 1, 73: 1, 141: 1, 222: 1, 71: 0, 536: 0, 48: 0, 64: 0, 40: 0, 113: 0 };
  // Betano: "Suplente de Oro" (flecha dorada). Visto en capturas: Premier, LaLiga, Supercopa italiana y Championship sí; Escocia y Bélgica no.
  const SS_BT = { 47: 1, 87: 1, 222: 1, 48: 1, 64: 0, 40: 0, 113: 1 };
  const conSS = (p, casa) => { const b = casa === "Betano", u = (globalThis.FB_SS || {})[(b ? "b" : "") + p.ligaId]; return u != null ? u : (b ? SS_BT : SS_BASE)[p.ligaId] };
  // Primero los de bet365; después los que solo tienen suplente en Betano (con al menos un partido de esas ligas), con la cuota de Betano
  function armarArmados(D, todos) { return [...armarBase(D, todos), ...armarMixtos(D, todos), ...armarSonadoras(D, todos), ...armarDosYDos(D, todos)] }
  /* Mixtos (27/12, idea de Jhoan: cobró Rashford 2+ con Ndoye, Gibbs-White y Delap 1+ @11,75): uno a 2+ al arco y tres a 1+,
     del mismo partido y con jugadores de los dos equipos. Probado en 218 partidos (9–26/12) con las cuotas de cada día y titulares
     reales: esa forma queda cerca de empatar (sale 7 de cada 100 a ~@15); 2 a 2+ devolvió $45 de cada $100 y 3 a 2+ nada (0 de 38).
     Mejora cuando los dos equipos reciben 4,5+ al arco por partido (20 partidos): por eso van primero. Muestra chica: se mide sola. */
  const MX = { h2: 0.3, h1: 0.5, c2: 2, c1: 1.4, f: 0.93, abre: 4.5, tope: 4 };
  function armarMixtos(D, todos) {
    const out = [], X = new Map();
    for (const e of todos) { if (e.s !== "al_arco" || e.L !== 0.5 && e.L !== 1.5 || !e.j.tit || e.j.baja) continue;
      const S = (e.j._s && e.j._s.al_arco) || [], t = S.filter((v, i) => v != null && e.j._ti && e.j._ti[i]); if (t.length < 8) continue;
      const u = t.slice(0, 10), h = u.filter(v => v > e.L).length / u.length; if (h < (e.L === 1.5 ? MX.h2 : MX.h1)) continue;
      if (!X.has(e.p.id)) X.set(e.p.id, []); X.get(e.p.id).push({ e, h, k: Math.round(h * u.length), m: u.length }) }
    for (const l of X.values()) { const p = l[0].e.p; let best = null;
      const rec = p.eq.map(q => q.res && q.res.al_arco && q.res.al_arco[1]), abre = rec.every(v => v >= MX.abre);
      for (const casa of ["bet365", "Betano"]) { if (conSS(p, casa) !== 1) continue; const cu = e => casa === "Betano" ? e.betano : e.b365, val = x => x.h * cu(x.e), ord = (L, min) => l.filter(x => x.e.L === L && cu(x.e) >= min).sort((a, b) => val(b) - val(a));
        const A = ord(1.5, MX.c2).slice(0, 5), B = ord(0.5, MX.c1).slice(0, 9);
        for (const a of A) { const b = B.filter(x => x.e.j.id !== a.e.j.id); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) for (let k = j + 1; k < b.length; k++) {
          const g = [a, b[i], b[j], b[k]]; if (new Set(g.map(x => +x.e.j.eq)).size < 2) continue;
          const v = g.reduce((m, x) => m * val(x), MX.f); if (!best || v > best.v) best = { k: "mixto", n: 4, casa, abre, v, cuota: g.reduce((m, x) => m * cu(x.e), MX.f), ps: g.map(() => p), patas: g.map(x => x.e), hs: g.map(x => [x.k, x.m]), cs: g.map(x => cu(x.e)) } } } }
      if (best) out.push(best) }
    return out.sort((a, b) => b.abre - a.abre || b.v - a.v).slice(0, MX.tope);
  }
  /* Soñadoras (30/12, idea de Jhoan: tres del mismo partido a cuota alta para cerrar temprano). Tres titulares a 4+ remates, los de
     mejor acierto × cuota y que lo hayan hecho 2 de sus últimos 10 al menos, en los dos partidos del día donde los equipos reciben más
     remates. OJO: en 24 tickets (9–27/12) volvían $149 de cada $100, pero con la muestra grande (ago–dic, ligas con suplente, cash
     estimado, cerrando al triplicar o al 60') fueron $75 ±32 en 57 tickets. Por eso está "en prueba" y sin plata.
     Se mide sola en la auditoría (arm_sonadora). */
  const SO = { min: 2.2, max: 10, f: 0.88, lo: 15, hi: 400, dia: 2 };
  const esSonadora = l => l.length === 3 && l.every(x => x.s === "remates" && +x.L === 3.5) && l[0].mid != null && new Set(l.map(x => String(x.mid))).size === 1;
  function armarSonadoras(D, todos) {
    const X = new Map(), dias = {}, out = [];
    for (const e of todos) { if (e.s !== "remates" || e.L !== 3.5 || !e.j.tit || e.j.baja) continue; if (!X.has(e.p.id)) X.set(e.p.id, []); X.get(e.p.id).push(e) }
    for (const l of X.values()) { const p = l[0].p; let best = null;
      for (const casa of ["bet365", "Betano"]) { if (conSS(p, casa) !== 1) continue; const cu = e => casa === "Betano" ? e.betano : e.b365;
        const g = l.filter(e => { const c = cu(e); return c >= SO.min && c <= SO.max && e.W[10].h >= 2 && ritmoCal(todos, p.id, e.j.id, "remates") != null }).sort((a, b) => b.hit * cu(b) - a.hit * cu(a)).slice(0, 3); if (g.length < 3) continue;
        const cuota = g.reduce((m, e) => m * cu(e), SO.f), v = g.reduce((m, e) => m * e.hit * cu(e), SO.f); if (!best || v > best.v) best = { k: "sonadora", n: 3, casa, v, cuota, ps: g.map(() => p), patas: g, cs: g.map(cu) } }
      if (!best) continue; best.abre = p.eq.reduce((m, q) => m + ((q.res && q.res.remates && q.res.remates[1]) || 0), 0);
      const d = new Date(Date.parse(p.hora) - 3 * 3600e3).toISOString().slice(0, 10); (dias[d] = dias[d] || []).push(best) }
    for (const l of Object.values(dias)) out.push(...l.sort((a, b) => b.abre - a.abre).slice(0, SO.dia).filter(t => t.cuota >= SO.lo && t.cuota <= SO.hi));
    return out;
  }
  /* Dos y dos (30/12, por la @126 que cobró Jhoan): dos jugadores a 2+ al arco en cada uno de dos partidos que arrancan juntos.
     Muestra grande (ago–dic, ligas con suplente, cash estimado, cerrando al triplicar o al 60'): $115 ±60 de cada $100 en 113 tickets;
     en todas las ligas $100 ±38 en 226. Promete pero no está probada: "en prueba" y sin plata. Cuatro del mismo partido dio $68 en 285. */
  function armarDosYDos(D, todos) {
    const PA = { DEL: 0.9, MED: 0.4, DEF: 0.18 }, T = [], H = b => Date.parse(b.p.hora), dias = {};
    for (const casa of ["bet365", "Betano"]) { const X = new Map(), cu = e => casa === "Betano" ? e.betano : e.b365;
      for (const e of todos) { if (e.s !== "al_arco" || e.L !== 1.5 || !e.j.tit || e.j.baja || !PA[e.j.pos] || conSS(e.p, casa) !== 1) continue; const c = cu(e); if (!c || c < 2.2 || c > 9) continue;
        const S = (e.j._v && e.j._v.al_arco) || (e.j._s && e.j._s.al_arco); if (!S) continue; const t = S.filter((v, i) => v != null && e.j._ti && e.j._ti[i]).slice(0, 20); if (t.length < 8) continue;
        const x = { e, c, v: poisMas((t.reduce((a, b) => a + b, 0) + PA[e.j.pos] * 4) / (t.length + 4), 1.5) * c }; if (!X.has(e.p.id)) X.set(e.p.id, []); X.get(e.p.id).push(x) }
      const B = [...X.values()].filter(l => l.length > 1).map(l => { const g = l.sort((a, b) => b.v - a.v).slice(0, 2); return { p: g[0].e.p, g, v: g[0].v * g[1].v } }).sort((a, b) => b.v - a.v), us = new Set();
      for (const b of B) { if (us.has(b)) continue; const d = B.find(y => y !== b && !us.has(y) && Math.abs(H(y) - H(b)) <= 20 * 60000); if (!d) continue; us.add(b); us.add(d);
        const g = [...b.g, ...d.g], cuota = g.reduce((m, x) => m * x.c, 0.92 * 0.92); if (cuota < 30 || cuota > 600) continue;
        T.push({ k: "dosydos", n: 4, casa, v: b.v * d.v, cuota, ps: g.map(x => x.e.p), patas: g.map(x => x.e), cs: g.map(x => x.c) }) } }
    const us = new Set(), out = []; for (const t of T.sort((a, b) => b.v - a.v)) { const d = new Date(Date.parse(t.ps[0].hora) - 3 * 3600e3).toISOString().slice(0, 10); if (t.ps.some(p => us.has(p.id)) || (dias[d] || 0) >= 2) continue; dias[d] = (dias[d] || 0) + 1; t.ps.forEach(p => us.add(p.id)); out.push(t) }
    return out;
  }
  function armarBase(D, todos) { return [...armarCasa(D, todos, "bet365"), ...armarCasa(D, todos, "Betano").filter(t => t.ps.some(p => conSS(p) !== 1))] }
  function armarCasa(D, todos0, casa) {
    const bt = casa === "Betano", cu = e => bt ? e.betano : e.b365;
    const todos = todos0.filter(e => e.s === "atajadas" ? !bt : conSS(e.p, casa) === 1);
    const M = new Map(), H = e => Date.parse(e.p.hora);
    for (const e of todos) { if (e.s !== "remates" || e.L !== 2.5 && e.L !== 3.5 || !e.j.tit || e.j.baja) continue; const c = cu(e); if (!c || c < 2 || c > 9) continue; if (bt && e.W[10].h < 2) continue; /* cuotas de Betano sin historial para probarlas: pido que lo haya hecho 2 de 10 al menos */
      const pr = chanceRem(e, e.b365 || c); if (!pr || pr * c < 0.92) continue; const k = e.p.id + "|" + e.j.id, x = { e, c, pr, v: pr * c }; if (!M.has(k) || M.get(k).v < x.v) M.set(k, x) }
    const L = [...M.values()].sort((a, b) => b.v - a.v), out = [];
    for (const [n, vm, lo] of [[3, 0.95, 20], [2, 0.92, 6]]) { const us = new Set(), C = L.filter(x => x.v >= vm);
      const pone = g => { const m = new Set(g.map(x => x.e.p.id)).size, cuota = g.reduce((a, x) => a * x.c, 1) * (m === n ? 1 : m === 1 ? 0.88 : 0.92); if (g.length < n || cuota < lo || cuota > 300) return; g.forEach(x => us.add(x));
        out.push({ n, cuota, ps: g.map(x => x.e.p), patas: g.map(x => x.e), cs: g.map(x => x.c), v: g.reduce((a, x) => a * x.v, 1) }) };
      if (n === 3) { const P = new Map(); for (const x of C) { if (!P.has(x.e.p.id)) P.set(x.e.p.id, []); P.get(x.e.p.id).push(x) } for (const g of P.values()) pone(g.slice(0, 3)) }
      for (const x of C) if (!us.has(x)) pone([x, ...C.filter(y => y !== x && !us.has(y) && Math.abs(H(y.e) - H(x.e)) <= 20 * 60000).slice(0, n - 1)]) }
    out.forEach(t => t.k = "remates");
    // Al arco 2+ (24/12): jugadores cuyo ritmo de titular (últ. 20) le gana a la cuota, de partidos distintos que arrancan juntos.
    // Con este mismo armado (24/12, 766 dobles): $100 ±19 de cada $100 cerrando al triplicar (87 la temporada pasada, 108 esta). Pedir 3/10 o más no cambia de forma clara.
    const PA = { DEL: 0.9, MED: 0.4, DEF: 0.18 }, AR = [];
    for (const e of todos) { if (e.s !== "al_arco" || e.L !== 1.5 || !e.j.tit || e.j.baja || !PA[e.j.pos]) continue; const c = cu(e); if (!c || c < 1.8 || c > 12) continue; if (bt && e.W[10].h < 2) continue;
      const S = (e.j._v && e.j._v.al_arco) || (e.j._s && e.j._s.al_arco); if (!S) continue; const t = S.filter((v, i) => v != null && e.j._ti && e.j._ti[i]).slice(0, 20); if (t.length < 4) continue;
      const pr = poisMas((t.reduce((a, b) => a + b, 0) + PA[e.j.pos] * 4) / (t.length + 4), 1.5); if (pr * c >= 1) AR.push({ e, c, pr, v: pr * c }) }
    const PO = bt ? [] : arqArmados(todos);
    for (const [k, X, lo] of [["al_arco", AR, 12], ["atajadas", PO, 6]]) { if (k === "al_arco") X.sort((a, b) => b.v - a.v); // los arqueros ya vienen ordenados: primero copas europeas
      for (const n of [3, 2]) { const us = new Set(); for (const x of X) { if (us.has(x)) continue; const g = [x];
        for (const y of X) if (g.length < n && !us.has(y) && !g.some(z => z.e.p.id === y.e.p.id) && Math.abs(H(y.e) - H(x.e)) <= 20 * 60000) g.push(y);
        const cuota = g.reduce((a, z) => a * z.c, 1); if (g.length < n || cuota < lo || cuota > 400) continue; g.forEach(z => us.add(z));
        out.push({ k, n, cuota, ps: g.map(z => z.e.p), patas: g.map(z => z.e), cs: g.map(z => z.c), v: g.reduce((a, z) => a * z.v, 1) }) } } }
    out.forEach(t => t.casa = casa); return out;
  }
  function armarCobrar(D, todos) {
    const M = new Map();
    for (const e of todos) { if (e.s !== "remates" || e.L < 1.5 || e.L > 3.5 || !e.j.tit || e.j.baja) continue; const c = e.b365; if (!c || c < COB.min || c > COB.max) continue;
      const pr = chanceRem(e, c); if (!pr || pr * c < COB.v) continue; const k = e.p.id + "|" + e.j.id, x = { e, c, pr, v: pr * c }; if (!M.has(k) || M.get(k).v < x.v) M.set(k, x) }
    const sueltas = [...M.values()].sort((a, b) => b.v - a.v), out = [], us = new Set();
    for (const x of sueltas) { if (us.has(x)) continue;
      const y = sueltas.find(y => y !== x && !us.has(y) && y.e.p.id !== x.e.p.id && Math.abs(Date.parse(y.e.p.hora) - Date.parse(x.e.p.hora)) <= 20 * 60000 && x.c * y.c >= COB.pmin && x.c * y.c <= COB.pmax); if (!y) continue;
      us.add(x); us.add(y); const ps = [x, y], prob = x.pr * y.pr, cuota = x.c * y.c;
      out.push({ tipo: "cobrar", titulo: "Doble para cobrar", emoji: "💸", p: x.e.p, ps: ps.map(z => z.e.p), patas: ps.map(z => z.e), pr: ps.map(z => z.pr), cs: ps.map(z => z.c), cuota, ind: prob, prob, ev: prob * cuota - 1, mismo: false }) }
    return { dobles: out, sueltas };
  }
  /* Cash out: bet365 ofrece ganancia posible ÷ cuota en vivo, y esa cuota lleva el margen de la casa. OF_Y = con qué chance la
     cobra la casa cuando la real es OF_X (medido con 1.971 partidos; en 15 capturas reales acertó la oferta con ~12% de error). */
  const OF_X = [0, .03, .06, .1, .15, .2, .3, .4, .5, .6, .7, .8, .9, 1], OF_Y = {
    remates: [0, .054, .094, .152, .218, .277, .401, .507, .614, .71, .807, .89, .945, 1], al_arco: [0, .055, .091, .141, .194, .25, .39, .494, .644, .705, .772, .848, .924, 1],
    faltas: [0, .034, .068, .113, .169, .243, .395, .553, .695, .781, .836, .891, .945, 1], recibidas: [0, .045, .09, .146, .226, .286, .404, .531, .665, .791, .883, .922, .961, 1],
    atajadas: [0, .026, .051, .098, .155, .215, .302, .437, .545, .659, .753, .848, .926, 1] }; OF_Y.entradas = OF_Y.recibidas;
  function chanceCasa(s, p) { const Y = OF_Y[s]; if (!Y) return p; for (let i = 1; i < OF_X.length; i++) if (p <= OF_X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (p - OF_X[i - 1]) / (OF_X[i] - OF_X[i - 1]); return 1 }
  // patas = [{ s, c: chance real, mid }]. Las que faltan en un mismo partido salen juntas un poco más que por separado (medido al min 55)
  function valorVivo(patas) {
    const g = {}; let p = 1, casa = 1; for (const x of patas) { p *= x.c; casa *= chanceCasa(x.s, x.c); if (x.c < 1 && (x.s === "remates" || x.s === "al_arco")) (g[x.mid + x.s] = g[x.mid + x.s] || []).push(x.c) }
    for (const l of Object.values(g)) if (l.length > 1) p *= l.length === 2 ? 1.17 : 1.3;
    return { p: Math.min(p, ...patas.map(x => x.c), 1), casa: Math.min(casa, 1) };
  }
  // Ritmo por partido que da una chance previa p de llegar a `nec` (para patas sin historial a mano)
  function ritmoDe(p, nec) { if (!(p > 0 && p < 1)) return null; let lo = 0.01, hi = 15; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (poisMas(m, nec - 1) < p) lo = m; else hi = m } return lo }

  // Ritmo calibrado de un jugador en un partido: sale de la línea con cuota de bet365 más cercana a 2,5 (el promedio crudo es optimista)
  function ritmoCal(todos, mid, pid, s) {
    let b = null; for (const e of todos || []) { if (e.s !== s || String(e.p.id) !== String(mid) || String(e.j.id) !== String(pid)) continue; const c = e.b365 || e.betano; if (!c || c < 1.15 || c > 15) continue; const d = Math.abs(Math.log(c / 2.5)); if (!b || d < b.d) b = { e, c, d } }
    if (!b) return null; const p = (s === "remates" && chanceRem(b.e, b.c)) || probCal(b.e, b.c); return p ? ritmoDe(p, b.e.L + 0.5) : null;
  }

  /* Chance en vivo: lo que venía haciendo (pesa como `k0` partidos) corregido por lo que lleva hoy. Ajustado con 105.080
     casos de ago–dic 2026: el que ya remató 2 veces sigue un poco por encima de su promedio, pero mucho menos de lo que parece. */
  const K0 = { remates: 8, al_arco: 16, faltas: 8, recibidas: 8, entradas: 8, atajadas: 4 };
  function chanceVivo(s, ritmo, lleva, falta, minuto) { if (falta <= 0) return 1; const f = Math.min(1, Math.max(0, minuto) / 94), k = K0[s] || 8; return poisMas((ritmo * k + lleva) / (k + f) * (1 - f), falta - 1) }

  function armarTecho(D, todos, lecturas) {
    const res = [], DEP = porPartido(todos);
    for (const p of D.partidos || []) {
      const lec = lecturas[p.id] || {}, deP = DEP.get(p.id) || [];
      for (const lado of [0, 1]) {
        const T = p.eq[lado], R = p.eq[1 - lado]; if (!T || !R) continue;
        // Ataque de un equipo, como tus tickets ganadores (Leipzig @151, Frosinone @150, Napoli @75): 3 o 4 delanteros o
        // mediocampistas del mismo equipo, solo remates 3+ o más, sin patas de relleno (defensores, 1+/2+, arqueros, al arco)
        const c = candTecho(deP, atacante(lado));
        if (c.length >= 3) res.push(...armarUnTecho(`Ataque de ${T.n}`, "🔥", c, true, lec, TECHO_ATAQUE));
      }
      // Partido abierto: los atacantes de los dos equipos, con las mismas reglas (como Feyenoord–Twente)
      const rem = candTecho(deP, e => atacante(0)(e) || atacante(1)(e));
      if (lec.abierto || rem.length >= 5) res.push(...armarUnTecho("Partido abierto", "⚡", rem, true, lec, TECHO_ATAQUE));
      // "Partido con roce" (faltas/barridas) salió: 0 de 65 en la auditoría del 8 al 19 de diciembre.
    }
    // Arqueros que van a trabajar (combinada entre partidos)
    const arqs = candTecho(todos, e => e.s === "atajadas").filter((x, i, a) => a.findIndex(y => y.e.p.id === x.e.p.id) === i);
    res.push(...armarUnTecho("Arqueros con trabajo", "🧤", arqs, false, null));
    // Sin repetir el mismo conjunto de patas
    const vistos = new Set();
    const unicos = res.filter(t => { const k = t.patas.map(e => e.j.id + e.s + e.L).sort().join(); if (vistos.has(k)) return false; vistos.add(k); return true; })
      .sort((a, b) => b.ev - a.ev || b.prob - a.prob);
    // Primero los de remates (de ahí sale tu plata); el roce y los arqueros, con cupo para que no tapen al resto
    // Auditoría 8–19 dic: "Partido con roce" 0 de 65 (−65u, solo 4 a una pata); "Ataque de…" 1 de 34 (+191u). Roce queda con 2 lugares.
    const cupo = { "Arqueros con trabajo": 2 }, usados = {};
    return unicos.filter(t => { const k = t.titulo; if (!(k in cupo)) return true; usados[k] = (usados[k] || 0) + 1; return usados[k] <= cupo[k]; })
      .sort((a, b) => (a.titulo in cupo) - (b.titulo in cupo) || b.ev - a.ev).slice(0, 12);
  }


  /* ---------- Combinadas: 2 o 3 simples fuertes de partidos distintos ----------
     Solo mercados que vienen funcionando (remates, al arco, barridas, faltas cometidas), probabilidad ≥55%,
     con valor y titulares. Una pata por partido (la de mejor puntaje), cuota total 2.5–8. */
  const COMB_ST = ["remates", "al_arco", "entradas", "faltas"];
  function armarCombinadas(picks) {
    // Hasta 3 candidatas por partido (las de mejor puntaje); cada combinada usa partidos distintos
    const porP = {};
    for (const e of picks) {
      if (!COMB_ST.includes(e.s) || e.hit * pesoPos(e) < 0.55 || e.clase !== "valor" || !e.j.tit || e.j.baja || !e.cuota || e.cuota < 1.25 || !posTiro(e)) continue;
      (porP[e.p.id] = porP[e.p.id] || []).push(e);
    }
    const legs = Object.values(porP).flatMap(l => l.sort((a, b) => b.pj.v - a.pj.v).slice(0, 3)).sort((a, b) => b.pj.v - a.pj.v).slice(0, 24);
    const arm = [];
    const prueba = patas => {
      const cuota = patas.reduce((a, e) => a * e.cuota, 1); if (cuota < 2.5 || cuota > 8) return;
      const prob = patas.reduce((a, e) => a * e.hit, 1), ev = prob * cuota - 1; if (ev <= 0) return;
      arm.push({ tipo: "comb", patas: patas.slice().sort((a, b) => new Date(a.p.hora) - new Date(b.p.hora)), cuota, prob, ev, ps: patas.map(e => e.p) });
    };
    for (let a = 0; a < legs.length; a++) for (let b = a + 1; b < legs.length; b++) {
      if (legs[a].p.id === legs[b].p.id) continue;
      prueba([legs[a], legs[b]]);
      for (let c = b + 1; c < legs.length; c++) if (legs[c].p.id !== legs[a].p.id && legs[c].p.id !== legs[b].p.id) prueba([legs[a], legs[b], legs[c]]);
    }
    // Las de más valor esperado, sin usar una misma pata en más de 2 combinadas
    arm.sort((x, y) => y.ev * Math.sqrt(y.prob) - x.ev * Math.sqrt(x.prob));
    const uso = {}, out = [];
    for (const t of arm) {
      if (t.patas.some(e => (uso[e.p.id + "|" + e.j.id] || 0) >= 2)) continue;
      t.patas.forEach(e => { const k = e.p.id + "|" + e.j.id; uso[k] = (uso[k] || 0) + 1; });
      out.push(t); if (out.length >= 8) break;
    }
    return out;
  }

  function ticket(p, patas, lec) {
    patas = patas.slice().sort((a, b) => a.edge - b.edge);
    const mult = patas.reduce((x, y) => x * y.cuota, 1), cuota = mult * topeDe(patas), prob = patas.reduce((x, y) => x * y.hit, 1);
    const resto = patas.slice(1);
    const c2 = resto.reduce((x, y) => x * y.cuota, 1) * topeDe(resto), p2 = resto.reduce((x, y) => x * y.hit, 1);
    const t = { p, patas, cuota, mult, prob, edge: prob - 1 / cuota, ev: prob * cuota - 1, debil: patas[0], sin: { cuota: c2, prob: p2, edge: p2 - 1 / c2 }, alin: patas.filter(e => e.alineada).length, lec };
    t.pj = puntajeTicket(t);
    return t;
  }
  // Compara la cuota real del Crear Apuesta con el producto de las cuotas sueltas
  function compararCA(t, ca) {
    if (!ca || ca <= 1) return null;
    const dif = ca / (t.mult || t.cuota) - 1;
    return { dif, edge: t.prob - 1 / ca, ev: t.prob * ca - 1, txt: dif < -0.01 ? `bet365 recorta ${Math.round(-dif * 100)}% por correlación` : dif > 0.01 ? `bet365 paga ${Math.round(dif * 100)}% más que las patas sueltas` : "bet365 paga lo mismo que las patas sueltas" };
  }

  /* ---------- Cashout en vivo ---------- */
  // patas: [{ necesita, lleva, ritmo (por partido), factor }]
  function cashoutVivo(patas, minuto, adicion, potencial, oferta) {
    const resta = Math.max(0, 90 + (adicion || 0) - (minuto || 0));
    const det = patas.map(x => {
      const falta = Math.max(0, (x.necesita || 0) - (x.lleva || 0));
      const lam = Math.max(0, (x.ritmo || 0) * resta / 90 * (x.factor || 1));
      const pr = falta <= 0 ? 1 : poisMas(lam, falta - 1);
      return { ...x, falta, lam, pr };
    });
    const prob = det.reduce((a, x) => a * x.pr, 1);
    const justo = potencial ? prob * potencial : null;
    let veredicto = null, cerrar = null;
    if (justo != null && oferta) {
      cerrar = oferta >= justo;
      veredicto = cerrar
        ? `La oferta (${Math.round(oferta / Math.max(justo, 1) * 100)}% del valor justo) vale más que seguir: cerrar tiene más valor.`
        : `El ticket vale más que la oferta (la oferta es ${Math.round(oferta / justo * 100)}% del valor justo): conviene aguantar. Cerrá igual si necesitás asegurar.`;
    }
    return { resta, det, prob, justo, veredicto, cerrar };
  }

  /* ---------- Equipos ---------- */
  function equipos(D, lecturas) {
    return (D.partidos || []).map(p => {
      const [A, B] = p.eq || []; if (!A || !B) return null;
      const filas = EQ_STATS.map(s => {
        const a = vol(A, s, 0), ac = vol(A, s, 1), b = vol(B, s, 0), bc = vol(B, s, 1);
        if (a == null || b == null || ac == null || bc == null) return null;
        const pa = (a + bc) / 2, pb = (b + ac) / 2;
        let tot = pa + pb;
        if (s === "tarjetas" && p.arb && p.arb.am) tot = (tot + p.arb.am) / 2;
        return { s, pa: r1(pa), pb: r1(pb), tot: r1(tot) };
      }).filter(Boolean);
      return { p, A, B, filas, lec: lecturas[p.id] };
    }).filter(Boolean);
  }

  function hora(iso) { try { return new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }); } catch (e) { return ""; } }
  function partidoTxt(p) { return (p.eq[0] ? p.eq[0].n : "?") + " vs " + (p.eq[1] ? p.eq[1].n : "?"); }

  /* ---------- Texto para Claude ---------- */
  function textoClaude(D, A, prompt) {
    const L = [];
    L.push(prompt.trim(), "", `=== DATOS DEL DÍA (robot LudoProps, ${D.fecha}, leídos ${new Date(D.ts).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}) ===`);
    L.push("Acierto con Suplente+ (como liquida bet365) en los últimos 10/20/40 partidos del jugador con su club actual. Edge = acierto de los últimos 40 − 1/cuota bet365. Valor > +3 pts, justa ±3, mala < −5. Cruce = lo que concede el rival en la sede de hoy contra la media de su liga.");
    const w = x => `${x.h}/${x.n}`;
    const fila = e => `- ${e.pj ? "[puntaje " + e.pj.v + "] " : ""}${e.j.n} (${e.p.eq[e.j.eq].n} vs ${e.p.eq[1 - e.j.eq].n}, ${hora(e.p.hora)}, ${e.p.liga}) · ${sel(e.s, e.L)} · L10 ${w(e.W[10])} · L20 ${w(e.W[20])} · L40 ${w(e.W[40])} (${pct(e.hit)})${e.WV[40] ? " · sin Suplente+ " + pct(e.WV[40].pct) : ""} · ${e.sedeTxt} ${w(e.sede)} · cuota ${e.cuota || "–"}${e.fuente === "tuya" ? " (cargada a mano)" : ""} · edge ${pts(e.edge)} · cruce: ${e.cr.lado}${e.alertas.length ? " · ⚠ " + e.alertas.join("; ") : ""}`;
    L.push("", "SIMPLES QUE VALEN SU CUOTA (remates, ordenadas por chance × cuota):"); A.picks.slice(0, 20).forEach(e => L.push(fila(e)));
    L.push("", "TICKETS (3 patas, mismo partido, cuota 8-30, probabilidad sin ajustar correlación):");
    A.tickets.slice(0, 8).forEach(t => L.push(`- [puntaje ${t.pj.v}] ${partidoTxt(t.p)} · cuota ${r2(t.cuota)} · prob ${pct(t.prob)} · edge ${pts(t.edge)}: ` + t.patas.map(e => `${e.j.n} ${sel(e.s, e.L)} @${e.cuota} (${pct(e.hit)})`).join(" + ")));
    L.push("", "ARQUEROS (LudoProps no publica cuotas de atajadas; 'valor desde' = cuota mínima para +3 pts):");
    A.arq.slice(0, 12).forEach(g => L.push(`- ${g.j.n} (${g.p.eq[g.j.eq].n} vs ${g.p.eq[1 - g.j.eq].n}, ${hora(g.p.hora)}) · cruce: ${g.cr.txt} · ` + g.evs.map(e => `${e.L + 0.5}+ ${pct(e.hit)} (valor desde ${e.desde ? r2(e.desde) : "–"}${e.cuota ? ", cuota " + e.cuota + " edge " + pts(e.edge) : ""})`).join(", ")));
    L.push("", "LECTURA DE PARTIDOS Y PROYECCIONES (local / visitante / total):");
    A.equipos.forEach(q => L.push(`- ${partidoTxt(q.p)} (${hora(q.p.hora)}, ${q.p.liga}): ${q.lec.tags.map(t => t.k).join(", ") || "sin sesgo claro"} · ` + q.filas.map(f => `${f.s} ${f.pa}/${f.pb}/${f.tot}`).join(" · ")));
    L.push("", "Usá StatsHub para confirmar alineaciones y cuotas actualizadas. Marcá como supuesto lo que no esté confirmado.");
    return L.join("\n");
  }


  /* ---------- Leer un ticket (texto de una captura de Betano/bet365) ---------- */
  const normT = x => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[øØ]/g, "o").replace(/ı/g, "i").replace(/İ/g, "I").replace(/[æÆ]/g, "ae").replace(/[ßẞ]/g, "ss").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase();
  const MERCADOS = [
    [/remates? (al arco|a puerta|a porteria)|tiros? (al arco|a puerta)|disparos? (al arco|a puerta)|shots? on target/, "al_arco"],
    [/remates?|tiros?|disparos?|shots?/, "remates"],
    [/faltas? (ganadas?|recibidas?|sufridas?|provocadas?)|fouls? (won|drawn)/, "recibidas"],
    [/faltas?( cometidas?)?|fouls?( committed)?/, "faltas"],
    [/tackles?|entradas?|barridas?/, "entradas"],
    [/atajadas?|paradas?|saves?/, "atajadas"],
    [/tarjetas?|amonestad|booked|carded/, "tarjetas"]
  ];
  // Distancia de edición chica para tolerar errores del OCR
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const tokIgual = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && dist(a, b) <= (Math.min(a.length, b.length) >= 6 ? 2 : 1));
  // ¿El nombre leído es este jugador? Todos los nombres del ticket tienen que estar (tolera errores del OCR,
  // nombres del medio de más y una inicial). Nunca alcanza con el apellido: "Keyliane Abdallah" no es "Islam Abdallah".
  const tokNom = x => normT(x).split(/[^a-z0-9]+/).filter(t => t.length > 1 && !/^\d+$/.test(t));
  function mismoJugador(leido, cand) {
    const a = Array.isArray(leido) ? leido : tokNom(leido), b = Array.isArray(cand) ? cand : tokNom(cand);
    if (!a.length || !b.length) return 0;
    if (b.length === 1 && b[0].length >= 4 && a.some(t => tokIgual(t, b[0]))) return 0.75; // jugador de un solo nombre ("Ewandro", "Fabiano")
    const ape = b.some(u => tokIgual(a[a.length - 1], u));
    // Con el apellido igual, un nombre acortado también vale: "Abde" = "Abdessamad", "Nico" = "Nicolás", "Alex" = "Alexander"
    const corto = (t, u) => t.length >= 3 && u.length >= 3 && (u.startsWith(t) || t.startsWith(u));
    const ok = a.filter((t, i) => b.some(u => tokIgual(t, u) || (ape && i < a.length - 1 && corto(t, u)))).length;
    if (!ape && !(a.length === 1 && ok)) return 0; // el apellido tiene que estar
    const falta = a.length - ok;
    if (falta > (a.length >= 3 ? 1 : 0)) return 0;
    return ok / a.length + ok / b.length * 0.3;
  }
  // Para el XI: ¿puede ser este jugador? Más permisivo (FotMob a veces lo lista con un solo nombre, "Ewandro").
  // Solo digo "no es titular" cuando no hay ningún parecido con nadie del XI.
  function puedeSer(leido, cand) {
    if (mismoJugador(leido, cand)) return true;
    const a = tokNom(leido).filter(t => t.length >= 4), b = tokNom(cand).filter(t => t.length >= 4);
    return a.some(t => b.some(u => tokIgual(t, u)));
  }
  const GEN_EQ = new Set(["club", "futbol", "football", "olympique", "sporting", "real", "united", "city", "athletic", "atletico", "deportivo", "union", "racing", "borussia", "calcio", "sport", "clube", "esporte", "sociedad", "royal", "dynamo", "dinamo"]);
  const tokEq = n => normT(n).split(/[^a-z0-9]+/).filter(t => t.length >= 4 && !GEN_EQ.has(t));
  // Ticket leído por Claude (JSON ordenado): misma salida que leerTicket, sin depender del OCR.
  // t = { casa, tipo, stake, cuota, pot, estado, cobro, boost, bloques:[{cuota, local, visitante, fecha}], patas:[{jugador, equipo, mercado, linea, bloque, anulada}] }
  function desdeClaude(t, A) {
    const num = v => v == null || v === "" ? null : +String(v).replace(/[^\d.,-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    const jugs = [], vistos = new Set(), parts = [];
    for (const e of A.todos) { const k = e.p.id + "|" + e.j.id; if (!parts.includes(e.p)) parts.push(e.p); if (vistos.has(k)) continue; vistos.add(k); jugs.push({ p: e.p, j: e.j, tk: tokNom(e.j.n) }); }
    const dia = d => new Date(new Date(d).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
    const eqIg = (a, b) => { const x = tokEq(a), y = tokEq(b); return x.some(w => y.some(z => w === z || (w.length >= 6 && z.length >= 6 && dist(w, z) <= 1))) };
    // Fecha del ticket: si la sé, el partido tiene que ser ese día (±1 por el horario); un "Paris FC" no es el PSG de otra fecha
    const cerca = (p, f) => !f || Math.abs(new Date(dia(p.hora)) - new Date(f)) <= 864e5;
    const partidoDe = bq => { if (!bq) return null;
      const ns = [bq.local, bq.visitante].filter(Boolean);
      let c = parts.filter(p => cerca(p, bq.fecha) && ns.filter(n => p.eq.some(e => eqIg(n, e.n))).length >= Math.min(2, ns.length));
      if (!c.length && bq.fecha) c = parts.filter(p => cerca(p, bq.fecha) && ns.some(n => p.eq.some(e => eqIg(n, e.n)))); // un solo equipo reconocido, pero el mismo día
      return c.length === 1 ? c[0] : c.length ? c.sort((a, b) => Math.abs(new Date(a.hora) - Date.now()) - Math.abs(new Date(b.hora) - Date.now()))[0] : null };
    // Sin partido reconocido solo busco entre jugadores de los equipos que nombra el ticket (y de esa fecha): nunca en toda la base
    const buscar = (nom, p, eqs, fecha) => { const tk = tokNom(nom); let mejor = null, emp = false;
      for (const x of jugs) { if (p && x.p !== p) continue; if (!p && (!eqs.length || !eqs.some(n => eqIg(n, x.p.eq[+x.j.eq].n)) || !cerca(x.p, fecha))) continue;
        if (x.tk.length === 1 && !p) continue; // un nombre solo ("Michael", "Matheus") únicamente dentro de su partido
        const sc = mismoJugador(tk, x.tk); if (!sc) continue;
        if (!mejor || sc > mejor.sc + 0.01) { mejor = { ...x, sc }; emp = false } else if (Math.abs(sc - mejor.sc) <= 0.01 && x.j.id !== mejor.j.id) emp = true }
      return mejor && !emp ? mejor : null };
    const bls = (t.bloques || []).map(b => ({ ...b, p: partidoDe(b) }));
    const patas = (t.patas || []).map(z => {
      const s = CORTO[z.mercado] ? z.mercado : z.mercado === "tarjeta" ? "tarjetas" : "remates", bq = bls[z.bloque || 0] || bls[0], p = bq && bq.p;
      const eqs = [z.equipo, bq && bq.local, bq && bq.visitante].filter(Boolean);
      const x = (p && buscar(z.jugador, p, [])) || buscar(z.jugador, null, eqs, bq && bq.fecha);
      const N = s === "tarjetas" ? 1 : z.linea ? +z.linea : null;
      const e = x ? A.todos.find(y => y.p.id === x.p.id && y.j.id === x.j.id && y.s === s && (s === "tarjetas" || y.L === N - 0.5)) || null : null;
      return { txt: z.jugador, nom: normT(z.jugador || ""), s, N, x, e, cuota: num(z.cuota), ctx: (x && x.p) || p || null, bloque: (z.bloque || 0) + 1, cBloque: bq ? num(bq.cuota) : null, anulada: !!z.anulada, sinSup: z.sup === false ? 1 : 0, eqTxt: eqs.join(" "), eqJug: z.equipo || "", fecha: (bq && bq.fecha) || null, resC: z.res === "ganada" ? 1 : z.res === "perdida" ? 0 : null, nulC: z.res === "anulada" ? 1 : 0, valC: z.valor != null && z.valor !== "" && !isNaN(+z.valor) ? +z.valor : null, claude: 1 };
    });
    const stake = t.stake != null ? String(t.stake) : null, pot = t.pot != null ? String(t.pot) : null;
    let cuota = num(t.cuota);
    if (!cuota && stake && pot && num(pot) > num(stake)) cuota = Math.floor(num(pot) / num(stake) * 100 + 0.01) / 100;
    // Sin cuota total en lo que se vio: producto de los bloques (Crear Apuesta) o de las selecciones (dobles, triples)
    if (!cuota) { const bc = bls.map(b => num(b.cuota)), pc = patas.map(q => q.cuota);
      if (bc.length && bc.every(v => v > 1)) cuota = Math.round(bc.reduce((a, v) => a * v, 1) * 100) / 100;
      else if (patas.length && pc.every(v => v > 1)) cuota = Math.round(pc.reduce((a, v) => a * v, 1) * 100) / 100; }
    const ok = patas.filter(q => q.e && !q.anulada), prob = ok.length ? ok.reduce((a, q) => a * q.e.hit, 1) : null;
    const mids = new Set(patas.map(q => q.ctx && q.ctx.id).filter(Boolean));
    const tipo = t.tipo || (patas.length <= 1 ? "Simple" : bls.length > 1 || mids.size > 1 ? "Combinada" : "Crear Apuesta");
    return { claude: 1, ofe: !t.estado && num(t.oferta) > 0 ? { v: num(t.oferta), momento: t.momento } : null, estado: t.estado || null, cobro: t.cobro != null ? String(t.cobro) : null, boost: t.boost || 0, bono: t.bono ? 1 : 0, aseg: t.asegurada ? 1 : 0, fechas: bls.map(b => b.fecha).filter(Boolean), casa: t.casa || "Otra", stake, pot, cuota, patas, prob, tipo, edge: prob != null && cuota ? prob - 1 / cuota : null };
  }
  // Primero con las fechas del ticket; si así reconoce menos jugadores (captura vieja con "Hoy"), sin fechas
  function leerTicket(txt, A) {
    const r = leerTicket0(txt, A, true); if (!r.fechas || r.fechaExplicita) return r; // con fecha escrita (13/12, vie 11 dic) no la ignoro
    const r2 = leerTicket0(txt, A, false), n = x => x.patas.filter(q => q.x).length;
    return n(r2) > n(r) ? r2 : r;
  }
  function leerTicket0(txt, A, usarFechas) {
    // Renglones cortados: "Ellertsson: 3+ Faltas" / "ganadas" → un solo renglón (si no, "Faltas" se lee como cometidas)
    const lineas = String(txt || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).reduce((a, l) => {
      if (a.length && /^(ganadas|recibidas|cometidas|totales|al arco|a puerta|a porter[ií]a)\b/i.test(normT(l))) a[a.length - 1] += " " + l; else a.push(l); return a }, []);
    const LN = lineas.map(normT), T = normT(txt);
    // Jugadores y partidos de los datos (uno por jugador y partido)
    // Fechas que muestra el ticket ("13/12/2026", "Vie 11 dic", "Hoy", "Mañana"): solo busco en partidos de esos días
    const fechas = new Set(), dia = d => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10), hoyD = new Date();
    for (const m of T.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/g)) fechas.add(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
    const MES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };
    for (const m of T.matchAll(/\b(?:lun|mar|mie|jue|vie|sab|dom)\w*\.?\s+(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/g)) fechas.add(`${hoyD.getFullYear()}-${String(MES[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")}`);
    const fechaExplicita = fechas.size > 0;
    if (/\bhoy\b/.test(T)) fechas.add(dia(hoyD)); if (/\bmanana\b/.test(T)) fechas.add(dia(new Date(hoyD.getTime() + 864e5)));
    const fechaOk = p => !usarFechas || !fechas.size || fechas.has(dia(new Date(p.hora)));
    const jugs = [], vistos = new Set(), parts = [];
    for (const e of A.todos) { if (!fechaOk(e.p)) continue; const k = e.p.id + "|" + e.j.id; if (!parts.includes(e.p)) parts.push(e.p); if (vistos.has(k)) continue; vistos.add(k); jugs.push({ p: e.p, j: e.j, tk: tokNom(e.j.n) }); }
    // Partido de cada renglón: los equipos aparecen en el encabezado de cada bloque ("Olympique Marseille / RC Celta de Vigo")
    const eqTk = parts.map(p => p.eq.map(q => tokEq(q.n)));
    const esPata = t => MERCADOS.some(([re]) => re.test(t));
    const eqIgual = (w, t) => w === t || (w.length >= 6 && t.length >= 6 && dist(w, t) <= 1);
    const enLinea = (i, tks) => !!LN[i] && !esPata(LN[i]) && tks.some(t => LN[i].split(/[^a-z0-9]+/).some(w => w.length >= 4 && eqIgual(w, t)));
    const ctx = new Array(lineas.length).fill(null);
    let cur = null;
    for (let i = 0; i < lineas.length; i++) {
      if (/creador de apuestas|crear apuesta/.test(LN[i])) cur = null; // bloque nuevo: el partido se vuelve a leer de su encabezado
      const cands = parts.map((p, k) => ({ p, a: enLinea(i, eqTk[k][0]), b: enLinea(i, eqTk[k][1]), a2: [i + 1, i + 2, i - 1].some(x => enLinea(x, eqTk[k][0])), b2: [i + 1, i + 2, i - 1].some(x => enLinea(x, eqTk[k][1])) })).filter(c => c.a || c.b);
      const dos = cands.filter(c => (c.a || c.a2) && (c.b || c.b2));
      if (dos.length === 1) cur = dos[0].p; else if (!dos.length && cands.length === 1) cur = cands[0].p;
      ctx[i] = cur;
    }
    const buscar = (nombre, p) => {
      const tk = tokNom(nombre); if (!tk.length) return null;
      let mejor = null, empate = false;
      for (const x of jugs) {
        if (p && x.p !== p) continue;
        const sc = mismoJugador(tk, x.tk); if (!sc) continue;
        if (!mejor || sc > mejor.sc + 0.01) { mejor = { ...x, sc }; empate = false } else if (Math.abs(sc - mejor.sc) <= 0.01 && x.j.id !== mejor.j.id) empate = true;
      }
      return mejor && !empate ? mejor : null;
    };
    // Umbral "N+": Betano lo pone en el renglón de arriba con un círculo que el OCR lee como 0/O ("04t+", "0o1t+", "O 3+")
    const umbral = t => {
      if (!t) return null; let a;
      if ((a = t.match(/(?:mas de|over)\s*(\d+)[.,]5/))) return +a[1] + 1;
      if ((a = t.match(/^\W*[0oq]*\s*(\d{1,2})\s*(?:t\s*\+?|\+|\*|#)/))) return +a[1];
      if ((a = t.match(/(?:^|[^\d.,$'])(\d{1,2})\s*\+/))) return +a[1];
      if (t.length <= 8 && (a = t.match(/^\W*[0o]\s?(\d)\s*[%9&]?\W*$/))) return +a[1]; // "03%", "039": el + leído como % o 9
      if (t.length <= 8 && (a = t.match(/^\W*[0o]\s?(\d)\b/))) return +a[1];
      // Último recurso: renglón corto con un solo número de 1-2 cifras (el "3+" con el + y el círculo ilegibles)
      if (t.length <= 12 && !/\d[:'.,]\d|\$|hoy|min/.test(t) && (a = t.match(/^[^\d]*?[0o]?(\d{1,2})[^\d]*$/)) && +a[1] >= 1 && +a[1] <= 15) return +a[1];
      return null;
    };
    const esBloque = t => /creador de apuestas|crear apuesta/.test(t);
    const cuotaFin = t => { const m = t && t.match(/\b(\d{1,3}[.,]\d{2})\s*\W{0,2}$/); return m ? +m[1].replace(",", ".") : null };
    const patas = [];
    let ultLeg = -1, bloque = 0, cBloque = null;
    lineas.forEach((l, i) => {
      const n = LN[i];
      if (esBloque(n)) { bloque++; cBloque = cuotaFin(l); return }
      // Subtítulo de bet365 ("Jugador - Remates", "Jugador suplente - Le harán falta", "Juagador alternativo - Faltas cometidas")
      if (/^\W*j\w{0,3}ga?dor(?:\s+(?:suplente|alternativo))?\s*[-–—:]/.test(n) || /^\W*(?:jugador\s+)?(?:suplente|alternativo)\s*[-–—]/.test(n)) return;
      for (const [re, s] of MERCADOS) {
        const m = n.match(re); if (!m) continue;
        let nom = n.slice(0, m.index).replace(/(?:^|\s)[0o]?\d{1,2}\s*[+t]+/g, " ").replace(/mas de \d+[.,]5/g, "").replace(/[^a-z\s'-]/g, " ").trim();
        nom = nom.replace(/^(?:[a-z]\s+)+/, ""); // viñeta leída como letra ("o Alexander…")
        if (tokNom(nom).length === 0 && i > 0 && !esBloque(LN[i - 1])) nom = LN[i - 1].replace(/[^a-z\s'-]/g, " ").trim();
        if (!tokNom(nom).length) break; // encabezado de mercado sin jugador
        // Umbral: en este renglón o entre la pata anterior y esta
        let N = s === "tarjetas" ? 1 : umbral(n.slice(m.index + m[0].length)) ?? umbral(n.slice(0, m.index));
        for (let k = i - 1; N == null && k > ultLeg && k >= i - 3; k--) N = umbral(LN[k]);
        const p = ctx[i] || ctx[Math.max(0, i - 1)];
        // Primero en el partido del bloque; si ahí no está, en todos (el nombre completo tiene que coincidir y ser único)
        const x = buscar(nom, p) || buscar(nom, null);
        // Cuota propia de la pata (simples sueltas); en un Creador de Apuestas las patas no tienen cuota
        let cq = null;
        for (const k of [i, i - 1, i - 2]) { if (k <= ultLeg || k < 0 || esBloque(LN[k])) break; const c = cuotaFin(lineas[k]); if (c && c >= 1.01) { cq = c; break } }
        ultLeg = i;
        const q = { txt: l, nom, s, N, x, e: null, cuota: cq, ctx: (x && x.p) || p || null, bloque, cBloque };
        if (x) {
          const evs = A.todos.filter(y => y.p.id === x.p.id && y.j.id === x.j.id && y.s === s);
          let e = N != null ? evs.find(y => y.L === N - 0.5) : null;
          if (!e && cq) { // sin "3+" legible: deduzco la línea por la cuota de esa pata
            const dif = y => Math.min(...[y.betano, y.b365].filter(Boolean).map(c => Math.abs(Math.log(c / cq))), 9);
            const mej = evs.filter(y => dif(y) < 0.12).sort((a, b) => dif(a) - dif(b))[0];
            if (mej) { e = mej; N = s === "tarjetas" ? 1 : mej.L + 0.5; }
          }
          q.e = e || null; q.N = N; q.porCuota = !!e && cq != null && !n.includes(N + "+");
        }
        if (!patas.some(z => z.e && q.e && z.e === q.e)) patas.push(q);
        break;
      }
    });
    // Partido de cada bloque mirando todo su tramo (bet365 pone los equipos abajo de las patas)
    { const ini = []; LN.forEach((t, i) => { if (esBloque(t)) ini.push(i) });
      ini.forEach((a, k) => { const b = k + 1 < ini.length ? ini[k + 1] : LN.length;
        const hits = parts.map((p, j) => { let A1 = false, B1 = false; for (let i = a; i < b; i++) { if (enLinea(i, eqTk[j][0])) A1 = true; if (enLinea(i, eqTk[j][1])) B1 = true } return { p, n: A1 + B1 } }).filter(h => h.n);
        const dos = hits.filter(h => h.n === 2), m = dos.length === 1 ? dos[0].p : !dos.length && hits.length === 1 ? hits[0].p : null; /* "Hamburgo" no es "Hamburger SV": con un equipo alcanza si es único */
        if (!m) return;
        for (const q of patas.filter(z => z.bloque === k + 1)) {
          if (q.x && q.x.p === m) continue;
          const y = buscar(q.nom, m);
          if (y) { q.x = y; q.e = A.todos.find(e => e.p.id === y.p.id && e.j.id === y.j.id && e.s === q.s && e.L === (q.N || 0) - 0.5) || null }
          else if (!q.x) q.ctx = m;
          if (q.x) q.ctx = q.x.p;
        } }) }
    // En un mismo Creador de Apuestas todas las patas son del mismo partido: si un jugador apareció en otro partido
    // (está en dos días distintos), lo vuelvo a buscar en el partido que comparten las demás
    for (const bq of new Set(patas.map(q => q.bloque))) {
      const qs = patas.filter(q => q.bloque === bq && q.x), cnt = new Map();
      qs.forEach(q => cnt.set(q.x.p, (cnt.get(q.x.p) || 0) + 1));
      const maj = [...cnt].sort((a, b) => b[1] - a[1])[0]; if (!maj || maj[1] < 2 || bq === 0) continue;
      for (const q of qs) { if (q.x.p === maj[0]) continue; const y = buscar(q.nom, maj[0]); if (!y) continue;
        q.x = y; q.ctx = y.p; q.e = A.todos.find(e => e.p.id === y.p.id && e.j.id === y.j.id && e.s === q.s && e.L === (q.N || 0) - 0.5) || null; }
    }
    // El OCR perdió el "3+" ("0.0", "0D"): lo deduzco de la cuota del Creador de Apuestas. Betano cobra un Creador
    // algo menos que el producto de las patas sueltas, así que tomo la línea (la misma para las que faltan) cuyo
    // producto queda apenas por encima de la cuota del bloque. Queda marcada como deducida para que la revises.
    for (const bq of new Set(patas.map(q => q.bloque))) {
      const qs = patas.filter(q => q.bloque === bq), falt = qs.filter(q => q.x && !q.e), cB = qs[0] && qs[0].cBloque;
      if (!falt.length || !cB || qs.some(q => !q.x)) continue;
      const cu = e => e && (e.betano || e.b365 || (e.hit > 0.02 ? 0.92 / e.hit : null)) || null, /* sin cuota: la justa por su acierto, con margen de casa */ base = qs.filter(q => q.e).reduce((a, q) => a && cu(q.e) ? a * cu(q.e) : null, 1);
      if (!base) continue;
      const evDe = (q, N) => A.todos.find(y => y.p.id === q.x.p.id && y.j.id === q.x.j.id && y.s === q.s && y.L === N - 0.5);
      const opc = [];
      for (let N = 1; N <= 8; N++) { const es = falt.map(q => evDe(q, N)); if (es.some(e => !cu(e))) continue; opc.push({ N, es, P: es.reduce((a, e) => a * cu(e), base) }); }
      const arriba = opc.filter(o => o.P >= cB * 0.97).sort((a, b) => a.P - b.P)[0];
      const elegido = arriba && arriba.P <= cB * 4 ? arriba : null;
      if (elegido) falt.forEach((q, i) => { q.e = elegido.es[i]; q.N = elegido.N; q.deducida = 1; });
    }
    // Un bloque de Creador con una sola pata: la cuota del bloque es la de esa pata
    for (const q of patas) if (!q.cuota && q.cBloque && patas.filter(z => z.bloque === q.bloque).length === 1) q.cuota = q.cBloque;
    const mids = [...new Set(patas.map(q => q.ctx && q.ctx.id).filter(Boolean))];
    const nBloq = new Set(patas.map(q => q.bloque).filter(b => b > 0)).size, tipo = patas.length <= 1 ? "Simple" : mids.length > 1 || nBloq > 1 || /\b(doble|triple|combinada|multiple)\b/.test(T) ? "Combinada" : "Crear Apuesta";
    // Monto, cuota total y ganancia potencial
    const aNum = x => +String(x).replace(/\./g, "").replace(",", ".");
    const plata = (re, mayor) => { for (let i = 0; i < lineas.length; i++) { const n = normT(lineas[i]); if (!re.test(n)) continue; const a = [...(lineas[i] + " " + (lineas[i + 1] || "")).matchAll(/\$\s*([\d.]+(?:,\d{1,2})?)/g)].map(m => m[1]); if (a.length) return mayor ? a.reduce((x, y) => aNum(y) > aNum(x) ? y : x) : a[0]; } return null; };
    let cuota = null;
    for (let i = 0; i < lineas.length && cuota == null; i++) {
      const n = normT(lineas[i]);
      if (n.length < 45 && /^.{0,10}?\b(simple|doble|triple|cuadruple|multiple|combinada|\d+ selecciones|crear apuesta|creador de apuestas)/.test(n)) { const sin$ = x => String(x || "").replace(/\$\s*[\d.,]+/g, ""), t = sin$(lineas[i]), t2 = sin$(lineas[i + 1]); const a = t.match(/\b(\d{1,4}[.,]\d{2})\b/) || t.match(/\b(\d{3,5})\b(?!\s*selecciones)/) || t2.match(/^\W*(\d{1,4}[.,]\d{2})\W*$/); if (a) cuota = a[1].includes(".") || a[1].includes(",") ? +a[1].replace(",", ".") : +a[1] / 100; }
    }
    const casa = /\bstake\b(?!\s*\$)|stake\.com|stake\.bet/.test(T) ? "Stake" : /bet365|suplente\+|reutilizar selecciones|cerrar apuesta|apuesta asegurada|jugador\s*[-–]\s*remates|crear apuesta/.test(T) && !/creador de apuestas/.test(T) ? "bet365" : /betano|creador|ganancias potenciales|volver a apostar|tackles totales|faltas ganadas|remates totales|mantener/.test(T) ? "Betano" : "Otra";
    const stake = plata(/^(simple|doble|triple|cuadruple|multiple|combinada|total|apuesta|importe|stake)/);
    let pot = plata(/ganancias? potencial|retorno potencial|pago potencial|ganancia posible/, 1);
    if (!pot && stake && /ganancias? netas?/.test(T)) { const neta = plata(/ganancias? netas?/, 1); if (neta && aNum(neta) > aNum(stake)) pot = String(Math.round((aNum(neta) + aNum(stake)) * 100) / 100).replace(".", ","); }
    // Varios bloques (Crear Apuesta por partido) y la cuota leída es la de un solo bloque: la total es el producto
    const cBl = [...new Map(patas.filter(q => q.cBloque).map(q => [q.bloque, q.cBloque])).values()];
    if (cBl.length > 1 && (!cuota || cBl.includes(cuota))) cuota = Math.round(cBl.reduce((a, c) => a * c, 1) * 100) / 100;
    // Sin cuota legible: la saco de ganancia potencial / monto
    // Ticket ya terminado: bet365 "GANADOR"/"Ganancias $X", Betano "Ganada"/"Perdida"; lo registro con su resultado
    const estado = /\bganador\b|\bganada\b|\bcobrad[ao]\b/.test(T) ? "ganada" : /\bperdedor\b|\bperdida\b/.test(T) ? "perdida" : null;
    const cobro = estado === "ganada" ? plata(/^\W*ganancias\b|\bganancias\s*$|^\W*pago\b|cobrad/, 1) : null;
    if (estado && !pot && cobro) pot = cobro;
    // Con monto y ganancia, la cuota real es ganancia / monto: corrige lecturas como "145.2" → 1.45
    if (estado && cBl.length === 1) cuota = cBl[0];
    if (stake && pot && aNum(stake) > 0 && !(estado && cBl.length === 1 && cuota))  { /* ganada con patas anuladas: la cuota del bloque queda, lo cobrado va aparte */ const c = aNum(pot) / aNum(stake); if (c > 1.01 && c < 5000 && (!cuota || Math.abs(cuota / c - 1) > 0.001)) cuota = Math.floor(c * 100 + 0.01) / 100; }
    const conE = patas.filter(q => q.e);
    const prob = conE.length ? conE.reduce((a, q) => a * q.e.hit, 1) : null;
    const boost = (m => m ? +m[1] : /aumento de (beneficios|ganancias)|super ?aumento|boost/.test(T) ? 1 : 0)(T.match(/(\d{1,3})\s*% de .?aumento/));
    return { estado, cobro, boost, fechas: usarFechas && fechas.size ? [...fechas] : null, fechaExplicita, casa, stake, pot, cuota, patas, prob, tipo, edge: prob != null && cuota ? prob - 1 / cuota : null };
  }


  /* ---------- Calibración desde la auditoría ----------
     Por mercado, en los últimos 30 días auditados: cuánto salió de verdad contra lo que prometía la app.
     Se activa sola con 10 días y 60 simples del mercado; el factor queda entre 0.55 y 1.05. */
  const CAL_DIAS = 10, CAL_N = 60;
  /* Calibración con todo, retroactiva: la auditoría del robot (últimos 30 días) más TODAS las patas cerradas de tus
     tickets registrados y de los ajenos que cargaste (cada una con la probabilidad que la app le daba). Por mercado:
     factor = lo que salió / lo que esperaba, acotado a 0.55–1.05 (al arco y tarjetas salían a 0.63–0.64 y el tope de 0.70 no alcanzaba), cuando el mercado junta 60+ patas. */
  function calibracion(AUD, extra) {
    const dias = AUD && AUD.dias ? Object.keys(AUD.dias).sort().slice(-30) : [];
    const ex = (extra || []).filter(p => p && p.p40 != null && (p.res === 0 || p.res === 1) && !p.nulo);
    const out = { activa: dias.length >= CAL_DIAS || ex.length >= CAL_N, dias: dias.length, faltan: Math.max(0, CAL_DIAS - dias.length), f: {}, det: {}, tuyas: ex.length };
    for (const s of STATS_JUG.concat(["atajadas"])) {
      let n = 0, h = 0, esp = 0;
      for (const d of dias) { const g = AUD.dias[d].st && AUD.dias[d].st[s]; if (g) { n += g.n; h += g.h; esp += g.espRaw != null ? g.espRaw : g.esp; } }
      const mis = ex.filter(p => p.s === s), mn = mis.length, mh = mis.filter(p => p.res === 1).length, me = mis.reduce((a, p) => a + p.p40, 0);
      out.det[s] = { n: n + mn, h: h + mh, esp: esp + me, robot: { n, h, esp }, tuyas: { n: mn, h: mh, esp: me } };
      if (out.activa && n + mn >= CAL_N && esp + me > 0) out.f[s] = Math.round(Math.min(1.05, Math.max(0.55, (h + mh) / (esp + me))) * 100) / 100;
    }
    return out;
  }

  // ¿La lectura de LudoProps está atrasada de verdad? El robot lee 8:40, 11:40, 13:40, 15:40, 17:40 y 20:40 (Argentina) y de noche duerme:
  // solo cuenta como atrasada si pasó un horario de lectura hace más de 2 h (GitHub a veces lo corre tarde) y los datos son de antes
  const LEE = [11, 14, 16, 18, 20, 23];
  function atraso(ts, ahora = Date.now()) {
    const T = []; for (let d = -2; d <= 1; d++) { const b = new Date(ahora + d * 864e5); for (const h of LEE) T.push(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), h, 40)) }
    const debio = Math.max(...T.filter(t => t + 2 * 3600e3 <= ahora)), prox = Math.min(...T.filter(t => t > ahora));
    return { atrasada: ts < debio, prox: new Date(prox - 3 * 3600e3).toISOString().slice(11, 16).replace(/^0/, "") };
  }
  const FB = { atraso, esSonadora, conSS, ritmoCal, chanceRem, valorVivo, chanceCasa, ritmoDe, chanceVivo, esperadoArq, probAtaj, arqEspera, arqProb, candTecho, atacanteT: atacante, prep, calibracion, leerTicket, desdeClaude, mismoJugador, puedeSer, normT, NOMBRE, CORTO, LINEAS, POS, CLASE, sel, pct, pts, r1, r2, hora, partidoTxt, analizar, aplicarXI, unirXI, xiEstado, puntajeTicket, claveBk, kelly, clave, textoClaude, poisMas, cashoutVivo, compararCA, clase };
  if (typeof globalThis !== "undefined") globalThis.FB = FB;
})();
