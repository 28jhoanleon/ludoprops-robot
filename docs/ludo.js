/* 💰 Sure bets y la jornada de mañana (LudoProps) */
(() => {
  const $ = id => document.getElementById(id), esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, lsw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.debug("ludo", e); } };
  let CU = ls("ludoCu", null), MAN = ls("ludoMan", null), AB = ls("ludoAb", {}), PLATA = ls("ludoPlata", 100000), U = {};
  const f = x => x.toFixed(2).replace(".", ","), $m = x => "$" + Math.round(x).toLocaleString("es-AR"), L = () => window.LP;
  const lin = x => (x.u ? "menos de " + String(x.l).replace(".", ",") : (Math.floor(x.l) + 1) + "+") + " " + esc(L().mName({ pk: x.pk, m: "" }).toLowerCase());
  const caja = (id, t, s, c) => '<details class="glass card cmb" data-lu="' + id + '"' + (AB[id] ? " open" : "") + '><summary><span>' + t + '</span><span class="sub">' + s + '</span></summary>' + c + '</details>';
  const nota = t => '<div class="sub" style="margin-top:8px">' + t + '</div>', logo = eq => window.APP.logo(eq, "s");

  function sureHtml() {
    const now = Date.now(), min = CU ? Math.round((now - CU.ts) / 60000) : 0, S = CU && min < 180 ? (CU.sure || []) : []; const BU = S.filter(x => x.r <= 5), DU = S.filter(x => x.r > 5);
    const T = Math.max(0, PLATA) || 0, fila = x => { const a = 1 / x.qa, b = 1 / x.qb, A = T * a / (a + b), B = T - A, g = A * x.qa - T; return '<div class="cbx"><div class="cbh"><span><b>' + esc(x.n) + '</b> <span class="sub">' + esc(x.pj) + (x.h ? " · " + window.LP.salto(x.h) : "") + '</span></span><span class="q">+' + f(x.r) + '%</span></div><div class="sub">' + lin({ ...x, u: 0 }) + ' en <b>' + esc(x.ca) + '</b> a ' + f(x.qa) + ' → poné <b>' + $m(A) + '</b></div><div class="sub">' + lin({ ...x, u: 1 }) + ' en <b>' + esc(x.cb) + '</b> a ' + f(x.qb) + ' → poné <b>' + $m(B) + '</b></div><div class="sub">Salga lo que salga ganás <b style="color:#30d158">' + $m(g) + '</b></div></div>'; };
    return caja("sure", "💰 Sure bets", BU.length ? BU.length + " · hasta +" + f(Math.max(...BU.map(x => x.r))) + "%" : S.length ? S.length + " dudosas" : "ninguna ahora",
      '<div class="cq" style="margin-top:8px"><input id="luPlata" inputmode="numeric" value="' + T + '"><span class="sub">plata total a repartir</span></div>' + (S.length ? BU.sort((a, b) => (/bplay/i.test(a.ca + a.cb) - /bplay/i.test(b.ca + b.cb)) || b.r - a.r).slice(0, 5).map(fila).join("") + (DU.length ? '<div class="al" style="margin-top:8px">⚠️ Otras ' + DU.length + " dan más de 5%: casi siempre es una cuota vieja o mal cargada, y la casa puede anularla. No las muestro.</div>" : "") : nota("Ahora no hay ninguna. Se revisa cada media hora mientras queden partidos.")) +
      '<div class="cbb"><a class="btn s" href="https://ludoprops.com/#v=dif" target="_blank" rel="noopener">Ver las de este momento en LudoProps ↗</a></div>' +
      nota((CU ? "Leídas hace " + min + " min. " : "") + "Jugás el más en una casa y el menos en la otra, como <b>simples</b>. Antes de poner plata abrí las dos cuotas: si una cambió, ya no sirve. Fijate también que las dos casas devuelvan la apuesta si el jugador no juega."));
  }
  function render(o) {
    U = { ...U, ...o, REM: window.APP.st().REM }; const e = $("ludo"); if (!e || !U.REM) return; if (document.activeElement && document.activeElement.id == "luPlata") return;
    e.innerHTML = sureHtml();
    e.querySelectorAll("details").forEach(d => d.addEventListener("toggle", () => { AB[d.dataset.lu] = d.open ? 1 : 0; lsw("ludoAb", AB); }));
    const i = $("luPlata"); if (i) i.onchange = () => { PLATA = parseInt(i.value.replace(/\D/g, "")) || 0; lsw("ludoPlata", PLATA); i.blur(); render({}); };
  }
  window.LUDO = { render, sure(c) { if (c) { CU = c; lsw("ludoCu", c); } }, manana(m) { if (m) { MAN = m; lsw("ludoMan", m); } }, man: hoy => MAN && MAN.r && MAN.r.length && MAN.fecha > (hoy || L().artParts().fecha) ? MAN : null };
})();
