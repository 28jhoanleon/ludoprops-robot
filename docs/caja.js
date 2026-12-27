/* 💰 Mi caja: la misma tarjeta en Props NBA y Props Fútbol, con lo de cada app y la suma de las dos.
   Cada app calcula lo suyo con sus reglas; lo de la otra sale de la nube (cifrado) o de lo último que dejó guardado en este dispositivo. Nada de esto sale sin cifrar. */
(function (G) {
  const HORA = 36e5, dia = ms => { const d = new Date(ms - 6 * HORA); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }; // la madrugada cuenta como el día anterior
  const num = v => { if (typeof v === "number") return isFinite(v) ? v : 0; let x = String(v == null ? "" : v).replace(/[$\s]/g, ""); if (x.includes(",")) x = x.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ""); return parseFloat(x) || 0; };
  /* Un ticket → { f: día, ap: apostado, co: cobrado } si terminó, o { ej: en juego, pot: potencial } si sigue */
  function deNba(t, fin) {
    if (t.aj) return null; const m = +t.monto || 0, V = (t.patas || []).filter(p => !p.anul), ap = t.bono ? 0 : m;
    if (fin === undefined) fin = t.cash != null ? "cash" : V.some(p => p.res === "p") ? "perdido" : V.length && V.every(p => p.res === "g") ? "ganado" : "";
    if (!V.length && (t.patas || []).length && t.cash == null) return { f: t.fecha, ap, co: ap };
    if (!fin) return { ej: ap, pot: m * (+t.cuota || 0) };
    return { f: t.fecha, ap, co: fin === "cash" ? +t.cash || 0 : fin === "ganado" ? m * (+t.cuota || 0) - (t.bono ? m : 0) : 0 };
  }
  function deFut(r, cobrado) {
    const m = +r.stake || 0, H = (r.patas || []).map(p => Date.parse(p.hora)).filter(x => x > 0); if (r.estado === "pendiente") return { ej: m, pot: m * (+r.cuota || 0) };
    const nul = (r.patas || []).filter(p => p.nulo && p.cuota > 1).reduce((a, p) => a * p.cuota, 1), co = cobrado ? cobrado(r) : r.estado === "ganada" ? num(r.cobro) || m * Math.max(1, (+r.cuota || 0) / nul) : r.estado === "cashout" ? num(r.cobro) : r.estado === "anulada" ? m : 0;
    return { f: dia(H.length ? Math.max(...H) : +r.ts || Date.now()), ap: m, co };
  }
  const resumir = L => { const S = { ts: Date.now(), d: {}, ej: 0, pot: 0, na: 0 }; for (const x of L) { if (!x) continue; if (x.ej != null) { S.ej += x.ej; S.pot += x.pot || 0; S.na++; continue; } const y = S.d[x.f] = S.d[x.f] || [0, 0, 0]; y[0] += x.ap; y[1] += x.co; y[2]++; } return S; };
  const PER = [["hoy", "Hoy"], ["7", "7 días"], ["mes", "Mes"], ["todo", "Todo"]];
  const cuenta = (S, per, hoy) => { const o = { res: 0, ap: 0, n: 0 }; if (!S) return o; const d0 = per === "hoy" ? hoy : per === "7" ? dia(Date.parse(hoy + "T12:00:00") + 6 * HORA - 6 * 24 * HORA) : per === "mes" ? hoy.slice(0, 7) + "-01" : ""; for (const f in S.d) if (f >= d0 && f <= hoy) { o.res += S.d[f][1] - S.d[f][0]; o.ap += S.d[f][0]; o.n += S.d[f][2]; } return o; };
  const CAJA = G.CAJA = { deNba, deFut, resumir, cuenta, dia, propia() { return ""; }, bajar() { } };
  if (typeof document === "undefined") return;

  const lee = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, pone = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const css = `.caja{padding:14px 16px 13px!important;margin-top:9px;margin-bottom:10px;display:block}.caja .cj0{display:flex;align-items:center;justify-content:space-between;gap:10px}.caja .cj0>b{font-size:14.5px}
.caja .cjp{display:flex;gap:2px;padding:2px;border-radius:99px;background:rgba(127,127,127,.14)}.caja .cjp button{all:unset;cursor:pointer;font-size:12px;font-weight:600;padding:5px 9px;border-radius:99px;opacity:.65;-webkit-tap-highlight-color:transparent}.caja .cjp button.on{opacity:1;background:rgba(127,127,127,.24)}.caja .cjp button:focus-visible{outline:2px solid currentColor}
.caja .cjt{font-size:34px;font-weight:800;letter-spacing:-.04em;line-height:1.05;margin:9px 0 1px;font-variant-numeric:tabular-nums}.caja .cjs{font-size:12.5px;opacity:.7}.caja .si{color:var(--ok,var(--g))}.caja .no{color:var(--ko,var(--r))}
.caja .cjf{display:grid;grid-template-columns:22px 58px 1fr auto;align-items:center;gap:8px;padding:9px 0 0;color:inherit;text-decoration:none;font-size:14px}.caja .cjf>b{font-variant-numeric:tabular-nums;text-align:right;width:var(--cjw,6em)}.caja .cjf i{font-style:normal;font-size:17px}
.caja .cjb{position:relative;height:9px;border-radius:9px;background:rgba(127,127,127,.16);overflow:hidden}.caja .cjb::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:1.5px;margin-left:-.75px;background:currentColor;opacity:.4}.caja .cjb u{position:absolute;top:0;bottom:0;border-radius:9px;transition:width .5s cubic-bezier(.2,.8,.2,1)}.caja .cjb u.si{left:50%;background:currentColor}.caja .cjb u.no{right:50%;background:currentColor}
.caja .cjh{all:unset;cursor:pointer;display:flex;align-items:center;gap:5px;font-size:14.5px;padding:6px 8px 6px 0;margin:-6px 0;-webkit-tap-highlight-color:transparent}.caja .cjh:focus-visible{outline:2px solid currentColor;border-radius:8px}.caja .cjh svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.55;transition:transform .25s}.caja .cjh[aria-expanded=false] svg{transform:rotate(-90deg)}.caja .cjm{font-size:17px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.caja .cjm small{font-size:11.5px;font-weight:500;letter-spacing:0;opacity:.75;margin-left:6px}
.caja .cje{margin-top:11px;padding-top:9px;border-top:1px solid rgba(127,127,127,.2);font-size:12.5px;line-height:1.45}`;
  const st = document.createElement("style"); st.textContent = css; document.head.append(st);
  const QUIEN = { nba: ["🏀", "NBA", "./"], fut: ["⚽", "Fútbol", "futbol/"] }; let YO = "", S = {}, per = lee("caja_per", "hoy"), cerr = lee("caja_cerr", 0), t0 = 0, fuente = null;
  const $m = x => "$" + Math.round(Math.abs(x)).toLocaleString("es-AR"), sg = x => Math.round(x) > 0 ? "+" : Math.round(x) < 0 ? "−" : "", cl = x => Math.round(x) > 0 ? "si" : Math.round(x) < 0 ? "no" : "", K = k => "caja_" + k, otra = () => YO === "nba" ? "fut" : "nba";
  function dentro() {
    const hoy = dia(Date.now()), C = { nba: cuenta(S.nba, per, hoy), fut: cuenta(S.fut, per, hoy) }, tot = C.nba.res + C.fut.res, max = Math.max(Math.abs(C.nba.res), Math.abs(C.fut.res), 1), ap = C.nba.ap + C.fut.ap, n = C.nba.n + C.fut.n, ej = k => (S[k] || {}).ej || 0, pot = ((S.nba || {}).pot || 0) + ((S.fut || {}).pot || 0);
    const fila = k => { const [ic, nm, u] = QUIEN[k], x = C[k], yo = k === YO, w = Math.abs(x.res) / max * 50; return `<${yo ? "div" : `a href="${YO === "nba" ? u : "../"}" aria-label="Abrir ${nm}"`} class="cjf"><i>${ic}</i><span>${nm}</span>` + (S[k] ? `<span class="cjb ${cl(x.res)}"><u class="${cl(x.res)}" style="width:${x.res ? Math.max(3, w).toFixed(1) : 0}%"></u></span><b class="${cl(x.res)}">${sg(x.res)}${$m(x.res)}</b>` : `<span class="cjs">trayendo…</span><b>—</b>`) + `</${yo ? "div" : "a"}>`; };
    const ANC = Math.max(...["nba", "fut"].map(k => (sg(C[k].res) + $m(C[k].res)).length)) * .6 + .3;
    return `<div class="cj0"><button type="button" class="cjh" data-cjx aria-expanded="${!cerr}"><b>💰 Mi caja</b><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.500 6 7.500 9 4.500"/></svg></button>` + (cerr ? `<b class="cjm ${cl(tot)}">${sg(tot)}${$m(tot)}<small>${PER.find(x => x[0] === per)[1].toLowerCase()}</small></b></div>` :
      `<div class="cjp" role="group" aria-label="Período">${PER.map(([k, t]) => `<button type="button" data-cj="${k}" class="${k === per ? "on" : ""}" aria-pressed="${k === per}">${t}</button>`).join("")}</div></div><div class="cjt ${cl(tot)}">${sg(tot)}${$m(tot)}</div><div class="cjs">${n ? `${n} ticket${n > 1 ? "s" : ""} · apostaste ${$m(ap)}` : "Todavía no terminó ningún ticket"}</div><div style="--cjw:${ANC.toFixed(1)}em">${fila("nba")}${fila("fut")}</div>` +
      (ej("nba") + ej("fut") ? `<div class="cje"><b>En juego ${$m(ej("nba") + ej("fut"))}</b> <span class="cjs">· 🏀 ${$m(ej("nba"))} · ⚽ ${$m(ej("fut"))}</span><br><span class="cjs">Si salieran todos cobrás ${$m(pot)}</span></div>` : ""));
  }
  const pinta = () => document.querySelectorAll("[data-caja]").forEach(e => { const h = dentro(); if (e._h !== h) { e.innerHTML = h; e._h = h; } });
  /* La app pasa lo suyo cada vez que dibuja y recibe la tarjeta */
  CAJA.propia = (k, L) => { YO = k; S[k] = resumir(L); pone(K(k), S[k]); if (!S[otra()]) S[otra()] = lee(K(otra()), null); return `<div class="glass ${k === "nba" ? "" : "card "}caja" data-caja>${dentro()}</div>`; };
  /* leer(archivo) baja y abre un archivo cifrado del registro */
  CAJA.bajar = async leer => { fuente = leer || fuente; if (!fuente || !YO || Date.now() - t0 < 60e3) return; t0 = Date.now(); const o = otra(), g = lee(K(o), null);
    if (g && Date.now() - g.ts < 5 * 60e3 && g.ts !== (S[o] || {}).nube) { S[o] = g; pinta(); return; } // la otra app se usó recién acá: lo suyo está más fresco que la nube
    try { const X = await fuente(o === "fut" ? "reg.json" : "tkc.json"), L = X && (o === "fut" ? X.r : X.t); if (!L) return; S[o] = resumir(Object.values(L).map(x => o === "fut" ? deFut(x) : deNba(x))); pinta(); } catch (e) { } };
  document.addEventListener("click", e => { if (!(e.target.closest && e.target.closest("[data-cjx]"))) return; e.stopPropagation(); cerr = cerr ? 0 : 1; pone("caja_cerr", cerr); pinta(); }, true);
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-cj]"); if (!b) return; e.stopPropagation(); per = b.dataset.cj; pone("caja_per", per); pinta(); }, true);
  addEventListener("storage", e => { if (YO && e.key === K(otra())) { S[otra()] = lee(e.key, null); pinta(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) CAJA.bajar(); }); setInterval(() => { if (!document.hidden) CAJA.bajar(); }, 180e3);
})(typeof globalThis !== "undefined" ? globalThis : window);
