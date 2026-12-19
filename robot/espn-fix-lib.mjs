// Correcciones con ESPN: cuando LudoProps y ESPN no coinciden en remates o remates al arco de un partido,
// gana ESPN. Se guardan en espn-fix.json: { ok: { "eqId|AAAAMMDD": idEvento|0 }, fx: { pid: { "MMDD|rival": { remates, al_arco } } } }
// y se aplican sobre la serie del jugador cada vez que se escribe (así una lectura nueva de LudoProps no las pisa).
export const STATS = { remates: "totalShots", al_arco: "shotsOnTarget" };

// Fecha completa de cada partido de la lectura (cols va del más nuevo al más viejo, con "MMDD")
export function fechasCols(cols, ts) {
  const d = new Date(ts || Date.now()); let anio = d.getUTCFullYear(), mesAnt = d.getUTCMonth() + 1;
  return (cols || []).map(c => {
    if (!c || !c[0]) return null;
    const mes = +String(c[0]).slice(0, 2); if (mes > mesAnt) anio--; mesAnt = mes;
    return `${anio}${String(c[0]).padStart(4, "0")}`;
  });
}

const cambiar = (str, i, val) => { if (!str || i >= str.length || str[i] === ".") return str; return str.slice(0, i) + Math.max(0, Math.min(35, val)).toString(36) + str.slice(i + 1); };

// Aplica las correcciones de un jugador sobre su registro (x.s = con Suplente+, x.v = solo él). Devuelve cuántas aplicó.
export function aplicarFix(x, cols, fxp) {
  if (!x || !x.s || !cols || !fxp) return 0; let n = 0;
  cols.forEach((c, i) => {
    if (!c) return; const f = fxp[`${c[0]}|${c[2]}`]; if (!f) return;
    for (const st of Object.keys(STATS)) {
      if (f[st] == null || !x.s[st] || x.s[st][i] == null || x.s[st][i] === ".") continue;
      const propio = x.v && x.v[st] && x.v[st][i] && x.v[st][i] !== "." ? parseInt(x.v[st][i], 36) : parseInt(x.s[st][i], 36);
      const delta = f[st] - propio; if (!delta) continue;
      x.s[st] = cambiar(x.s[st], i, parseInt(x.s[st][i], 36) + delta);
      if (x.v && x.v[st]) x.v[st] = cambiar(x.v[st], i, f[st]);
      n++;
    }
  });
  return n;
}
