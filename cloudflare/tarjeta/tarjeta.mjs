// Tarjeta de /stats: SVG (después se pasa a PNG). Misma función que va a usar el bot.
export function tarjetaSVG(d) {
  const W = 1080, H = 1350, P = 64;
  const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ini = d.n.split(" ").filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const vals = d.ult.slice(); // como StatsHub: el último a la izquierda, los más viejos hacia la derecha
  const rivs = (d.riv || []).slice(), mins = (d.min || []).slice(0, d.ult.length);
  const GEN = /^(fc|afc|cf|ac|ad|sc|ss|ssc|as|rc|rcd|cd|ud|sd|club|real|sporting|athletic|atletico|deportivo|1\.|vfb|vfl|tsg|sv|fk|nk|hnk|gnk|bk|if|ik)$/i;
  const lum = hex => { const v = parseInt(String(hex).slice(0, 6), 16); if (isNaN(v)) return 0; const [r, g, b] = [v >> 16 & 255, v >> 8 & 255, v & 255].map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ESP = { "paris saint germain": "PSG", "real madrid": "RMA", "atletico madrid": "ATM", "athletic club": "ATH", "real sociedad": "RSO", "real betis": "BET", "red bull salzburg": "SAL", "inter milan": "INT", "internazionale": "INT", "ac milan": "MIL", "bayer leverkusen": "B04" };
  const abrev = n => { const k = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); if (ESP[k]) return ESP[k]; const w = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(x => x && !GEN.test(x)); if (!w.length) return "—"; return (w.length >= 2 && /^(manchester|sheffield|bristol|west|queens|wolverhampton|borussia|eintracht|bayer|union|stade|olympique|racing|dinamo|dynamo|red|young|aston|crystal|nottingham|newcastle|tottenham)$/i.test(w[0]) && !/^(hotspur|united)$/i.test(w[1]) || (w.length >= 2 && /^manchester$/i.test(w[0])) ? w[0][0] + w[1].slice(0, 2) : w[0].slice(0, 3)).toUpperCase(); };
  const L = d.L, pct = (a, l) => a.length ? a.filter(v => v > l).length / a.length : 0;
  const hit = pct(d.ult, L), prom = d.ult.reduce((a, b) => a + b, 0) / d.ult.length;
  const verde = "#34d399", rojo = "#f87171", acento = "#a78bfa";

  // Gráfico
  const gx = P + 96, gy = 565, gw = W - 2 * P - 96, gh = 250;
  const max = Math.max(L + 2, ...vals) + 0.5, n = vals.length, paso = gw / n, bw = paso * 0.62;
  const y = v => gy + gh - (v / max) * gh;
  let barras = "";
  vals.forEach((v, i) => {
    const x = gx + i * paso + (paso - bw) / 2, ok = v > L, top = Math.min(y(v), gy + gh - 52), alto = gy + gh - top;
    const banco = d.modo === "todos" && (d.tit || [])[i] === false; // entró desde el banco: barra más apagada
    barras += `<rect x="${x}" y="${top}" width="${bw}" height="${alto}" rx="12" fill="${v === 0 ? "#2a2f3b" : ok ? "url(#gv)" : "url(#gr)"}" opacity="${banco ? 0.45 : 1}"/>`;
    if (banco) barras += `<text x="${x + bw / 2}" y="${top - 12}" text-anchor="middle" font-size="16" font-weight="800" fill="#e5e7eb" opacity="0.9">SUP</text>`;
    barras += `<text x="${x + bw / 2}" y="${gy + gh - 16}" text-anchor="middle" font-size="32" font-weight="800" fill="#fff">${v}</text>`;
    const ult = i === 0, mi = mins[i], rv = rivs[i], sup = (d.sup || [])[i];
    if (sup > 0) barras += `<rect x="${x + bw / 2 - 24}" y="${top - 38}" width="48" height="28" rx="8" fill="#0e7490"/><text x="${x + bw / 2}" y="${top - 17}" text-anchor="middle" font-size="18" font-weight="800" fill="#e0f2fe">+${sup}</text>`;
    if (mi != null) barras += `<text x="${x + bw / 2}" y="${gy + gh + (rv ? 88 : 66)}" text-anchor="middle" font-size="17" font-weight="600" fill="#4b5563">${mi}'</text>`;
    if (ult) barras += `<rect x="${x - 6}" y="${top - 6}" width="${bw + 12}" height="${alto + 12}" rx="16" fill="none" stroke="#fff" stroke-width="3" opacity="0.85"/>`;
    if (rv) {
      barras += `<text x="${x + bw / 2}" y="${gy + gh + 36}" text-anchor="middle" font-size="22" font-weight="800" fill="${ult ? "#fff" : "#cbd5e1"}">${rv.l ? "" : "@"}${esc(abrev(rv.r))}</text>`;
      barras += `<text x="${x + bw / 2}" y="${gy + gh + 64}" text-anchor="middle" font-size="18" font-weight="${ult ? 700 : 500}" fill="${ult ? "#e5e7eb" : "#6b7280"}">${esc(rv.f)}</text>`;
    } else barras += `<text x="${x + bw / 2}" y="${gy + gh + 40}" text-anchor="middle" font-size="21" font-weight="${ult ? 800 : 500}" fill="${ult ? "#fff" : "#6b7280"}">${ult ? "ÚLT." : ""}</text>`;
  });
  const ly = y(L);
  const linea = `<line x1="${P + 78}" x2="${gx + gw + 8}" y1="${ly}" y2="${ly}" stroke="#fbbf24" stroke-width="3" stroke-dasharray="12 9" opacity="0.9"/>
    <rect x="${P}" y="${ly - 20}" width="78" height="40" rx="20" fill="#fbbf24"/>
    <text x="${P + 39}" y="${ly + 8}" text-anchor="middle" font-size="22" font-weight="800" fill="#111">${L + 0.5}+</text>`;

  // Tabla de líneas
  const filas = d.lineas.map((l, i) => {
    const ry = 1030 + i * 68, p10 = pct(d.ult, l), p5 = d.ult.slice(0, 5).filter(v => v > l).length, sel = l === L;
    const bx = P + 150, bwid = 470;
    return `${sel ? `<rect x="${P - 16}" y="${ry - 44}" width="${W - 2 * P + 32}" height="64" rx="16" fill="#ffffff" opacity="0.06"/>` : ""}
      <text x="${P}" y="${ry}" font-size="32" font-weight="800" fill="${sel ? "#fff" : "#cbd5e1"}">${l + 0.5}+</text>
      <rect x="${bx}" y="${ry - 20}" width="${bwid}" height="16" rx="8" fill="#262b36"/>
      <rect x="${bx}" y="${ry - 20}" width="${Math.max(16, bwid * p10)}" height="16" rx="8" fill="${p10 >= 0.6 ? verde : p10 >= 0.4 ? "#fbbf24" : rojo}"/>
      <text x="${bx + bwid + 28}" y="${ry}" font-size="30" font-weight="800" fill="#fff">${Math.round(p10 * 100)}%</text>
      <text x="${bx + bwid + 120}" y="${ry}" font-size="24" fill="#94a3b8">${d.ult.filter(v => v > l).length}/${d.ult.length}</text>
      <text x="${W - P}" y="${ry}" text-anchor="end" font-size="24" fill="#94a3b8">últ. 5 <tspan font-weight="800" fill="${p5 >= 3 ? verde : "#e2e8f0"}">${p5}/5</tspan></text>`;
  }).join("");

  const tile = (x, w, big, small, col) => `<rect x="${x}" y="370" width="${w}" height="140" rx="24" fill="#1b1f29" stroke="#2a3040"/>
    <text x="${x + 28}" y="448" font-size="56" font-weight="800" fill="${col || "#fff"}">${big}</text>
    <text x="${x + 28}" y="488" font-size="22" font-weight="600" fill="#8b93a7" letter-spacing="1">${small}</text>`;
  const tw = (W - 2 * P - 40) / 3;
  const chip = `${d.merc.toUpperCase()} · ${d.modo === "tit" ? d.ult.length + " DE TITULAR" : "ÚLTIMOS " + d.ult.length}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#151925"/><stop offset="1" stop-color="#0c0e13"/></linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.05" r="0.6"><stop offset="0" stop-color="${acento}" stop-opacity="0.35"/><stop offset="1" stop-color="${acento}" stop-opacity="0"/></radialGradient>
    <linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
    <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient>
    <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>
  <circle cx="${P + 70}" cy="150" r="70" fill="url(#av)"/>
  <text x="${P + 70}" y="172" text-anchor="middle" font-size="58" font-weight="800" fill="#fff">${esc(ini)}</text>
  <text x="${P + 170}" y="140" font-size="58" font-weight="800" fill="#fff">${esc(d.n)}</text>
  <text x="${P + 170}" y="190" font-size="30" font-weight="500" fill="#a3aec2">${esc(d.eq)}${d.pos ? "  ·  " + esc(d.pos) : ""}</text>
  <rect x="${P}" y="262" width="${52 + 16.2 * chip.length}" height="54" rx="27" fill="#1e2230" stroke="#343b4f"/>
  <text x="${P + 26}" y="297" font-size="24" font-weight="700" fill="#e2e8f0" letter-spacing="2">${esc(chip)}</text>
  ${d.prox ? `<text x="${W - P}" y="297" text-anchor="end" font-size="26" font-weight="600" fill="#a3aec2">Próximo: <tspan fill="#fff" font-weight="800">${esc(d.prox)}</tspan></text>` : ""}
  ${tile(P, tw, prom.toFixed(1), "PROMEDIO")}
  ${tile(P + tw + 20, tw, Math.round(hit * 100) + "%", `${L + 0.5}+ EN ${d.ult.length} PARTIDOS`, hit >= 0.6 ? verde : hit >= 0.4 ? "#fbbf24" : rojo)}
  ${tile(P + 2 * (tw + 20), tw, d.minProm ? d.minProm + "'" : "—", "MINUTOS / PARTIDO")}
  ${barras}${linea}
  ${(d.sup || []).some(v => v > 0) ? `<text x="${W - P}" y="962" text-anchor="end" font-size="19" font-weight="600" fill="#67e8f9">+N = lo que sumó su reemplazo (Suplente+)</text>` : ""}
  <text x="${P}" y="962" font-size="22" font-weight="700" fill="#8b93a7" letter-spacing="2">ACIERTOS POR LÍNEA</text>
  ${filas}
  <line x1="${P}" x2="${W - P}" y1="${H - 74}" y2="${H - 74}" stroke="#232836"/>
  <text x="${P}" y="${H - 34}" font-size="24" font-weight="800" fill="#fff">Props Fútbol <tspan fill="#8b93a7" font-weight="600">/ Jhoan</tspan></text>
  <text x="${W - P}" y="${H - 34}" text-anchor="end" font-size="20" fill="#6b7280">${d.modo === "tit" ? "Solo de titular · partidos de club" : d.pocos ? "Casi nunca fue titular: todos sus partidos de club" : "Todos los partidos de club · SUP = entró de suplente"}</text>
</svg>`;
}
