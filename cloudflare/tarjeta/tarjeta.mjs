// Tarjeta de /estadisticas: SVG (después se pasa a PNG).
// Diseño 9: barras grandes con el valor adentro, línea de minutos, P90 y ventanas (temporada / 5 / 10 / 20).
export function tarjetaSVG(d) {
  const W = 1080, H = 1350, P = 56;
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ini = d.n.split(" ").filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const vals = d.ult.slice(); // el último a la izquierda, los más viejos hacia la derecha
  const rivs = (d.riv || []).slice(), mins = (d.min || []).slice(0, vals.length);
  const GEN = /^(fc|afc|cf|ac|ad|sc|ss|ssc|as|rc|rcd|cd|ud|sd|club|real|sporting|athletic|atletico|deportivo|1\.|vfb|vfl|tsg|sv|fk|nk|hnk|gnk|bk|if|ik|de|den|het|la|le|el)$/i;
  const ESP = { "paris saint germain": "PSG", "real madrid": "RMA", "atletico madrid": "ATM", "athletic club": "ATH", "real sociedad": "RSO", "real betis": "BET", "red bull salzburg": "SAL", "inter milan": "INT", "internazionale": "INT", "ac milan": "MIL", "bayer leverkusen": "B04", "manchester united": "MUN", "manchester city": "MCI" };
  const abrev = n => {
    const k = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); if (ESP[k]) return ESP[k];
    const w = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(x => x && !GEN.test(x)); if (!w.length) return "—";
    return w[0].replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
  };
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const fecha = f => { const [dd, mm] = String(f || "").split("/"); return dd && mm ? [String(+dd), MES[+mm - 1] || ""] : ["", ""]; };
  const L = d.L, n = vals.length, pct = (a, l) => a.length ? a.filter(v => v > l).length / a.length : 0;
  const hit = pct(vals, L), prom = n ? vals.reduce((a, b) => a + b, 0) / n : 0;
  const verde = "#22c55e", rojo = "#ef4444", amarillo = "#f5b335", azul = "#3b82f6";
  const colPct = p => p >= 0.6 ? "#4ade80" : p >= 0.4 ? "#fbbf24" : "#f87171";

  // ---- Encabezado
  const sub = `${d.merc} · ${d.modo === "tit" ? `últimos ${n} de titular` : `últimos ${n}`}`;
  const cab = `
  <circle cx="${P + 62}" cy="132" r="62" fill="url(#av)"/>
  <text x="${P + 62}" y="152" text-anchor="middle" font-size="52" font-weight="800" fill="#fff">${esc(ini)}</text>
  <text x="${P + 152}" y="118" font-size="54" font-weight="800" fill="#fff" letter-spacing="0.5">${esc(d.n.toUpperCase())}</text>
  <text x="${P + 152}" y="164" font-size="27" font-weight="500" fill="#9ca3af">${esc(d.eq)}${d.pos ? "  ·  " + esc(d.pos) : ""}</text>
  <text x="${P + 152}" y="204" font-size="25" font-weight="600" fill="#cbd5e1">${esc(sub)}${d.prox ? `   <tspan fill="#6b7280">·</tspan>   <tspan fill="#9ca3af">Próximo</tspan> <tspan fill="#fff" font-weight="800">${esc(d.prox)}</tspan>` : ""}</text>`;

  // ---- Fila de números
  const nums = [
    ["Promedio", prom.toFixed(1), "#fff"],
    ["Acierto " + (L + 0.5) + "+", `${Math.round(hit * 100)}% (${vals.filter(v => v > L).length}/${n})`, colPct(hit)],
    ["Min. prom.", d.minProm ? String(d.minProm) : "—", "#fff"],
    ["P90", d.p90 != null ? d.p90.toFixed(2) : "—", "#fff"],
  ];
  const cw = (W - 2 * P) / 4;
  const fila = nums.map(([k, v, c], i) => `
    <text x="${P + cw * i + cw / 2}" y="292" text-anchor="middle" font-size="25" font-weight="600" fill="#9ca3af">${esc(k)}</text>
    <text x="${P + cw * i + cw / 2}" y="346" text-anchor="middle" font-size="46" font-weight="800" fill="${c}">${esc(v)}</text>`).join("");

  // ---- Gráfico
  const gx = P + 104, gy = 420, gw = W - 2 * P - 104 - 74, gh = 430; // a la derecha queda el eje de minutos
  const max = Math.max(L + 2, ...vals, 1) + 0.6, paso = gw / Math.max(n, 1), bw = paso * 0.8;
  const y = v => gy + gh - (v / max) * gh, base = gy + gh;
  let barras = "", lineaMin = [];
  vals.forEach((v, i) => {
    const x = gx + i * paso + (paso - bw) / 2, ok = v > L, top = Math.min(y(v), base - 64), alto = base - top;
    const banco = d.modo === "todos" && (d.tit || [])[i] === false;
    barras += `<rect x="${x}" y="${top}" width="${bw}" height="${alto}" rx="14" fill="${v === 0 ? "#3a3f4b" : ok ? verde : rojo}" opacity="${banco ? 0.45 : 1}"/>`;
    barras += `<text x="${x + bw / 2}" y="${base - 20}" text-anchor="middle" font-size="36" font-weight="800" fill="#fff">${v}</text>`;
    const sup = (d.sup || [])[i];
    if (sup > 0) barras += `<rect x="${x + bw / 2 - 30}" y="${top - 46}" width="60" height="36" rx="10" fill="#2dd4bf"/><text x="${x + bw / 2}" y="${top - 19}" text-anchor="middle" font-size="22" font-weight="800" fill="#052e2b">+${sup}</text>`;
    else if (banco) barras += `<text x="${x + bw / 2}" y="${top - 14}" text-anchor="middle" font-size="18" font-weight="800" fill="#9ca3af">SUP</text>`;
    if (i === 0) barras += `<rect x="${x - 5}" y="${top - 5}" width="${bw + 10}" height="${alto + 10}" rx="17" fill="none" stroke="#fff" stroke-width="3" opacity="0.8"/>`;
    const rv = rivs[i], [dd, mm] = fecha(rv && rv.f);
    if (rv) barras += `<text x="${x + bw / 2}" y="${base + 40}" text-anchor="middle" font-size="22" font-weight="800" fill="${i === 0 ? "#fff" : "#cbd5e1"}">${rv.l ? "" : "@"}${esc(abrev(rv.r))}</text>`;
    if (dd) barras += `<text x="${x + bw / 2}" y="${base + 76}" text-anchor="middle" font-size="27" font-weight="700" fill="#e5e7eb">${dd}</text><text x="${x + bw / 2}" y="${base + 106}" text-anchor="middle" font-size="24" font-weight="500" fill="#9ca3af">${mm}</text>`;
    else if (i === 0) barras += `<text x="${x + bw / 2}" y="${base + 40}" text-anchor="middle" font-size="21" font-weight="800" fill="#fff">ÚLT.</text>`;
    const mi = mins[i]; if (mi != null) lineaMin.push([x + bw / 2, gy + gh - Math.min(mi, 95) / 95 * (gh - 10)]);
  });
  // Eje de minutos (derecha) y su línea
  const ejeX = gx + gw + 14;
  const eje = [0, 30, 60, 90].map(m => `<text x="${ejeX + 6}" y="${gy + gh - m / 95 * (gh - 10) + 8}" font-size="22" font-weight="600" fill="#60a5fa">${m}'</text>`).join("");
  const minLinea = lineaMin.length > 1 ? `<polyline points="${lineaMin.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${azul}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity="0.95"/>` : "";
  const ly = y(L);
  const linea = `<line x1="${P + 92}" x2="${gx + gw}" y1="${ly}" y2="${ly}" stroke="${amarillo}" stroke-width="3" stroke-dasharray="13 10"/>
    <rect x="${P}" y="${ly - 24}" width="92" height="48" rx="12" fill="#e9eecf"/>
    <text x="${P + 46}" y="${ly + 10}" text-anchor="middle" font-size="28" font-weight="800" fill="#1f2937">${L + 0.5}+</text>`;

  // ---- Ventanas
  const V = (d.vent || []).slice(0, 4), vw = (W - 2 * P - 18 * (V.length - 1)) / Math.max(V.length, 1);
  const vent = V.map((o, i) => {
    const x = P + i * (vw + 18), p = o.b ? o.a / o.b : 0, sel = o.sel;
    return `<rect x="${x}" y="1040" width="${vw}" height="150" rx="22" fill="#23262e" stroke="${sel ? "#22c55e" : "#30343e"}" stroke-width="${sel ? 4 : 2}"/>
      <rect x="${x + 2}" y="1042" width="${vw - 4}" height="44" rx="20" fill="#2b2f38"/>
      <text x="${x + vw / 2}" y="1073" text-anchor="middle" font-size="24" font-weight="700" fill="#e5e7eb">${esc(o.k)}</text>
      <text x="${x + vw / 2}" y="1138" text-anchor="middle" font-size="44" font-weight="800" fill="${o.b ? colPct(p) : "#6b7280"}">${o.a}/${o.b}</text>
      <text x="${x + vw / 2}" y="1174" text-anchor="middle" font-size="26" font-weight="700" fill="${o.b ? colPct(p) : "#6b7280"}">${o.b ? Math.round(p * 100) + "%" : "—"}</text>`;
  }).join("");

  const leyenda = `<line x1="${P}" x2="${P + 34}" y1="1232" y2="1232" stroke="${amarillo}" stroke-width="5" stroke-linecap="round"/>
    <text x="${P + 46}" y="1240" font-size="23" fill="#cbd5e1">Línea</text>
    <line x1="${P + 140}" x2="${P + 174}" y1="1232" y2="1232" stroke="${azul}" stroke-width="5" stroke-linecap="round"/>
    <text x="${P + 186}" y="1240" font-size="23" fill="#cbd5e1">Minutos</text>
    ${(d.sup || []).some(v => v > 0) ? `<text x="${W - P}" y="1240" text-anchor="end" font-size="21" font-weight="600" fill="#5eead4">+N = lo que sumó su reemplazo (Suplente+)</text>` : d.modo === "todos" ? `<text x="${W - P}" y="1240" text-anchor="end" font-size="21" font-weight="600" fill="#9ca3af">SUP = entró desde el banco</text>` : ""}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter">
  <defs>
    <linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#1b1d22"/>
  ${cab}
  <line x1="${P}" x2="${W - P}" y1="242" y2="242" stroke="#2c3038"/>
  ${fila}
  <line x1="${P}" x2="${W - P}" y1="384" y2="384" stroke="#2c3038"/>
  ${barras}${minLinea}${eje}${linea}
  ${vent}
  ${leyenda}
  <line x1="${P}" x2="${W - P}" y1="${H - 72}" y2="${H - 72}" stroke="#2c3038"/>
  <text x="${P}" y="${H - 30}" font-size="24" font-weight="800" fill="#fff">Props Fútbol <tspan fill="#8b93a7" font-weight="600">/ Jhoan</tspan></text>
  <text x="${W - P}" y="${H - 30}" text-anchor="end" font-size="20" fill="#6b7280">${d.modo === "tit" ? "Solo de titular · partidos de club" : d.pocos ? "Casi nunca fue titular: todos sus partidos de club" : "Todos los partidos de club"}</text>
</svg>`;
}
