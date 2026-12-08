/* Lógica de análisis de props de fútbol (sin dependencias). Deja todo en globalThis.FB.
   Entrada: el futbol.json del robot (series de LudoProps con Suplente+ y cuotas bet365/Betano).
   Cruce = lo que concede el rival en esa estadística contra la media de los equipos del día.
   Ventaja = probabilidad del modelo menos la probabilidad implícita de la cuota. */
(function () {
  const NOMBRE = { remates: "Remates", al_arco: "Remates al arco", recibidas: "Faltas recibidas", faltas: "Faltas cometidas", entradas: "Barridas (entradas)", atajadas: "Atajadas", tarjetas: "Tarjeta" };
  const CORTO = { remates: "remates", al_arco: "al arco", recibidas: "faltas recibidas", faltas: "faltas cometidas", entradas: "barridas", atajadas: "atajadas", tarjetas: "tarjeta" };
  const LINEAS = { remates: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5], al_arco: [0.5, 1.5, 2.5], recibidas: [0.5, 1.5, 2.5, 3.5], faltas: [0.5, 1.5, 2.5], entradas: [0.5, 1.5, 2.5, 3.5, 4.5], atajadas: [1.5, 2.5, 3.5, 4.5, 5.5, 6.5], tarjetas: [0.5] };
  const STATS_JUG = ["remates", "al_arco", "recibidas", "faltas", "entradas", "tarjetas"];
  const EQ_STATS = ["remates", "al_arco", "corners", "faltas", "tarjetas"];
  const POS = { POR: "Arquero", DEF: "Defensor", MED: "Mediocampista", DEL: "Delantero" };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
  const pct = x => Math.round(x * 100) + "%";
  const sel = (s, L) => s === "tarjetas" ? "Recibe tarjeta" : (L + 0.5) + "+ " + CORTO[s];
  function poisMas(l, L) { // P(X > L) con X ~ Poisson(l)
    const k = Math.floor(L); let p = Math.exp(-l), acc = p;
    for (let i = 1; i <= k; i++) { p *= l / i; acc += p; }
    return clamp(1 - acc, 0, 1);
  }

  /* ---- Contexto del día: medias de los equipos para medir el cruce ---- */
  function contexto(D) {
    const eqs = (D.partidos || []).flatMap(p => p.eq || []);
    const media = {};
    for (const s of ["remates", "al_arco", "corners", "faltas", "tarjetas", "recibidas", "entradas", "atajadas"]) {
      const a = eqs.map(e => e.res && e.res[s] && e.res[s][1]).filter(x => x != null);
      const b = eqs.map(e => e.res && e.res[s] && e.res[s][0]).filter(x => x != null);
      media[s] = { conc: a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, prop: b.length ? b.reduce((x, y) => x + y, 0) / b.length : null };
    }
    return { media };
  }
  // Promedio del equipo mezclando últimos 10 (60%) con los de la misma condición de hoy (40%)
  function vol(e, s, lado) {
    const g = e && e.res && e.res[s] ? e.res[s][lado] : null;
    const h = e && e.sede && e.sede[s] && e.nSede >= 3 ? e.sede[s][lado] : null;
    if (g == null) return h; if (h == null) return g;
    return 0.6 * g + 0.4 * h;
  }
  function cruce(p, j, s, C) {
    const T = p.eq[j.eq], R = p.eq[1 - j.eq];
    if (!T || !R) return { f: 1, txt: "sin datos del rival" };
    if (s === "tarjetas") {
      const a = p.arb;
      if (a && a.am && a.aml) { const f = clamp(a.am / a.aml, 0.6, 1.6); return { f, txt: `árbitro ${a.n}: ${r1(a.am)} amarillas por partido (liga ${r1(a.aml)})` }; }
      return { f: 1, txt: "sin datos del árbitro" };
    }
    if (s === "atajadas") {
      const rv = vol(R, "al_arco", 0), tc = vol(T, "al_arco", 1), m = C.media.al_arco.prop;
      if (rv == null || tc == null || !m) return { f: 1, txt: "sin volumen de remates al arco" };
      const f = clamp(((rv + tc) / 2) / m, 0.6, 1.6);
      return { f, txt: `${R.n} patea ${r1(rv)} al arco por partido y ${T.n} concede ${r1(tc)} (media del día ${r1(m)})` };
    }
    const c = vol(R, s, 1), m = C.media[s] && C.media[s].conc;
    if (c == null || !m) return { f: 1, txt: "sin datos del rival" };
    const f = clamp(c / m, 0.6, 1.6);
    const txt = {
      remates: `${R.n} concede ${r1(c)} remates por partido`,
      al_arco: `${R.n} concede ${r1(c)} remates al arco por partido`,
      recibidas: `${R.n} les comete ${r1(c)} faltas por partido a sus rivales`,
      faltas: `a los rivales de ${R.n} les cobran ${r1(c)} faltas por partido`,
      entradas: `los rivales de ${R.n} hacen ${r1(c)} barridas por partido`
    }[s] || `${R.n}: ${r1(c)} por partido`;
    return { f, txt: `${txt} (media del día ${r1(m)})` };
  }

  /* ---- Evaluación de una línea de un jugador ---- */
  function evaluar(p, j, s, L, C, mis) {
    const serie = j.s[s] || [];
    const idx = serie.map((x, i) => x == null ? -1 : i).filter(i => i >= 0);
    const xs = idx.map(i => serie[i]);
    const N = xs.length;
    if (!N) return null;
    const hits = xs.filter(x => x > L).length;
    const x5 = xs.slice(0, 5), h5 = x5.filter(x => x > L).length;
    const avg = xs.reduce((a, b) => a + b, 0) / N;
    const mins = idx.map(i => (j.min && j.min[i]) || 0).reduce((a, b) => a + b, 0);
    const p90 = mins ? xs.reduce((a, b) => a + b, 0) / mins * 90 : null;
    const cr = cruce(p, j, s, C);
    const lam = avg * (1 + 0.6 * (cr.f - 1));
    const pPois = s === "tarjetas" ? 1 - Math.exp(-lam) : poisMas(lam, L);
    let prob;
    if (s === "tarjetas") {
      // Tarjetas: pocas muestras y mucho azar; se acerca a la tasa normal de amonestación (~20%)
      const pEmpT = (hits + 6 * 0.2) / (N + 6);
      prob = 0.6 * pEmpT + 0.4 * Math.min(pPois, 0.45);
    } else {
      const pEmp = (hits + 2 * pPois) / (N + 2);
      const p5 = x5.length >= 4 ? (h5 + pPois) / (x5.length + 1) : pEmp;
      prob = 0.55 * pEmp + 0.15 * p5 + 0.30 * pPois;
    }
    if (!j.tit) prob *= 0.55;
    if (j.baja) prob *= 0.3;
    const modelo = clamp(prob, 0.02, 0.97);
    // Sin Suplente+ (solo lo que hace él)
    let pctSinSup = null;
    if (j.v && j.v[s]) { const v = j.v[s].filter(x => x != null); if (v.length) pctSinSup = v.filter(x => x > L).length / v.length; }
    // Cuotas: bet365 y Betano del robot; o la que cargaste a mano
    const q = p.q && p.q[s + "|" + L] && p.q[s + "|" + L][String(j.id)];
    const manual = mis && mis[clave(p, j, s, L)];
    const b365 = q && q[0] || null, betano = q && q[1] || null;
    const cuota = manual || b365 || null;
    const fuente = manual ? "tuya" : b365 ? "bet365" : null;
    // Con cuota: el mercado también sabe algo. Mezclo modelo (60%) con la probabilidad de la cuota sin margen (40%)
    prob = cuota ? clamp(0.6 * modelo + 0.4 * (0.95 / cuota), 0.02, 0.97) : modelo;
    const ev = cuota ? prob * cuota - 1 : null;
    const ventaja = cuota ? prob - 1 / cuota : null;
    // Diferencia enorme entre datos y cuota: casi siempre es que bet365 cuenta distinto el mercado
    const sospecha = !!(cuota && modelo - 1 / cuota > 0.25);
    return {
      p, j, s, L, N, hits, pct: hits / N, n5: x5.length, h5, pct5: x5.length ? h5 / x5.length : 0,
      avg, p90, piso: Math.min(...xs), techo: Math.max(...xs), serie: xs, cr, lam, pPois, modelo, prob,
      pctSinSup, b365, betano, cuota, fuente, ev, ventaja, sospecha
    };
  }
  const clave = (p, j, s, L) => p.id + "|" + j.id + "|" + s + "|" + L;

  function alertas(e) {
    const a = [], j = e.j;
    if (!j.tit) a.push("no figura en el XI probable");
    if (j.baja) a.push("figura con baja: " + (j.baja.t || "") + (j.baja.v ? " (" + j.baja.v + ")" : ""));
    if (e.N < 6) a.push("muestra chica (" + e.N + " partidos)");
    const ti = (j.ti || []).filter(x => x != null).slice(0, 3);
    if (ti.length && ti.includes(0) && j.tit) a.push("arrancó en el banco en alguno de sus últimos 3");
    if (e.cr.f < 0.9) a.push("cruce en contra (" + e.cr.txt + ")");
    if (e.s !== "tarjetas" && e.avg < e.L + 0.5 && e.prob >= 0.5) a.push("línea por encima de su promedio (" + r1(e.avg) + ")");
    if (e.s !== "atajadas" && j.minp && j.minp < 65) a.push("juega ~" + Math.round(j.minp) + "' por partido: depende de Suplente+");
    if (e.p.xi && e.p.xi !== "confirmed" && e.p.xi !== "confirmado") a.push("alineación todavía no confirmada");
    if (e.sospecha) a.push(`la cuota (${e.cuota}) paga mucho más de lo que dicen los datos (${pct(e.modelo)}): revisá en bet365 cómo cuenta este mercado antes de entrar`);
    return a;
  }

  function nivel(e) {
    if (e.sospecha) return "revisar";
    const t = e.j.tit && !e.j.baja && e.N >= 6;
    const valor = t && e.pct >= 0.7 && e.pct5 >= 0.6 && e.prob >= 0.66 && e.cr.f >= 0.9 && (e.cuota ? e.cuota >= 1.3 && e.ev >= 0 : true);
    if (valor) return "valor";
    // Techo solo con cuota: sin precio no hay forma de saber si paga el riesgo
    const techo = t && e.cuota && e.prob >= 0.33 && e.prob < 0.7 && e.pct5 >= 0.4 && e.techo > e.L && e.cr.f >= 1 && e.cuota >= 2 && e.ev >= 0.05;
    if (techo) return "techo";
    return null;
  }

  function stake(e, tipo) {
    if (tipo === "valor") {
      if (!e.cuota) return { u: 0.75, r: "Medio (falta la cuota)" };
      if (e.ev >= 0.08 && e.pct >= 0.8) return { u: 1.5, r: "Bajo" };
      return { u: 1, r: "Bajo-medio" };
    }
    if (tipo === "techo") return e.cuota && e.cuota >= 3.5 ? { u: 0.25, r: "Alto (escalón)" } : { u: 0.5, r: "Alto" };
    if (tipo === "revisar") return { u: 0.25, r: "Alto: solo si confirmás cómo cuenta bet365 el mercado" };
    return { u: 0.5, r: "Medio" };
  }

  function suplente(e) {
    const j = e.j, s = e.s;
    if (!j.tit) return "Suplente+ no cubre a los que arrancan en el banco: si no es titular, la jugada depende de que entre. Mejor evitar.";
    if (s === "atajadas") return "Arquero: casi nunca lo cambian, así que Suplente+ prácticamente no juega (si sale lesionado, sigue el suplente).";
    const m = Math.round(j.minp || 0);
    if (e.pctSinSup != null && e.pct - e.pctSinSup >= 0.1)
      return `Suplente+ le suma: con lo que hizo su reemplazo, el acierto pasa de ${pct(e.pctSinSup)} a ${pct(e.pct)}. Lo sacan cerca del ${m}', y el que entra sigue sumando.`;
    if (m && m < 78) return `Lo cambian seguido (~${m}'): Suplente+ protege la jugada porque el reemplazo continúa la apuesta.`;
    if (m >= 85) return `Juega casi siempre los 90' (~${m}'): Suplente+ queda como seguro extra.`;
    return `Juega ~${m}': Suplente+ cubre el tramo final si lo cambian.`;
  }

  function cashout(e, tipo) {
    const s = e.s, k = e.L + 0.5, mitad = r1(e.lam / 2);
    if (s === "tarjetas") return "Es un solo evento: no hay cashout parcial que valga la pena. Cerrá solo si al 70' el partido está liquidado (3+ goles de diferencia) y te ofrecen al menos el 30% del stake; si no, dejá correr.";
    const correr = k === 1 ? "Si suma 1 antes del 70', ya está en verde." : `Si a los 60' ya tiene ${k - 1}, dejá correr hasta el final.`;
    const ritmo = `Ritmo esperado: ~${mitad} al descanso.`;
    const regla = tipo === "techo"
      ? `Si al 70' le falta 1, asegurá con cualquier oferta igual o mayor al 50% del retorno; si le faltan 2 o más, cerrá para recuperar el stake.`
      : `Si al 75' ${k >= 3 ? "le faltan 2 o más" : "le falta 1"} y el partido se planchó, cerrá cuando la oferta llegue al 60% del retorno o más.`;
    const ctx = {
      atajadas: "Ojo: los goles no son atajadas. Si su equipo pierde por 3+ antes del 70', el rival afloja: cerrá. Si va empatando o ganando, el rival empuja: dejá correr.",
      remates: "Si su equipo va perdiendo, suele patear más: aguantá. Si gana por 2+ temprano, baja el ritmo y lo pueden sacar antes.",
      al_arco: "Mercado más volátil que remates: si llega a la línea con margen, no esperes el último remate para cerrar.",
      recibidas: "Suben con partido trabado y rivales amonestados. Si al descanso hubo pocas faltas (menos de 8 entre los dos), pensá en cerrar temprano.",
      faltas: "Suben cuando su equipo defiende: si gana por 1, dejá correr (el rival ataca); si gana por 3+, cerrá.",
      entradas: "Suben cuando su equipo no tiene la pelota: si va ganando y el rival domina, dejá correr; si su equipo maneja la pelota, cerrá antes."
    }[s] || "";
    return [correr, ritmo, regla, ctx].filter(Boolean).join(" ");
  }

  /* ---- Análisis completo del día ---- */
  function analizar(D, mis) {
    const C = contexto(D);
    const todos = [], valor = [], techo = [], arq = [], revisar = [], sinCuota = [];
    const porJugStat = {};
    for (const p of D.partidos || []) for (const j of p.j || []) {
      const stats = j.pos === "POR" ? ["atajadas"] : STATS_JUG;
      for (const s of stats) {
        if (!j.s || !j.s[s]) continue;
        const evs = [];
        for (const L of LINEAS[s]) { const e = evaluar(p, j, s, L, C, mis); if (!e) continue; e.nivel = nivel(e); e.alertas = alertas(e); evs.push(e); todos.push(e); }
        porJugStat[p.id + "|" + j.id + "|" + s] = evs;
        if (s === "atajadas") {
          if (j.tit && evs.length) {
            const mejor = evs.filter(e => e.prob >= 0.62).pop() || evs[0];
            arq.push({ ...mejor, escalera: evs, tipo: mejor.nivel || "arquero" });
          }
        }
        if (s === "atajadas") continue;
        // Valor: la línea más alta que cumple (paga más); techo: la de mejor EV o la más alta si no hay cuota
        const v = evs.filter(e => e.nivel === "valor");
        if (v.length) {
          const conC = v.filter(e => e.cuota);
          if (conC.length) valor.push({ ...conC[conC.length - 1], escalera: evs, tipo: "valor" });
          else {
            // Sin cuota: solo los muy firmes y en líneas que algo paguen (no la de 1+ con 90%)
            const f = v.filter(e => e.pct >= 0.8 && e.pct5 >= 0.8 && e.prob <= 0.88);
            if (f.length) sinCuota.push({ ...f[f.length - 1], escalera: evs, tipo: "valor" });
          }
        }
        const t = evs.filter(e => e.nivel === "techo").sort((a, b) => (b.ev ?? -1) - (a.ev ?? -1) || b.L - a.L);
        if (t.length) techo.push({ ...t[0], escalera: evs, tipo: "techo" });
        const r = evs.filter(e => e.nivel === "revisar" && e.j.tit && e.N >= 6 && e.modelo >= 0.35);
        if (r.length) revisar.push({ ...r[0], escalera: evs, tipo: "revisar" });
      }
    }
    const orden = (a, b) => (b.ev != null) - (a.ev != null) || (b.ev ?? 0) - (a.ev ?? 0) || b.prob - a.prob;
    valor.sort(orden); techo.sort(orden); sinCuota.sort((a, b) => b.cr.f * b.prob - a.cr.f * a.prob);
    arq.sort((a, b) => b.cr.f * b.avg - a.cr.f * a.avg);
    [...valor, ...techo, ...arq, ...revisar, ...sinCuota].forEach(e => { e.st = stake(e, e.tipo); e.sup = suplente(e); e.co = cashout(e, e.tipo); });
    revisar.sort((a, b) => (b.modelo - 1 / b.cuota) - (a.modelo - 1 / a.cuota));
    return { C, todos, valor, techo, arq, revisar, sinCuota, crear: crearApuesta(D, [...valor, ...sinCuota], arq), combos: combinadas(valor), equipos: equipos(D, C), porJugStat };
  }

  /* Crear Apuesta: 2 a 4 patas sólidas del mismo partido, con nota de correlación */
  function crearApuesta(D, valor, arq) {
    const out = [];
    for (const p of D.partidos || []) {
      const pool = [...valor.filter(e => e.p.id === p.id), ...arq.filter(e => e.p.id === p.id && e.prob >= 0.68)]
        .sort((a, b) => b.prob - a.prob);
      const patas = [], porJug = {};
      for (const e of pool) {
        if (patas.length >= 3) break;
        const k = e.j.id;
        if ((porJug[k] || 0) >= 2) continue;
        if (patas.some(x => x.j.id === k && x.s === e.s)) continue;
        if (patas.length >= 2 && patas.reduce((a, x) => a * x.prob, 1) * e.prob < 0.42) continue;
        patas.push(e); porJug[k] = (porJug[k] || 0) + 1;
      }
      if (patas.length < 2) continue;
      const prob = patas.reduce((a, x) => a * x.prob, 1);
      if (prob < 0.4) continue;
      const conCuota = patas.every(x => x.cuota);
      const cuota = conCuota ? patas.reduce((a, x) => a * x.cuota, 1) : null;
      // Un ticket que paga menos de 1.60 no compensa el riesgo de que falle una pata
      if ((cuota || 1 / prob) < 1.6) continue;
      const notas = [];
      const mismos = patas.filter((x, i) => patas.findIndex(y => y.j.id === x.j.id) !== i);
      if (mismos.length) notas.push("Dos mercados del mismo jugador: están correlacionados a favor (si juega bien, salen juntos) y bet365 lo descuenta en la cuota.");
      const gk = patas.find(x => x.s === "atajadas");
      if (gk && patas.some(x => x.s !== "atajadas" && x.j.eq !== gk.j.eq && (x.s === "remates" || x.s === "al_arco")))
        notas.push("Atajadas del arquero + remates del rival: correlación positiva, si el rival ataca mucho suben las dos.");
      if (!conCuota) notas.push("Falta la cuota de alguna pata: armalo en bet365 y mirá el precio final.");
      else notas.push(`Multiplicando las cuotas sueltas daría ${r2(cuota)}; bet365 ajusta el Crear Apuesta y suele pagar algo menos.`);
      out.push({ p, patas, prob, cuota, ev: cuota ? prob * cuota - 1 : null, notas, st: { u: 0.5, r: "Medio" },
        co: cashoutCombo(patas, true) });
    }
    return out.sort((a, b) => (b.cuota != null) - (a.cuota != null) || (b.ev ?? 0) - (a.ev ?? 0) || b.prob - a.prob).slice(0, 8);
  }

  /* Combinadas entre partidos: dobles y una triple con las patas más firmes, una por partido */
  function combinadas(valor) {
    const pool = []; const visto = new Set();
    for (const e of valor.filter(e => e.cuota && e.prob >= 0.7).sort((a, b) => b.ev - a.ev)) {
      if (visto.has(e.p.id)) continue; visto.add(e.p.id); pool.push(e);
      if (pool.length >= 10) break;
    }
    const dobles = [];
    for (let i = 0; i < pool.length; i++) for (let k = i + 1; k < pool.length; k++) {
      const patas = [pool[i], pool[k]].sort((a, b) => a.p.hora.localeCompare(b.p.hora));
      const prob = patas[0].prob * patas[1].prob, cuota = patas[0].cuota * patas[1].cuota;
      if (prob < 0.5) continue;
      dobles.push({ patas, prob, cuota, ev: prob * cuota - 1 });
    }
    dobles.sort((a, b) => b.ev - a.ev);
    const elegidas = [], usadas = new Set();
    for (const d of dobles) { if (d.patas.some(x => usadas.has(x.p.id))) continue; elegidas.push(d); d.patas.forEach(x => usadas.add(x.p.id)); if (elegidas.length >= 3) break; }
    const out = elegidas.map(d => ({ ...d, st: { u: 0.5, r: "Medio" }, co: cashoutCombo(d.patas, false) }));
    const tri = pool.slice().sort((a, b) => b.prob - a.prob).slice(0, 3).sort((a, b) => a.p.hora.localeCompare(b.p.hora));
    if (tri.length === 3) {
      const prob = tri.reduce((a, x) => a * x.prob, 1), cuota = tri.reduce((a, x) => a * x.cuota, 1);
      if (prob >= 0.4) out.push({ patas: tri, prob, cuota, ev: prob * cuota - 1, st: { u: 0.25, r: "Alto" }, co: cashoutCombo(tri, false) });
    }
    return out;
  }

  function cashoutCombo(patas, mismoPartido) {
    if (mismoPartido) return "Todas las patas corren en el mismo partido. Si al 70' ya salieron todas menos una y a esa le falta 1, cerrá cuando la oferta llegue al 65% del retorno o más. Si a dos patas les falta algo pasado el 75', cerrá para recuperar el stake.";
    const horas = [...new Set(patas.map(x => x.p.hora))];
    if (horas.length > 1) return `Escalonada (${horas.map(h => hora(h)).join(" → ")}): si la primera sale, antes de que arranque la última mirá el cashout; aceptalo si ofrece 1.5 veces el stake o más y la última es la más dudosa. Si no, dejá correr.`;
    return "Se juegan a la misma hora: si una ya está en verde y a la otra le falta 1 con más de 20' por jugar, cerrá cuando la oferta llegue al 65% del retorno o más.";
  }

  /* Equipos: proyección de remates, al arco, córners, faltas y tarjetas */
  function equipos(D, C) {
    return (D.partidos || []).map(p => {
      const [A, B] = p.eq || [];
      if (!A || !B) return null;
      const filas = EQ_STATS.map(s => {
        const a = vol(A, s, 0), ac = vol(A, s, 1), b = vol(B, s, 0), bc = vol(B, s, 1);
        if (a == null || b == null || ac == null || bc == null) return null;
        const pa = (a + bc) / 2, pb = (b + ac) / 2;
        let tot = pa + pb;
        if (s === "tarjetas" && p.arb && p.arb.am) tot = (tot + p.arb.am) / 2;
        return { s, pa: r1(pa), pb: r1(pb), tot: r1(tot) };
      }).filter(Boolean);
      return { p, A, B, filas };
    }).filter(Boolean);
  }

  function hora(iso) { try { return new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }); } catch (e) { return ""; } }
  function partidoTxt(p) { return (p.eq[0] ? p.eq[0].n : "?") + " vs " + (p.eq[1] ? p.eq[1].n : "?"); }

  /* Texto para pegarle a Claude (que además tiene StatsHub) */
  function textoClaude(D, A, prompt) {
    const L = [];
    L.push(prompt.trim(), "", "=== DATOS DEL DÍA (robot LudoProps, " + D.fecha + ", leídos " + new Date(D.ts).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" }) + ") ===");
    L.push("Series con Suplente+ (la del jugador más su reemplazo si lo cambiaron), últimos 10, del más nuevo al más viejo. Cruce = lo que concede el rival / media del día. Prob = modelo (serie + Poisson con cruce). Ventaja = prob − 1/cuota.");
    const fila = e => `- ${e.j.n} (${e.p.eq[e.j.eq].n} vs ${e.p.eq[1 - e.j.eq].n}, ${hora(e.p.hora)}, ${e.p.liga}) · ${sel(e.s, e.L)} · ${e.hits}/${e.N} (últ.5 ${e.h5}/${e.n5}) · prom ${r1(e.avg)} · serie [${e.serie.join(",")}] · min ~${Math.round(e.j.minp || 0)}' · cruce ${r2(e.cr.f)} · prob ${pct(e.prob)} (datos ${pct(e.modelo)})${e.cuota ? ` · cuota ${e.cuota} (${e.fuente})${e.betano ? " / Betano " + e.betano : ""} · ventaja ${(e.ventaja * 100).toFixed(1)}pp` : " · sin cuota"}${e.alertas.length ? " · ⚠ " + e.alertas.join("; ") : ""}`;
    L.push("", "VALOR (consistencia):"); A.valor.slice(0, 20).forEach(e => L.push(fila(e)));
    if (A.sinCuota.length) { L.push("", "VALOR SIN CUOTA EN LUDOPROPS (buscar el precio en bet365):"); A.sinCuota.slice(0, 10).forEach(e => L.push(fila(e))); }
    L.push("", "TECHO / CUOTA ALTA:"); A.techo.slice(0, 12).forEach(e => L.push(fila(e)));
    if (A.revisar.length) { L.push("", "REVISAR (la cuota paga mucho más que los datos: posible diferencia en cómo cuenta bet365):"); A.revisar.slice(0, 8).forEach(e => L.push(fila(e))); }
    L.push("", "ARQUEROS (atajadas, sin cuota en LudoProps):"); A.arq.slice(0, 10).forEach(e => L.push(fila(e) + " · escalera " + e.escalera.map(x => `${x.L + 0.5}+ ${pct(x.prob)}`).join(", ")));
    L.push("", "EQUIPOS (proyección por partido, local / visitante / total):");
    A.equipos.forEach(q => L.push(`- ${partidoTxt(q.p)} (${hora(q.p.hora)}, ${q.p.liga}${q.p.arb ? ", árbitro " + q.p.arb.n + " " + q.p.arb.am + " amarillas/pj" : ""}): ` + q.filas.map(f => `${f.s} ${f.pa}/${f.pb}/${f.tot}`).join(" · ")));
    L.push("", "Usá también StatsHub para confirmar alineaciones, cuotas actualizadas y lo que falte. Marcá como supuesto lo que no esté confirmado.");
    return L.join("\n");
  }

  const FB = { NOMBRE, CORTO, LINEAS, POS, sel, pct, r1, r2, hora, partidoTxt, contexto, evaluar, analizar, clave, textoClaude, poisMas };
  if (typeof globalThis !== "undefined") globalThis.FB = FB;
})();
