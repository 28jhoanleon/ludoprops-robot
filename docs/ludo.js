/* Lo que sale de LudoProps además de las líneas: 💰 sure bets, 📅 mañana, 🤖 "Armar apuesta" y 🚑 los que suben con las bajas */
(() => {
  const $ = id => document.getElementById(id), esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, lsw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  let CU = ls("ludoCu", null), MAN = ls("ludoMan", null), AB = ls("ludoAb", {}), PLATA = ls("ludoPlata", 100000), U = {}, CB = {};
  const f = x => x.toFixed(2).replace(".", ","), $m = x => "$" + Math.round(x).toLocaleString("es-AR"), L = () => window.LP;
  const lin = x => (x.u ? "menos de " + String(x.l).replace(".", ",") : (Math.floor(x.l) + 1) + "+") + " " + esc(L().mName({ pk: x.pk, m: "" }).toLowerCase());
  const caja = (id, t, s, c) => '<details class="glass card cmb" data-lu="' + id + '"' + (AB[id] ? " open" : "") + '><summary><span>' + t + '</span><span class="sub">' + s + '</span></summary>' + c + '</details>';
  const nota = t => '<div class="sub" style="margin-top:8px">' + t + '</div>', logo = eq => window.APP.logo(eq, "s");
  const reg = k => { let n = 0, g = 0, u = 0; Object.values((U.AUD && U.AUD.dias) || {}).forEach(d => (d.cmb || []).forEach(c => { if (c.k == k) { n++; g += c.g; u += c.u; } })); return n ? '<div class="sub">Registro: salió <b>' + g + " de " + n + '</b> · <b style="color:' + (u >= 0 ? "#30d158" : "#ff453a") + '">' + (u >= 0 ? "+" : "−") + f(Math.abs(u)) + "u</b></div>" : '<div class="sub">Recién se empieza a medir.</div>'; };
  const combo = (c, tit, casa, q, pr, S, cuota, fecha) => { CB[c] = { casa, q, fecha, S }; return '<div class="cbx"><div class="cbh"><span><b>' + tit + '</b></span><span class="q">' + f(q) + '</span></div><div class="cbs"><span>Chance de toda ≈ <b>' + Math.round(pr * 100) + '%</b></span><span class="sub">' + casa + '</span></div>' + S.map(p => '<div class="cbl">' + logo(p.eq) + '<span class="in"><b>' + esc(p.n) + ' <span class="sub">(' + esc(L().corto(p.eq)) + ')</span></b><span class="sub">' + lin(p) + '</span></span><span class="c">' + f(cuota(p)) + '</span></div>').join("") + '<div class="cbb"><button class="btn s" data-lutk="' + c + '">🎟️ Guardar ticket</button></div></div>'; };

  function sureHtml() {
    const now = Date.now(), min = CU ? Math.round((now - CU.ts) / 60000) : 0, S = CU && min < 180 ? (CU.sure || []) : [];
    const T = Math.max(0, PLATA) || 0, fila = x => { const a = 1 / x.qa, b = 1 / x.qb, A = T * a / (a + b), B = T - A, g = A * x.qa - T; return '<div class="cbx"><div class="cbh"><span><b>' + esc(x.n) + '</b> <span class="sub">' + esc(x.pj) + (x.h ? " · " + x.h : "") + '</span></span><span class="q">+' + f(x.r) + '%</span></div><div class="sub">' + lin({ ...x, u: 0 }) + ' en <b>' + esc(x.ca) + '</b> a ' + f(x.qa) + ' → poné <b>' + $m(A) + '</b></div><div class="sub">' + lin({ ...x, u: 1 }) + ' en <b>' + esc(x.cb) + '</b> a ' + f(x.qb) + ' → poné <b>' + $m(B) + '</b></div><div class="sub">Salga lo que salga ganás <b style="color:#30d158">' + $m(g) + '</b></div></div>'; };
    return caja("sure", "💰 Sure bets", S.length ? S.length + " · hasta +" + f(Math.max(...S.map(x => x.r))) + "%" : "ninguna ahora",
      '<div class="cq" style="margin-top:8px"><input id="luPlata" inputmode="numeric" value="' + T + '"><span class="sub">plata total a repartir</span></div>' + (S.length ? S.slice().sort((a, b) => b.r - a.r).slice(0, 8).map(fila).join("") : nota("Ahora no hay ninguna. Se revisa cada media hora mientras queden partidos.")) +
      '<div class="cbb"><a class="btn s" href="https://ludoprops.com/#v=dif" target="_blank" rel="noopener">Ver las de este momento en LudoProps ↗</a></div>' +
      nota((CU ? "Leídas hace " + min + " min. " : "") + "Jugás el más en una casa y el menos en la otra, como <b>simples</b>. Antes de poner plata abrí las dos cuotas: si una cambió, ya no sirve. Fijate también que las dos casas devuelvan la apuesta si el jugador no juega."));
  }
  function mananaHtml() {
    const hoyF = L().artParts().fecha; if (!MAN || !MAN.r || MAN.fecha <= ((U.REM || {}).fecha || hoyF)) return "";
    const R = MAN.r.map(p => ({ ...p, fecha: MAN.fecha })), aj = L().ajusteReal(U.AUD && U.AUD.dias), d = new Date(MAN.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric" });
    const una = k => L().trio(R, k).map(c => ({ ...c, S: c.L.map(i => R[i]) })), B = una("betano"), T = una("b365"), usar = B.length >= T.length ? ["Betano", B, p => p.cb] : ["bet365", T, p => p.c3];
    return caja("man", "📅 Mañana", d + " · " + MAN.g.length + " partidos", (usar[1].length ? usar[1].map(c => combo("m" + c.k, { d: "✌️ Doble", t: "🎯 Triple", c: "🚀 De 5" }[c.k], usar[0], c.S.reduce((a, p) => a * usar[2](p), 1), c.S.reduce((a, p) => a * L().prob(p) * aj, 1), c.S.map(p => ({ ...p, u: 0 })), usar[2], MAN.fecha)).join("") : nota("Todavía no hay líneas firmes con cuota para mañana.")) + nota("Son las primeras cuotas: pueden cambiar con las lesiones. El día del partido manda la tarjeta 🧪."));
  }
  function armHtml(viva) {
    const Z = ((U.REM || {}).arm || []).filter(viva).map(x => ({ ...x, fecha: U.REM.fecha })), I = L().armado(Z); if (!I.length) return "";
    const C = L().armadoCombos(Z).map(c => { const S = c.L.map(i => Z[i]); return combo("a" + c.k, { ad: "✌️ Doble", at: "🎯 Triple", ac: "🚀 De 5" }[c.k], "Betano", S.reduce((a, x) => a * x.q, 1), S.reduce((a, x) => a * x.pr / 100, 1), S, x => x.q, U.REM.fecha) + reg(c.k); }).join("");
    return caja("arm", "🤖 Lo que arma LudoProps", I.length + " líneas", I.slice(0, 10).map(i => { const x = Z[i]; return '<div class="cbl">' + logo(x.eq) + '<span class="in"><b>' + esc(x.n) + ' <span class="sub">(' + esc(L().corto(x.eq)) + ')</span></b><span class="sub">' + lin(x) + ' · LudoProps le da ' + x.pr + '%' + (x.pr / 100 * x.q > 1 ? ' · <span style="color:#30d158">paga de más</span>' : '') + '</span></span><span class="c">' + f(x.q) + '</span></div>'; }).join("") + C + nota('Es su botón "Armar apuesta" de cada partido, con más y menos. El Registro lo mide para ver si de verdad gana.'));
  }
  function subenHtml(viva) {
    const D = (window.APP.st().data || []).filter(viva), X = L().suben(D, (U.REM || {}).sin); if (!X.length) return "";
    return caja("sin", "🚑 Suben con las bajas", X.length + " hoy", X.slice(0, 8).map(s => { const p = D[s.i]; return '<div class="cbl">' + logo(p.eq) + '<span class="in"><b>' + esc(p.n) + ' <span class="sub">(' + esc(L().corto(p.eq)) + ')</span></b><span class="sub">' + lin({ pk: L().pkOf(p), l: p.l }) + ' · proyecta <b>' + String(s.proy).replace(".", ",") + '</b> (+' + String(s.mas).replace(".", ",") + ' sin ' + esc(s.s.fa) + ')</span></span><span class="c">' + f(p.cb) + '</span></div>'; }).join("") + nota("La proyección ya cuenta quién falta hoy y queda 12% o más arriba de la línea. Se empieza a medir en el Registro."));
  }
  function render(o) {
    U = { ...U, ...o, REM: window.APP.st().REM }; const e = $("ludo"); if (!e || !U.REM) return; if (document.activeElement && document.activeElement.id == "luPlata") return; CB = {};
    const viva = x => { const g = (U.REM.g || []).find(g => g[0] == x.eq || g[1] == x.eq), t = g && L().startOf(U.REM.fecha, g[2]); return !t || Date.now() < +t; };
    e.innerHTML = sureHtml() + mananaHtml() + armHtml(viva) + subenHtml(viva);
    e.querySelectorAll("details").forEach(d => d.addEventListener("toggle", () => { AB[d.dataset.lu] = d.open ? 1 : 0; lsw("ludoAb", AB); }));
    e.querySelectorAll("[data-lutk]").forEach(b => b.onclick = () => { const c = CB[b.dataset.lutk]; if (!c || !window.TK) return; window.TK.nuevo({ casa: c.casa, cuota: +c.q.toFixed(2), fecha: c.fecha, patas: c.S.map(p => Object.assign({ n: p.n, pk: L().pkOf(p), l: p.l }, p.u ? { u: 1 } : {})) }); window.APP.irTab("tk"); });
    const i = $("luPlata"); if (i) i.onchange = () => { PLATA = parseInt(i.value.replace(/\D/g, "")) || 0; lsw("ludoPlata", PLATA); i.blur(); render({}); };
  }
  window.LUDO = { render, sure(c) { if (c) { CU = c; lsw("ludoCu", c); } }, manana(m) { if (m) { MAN = m; lsw("ludoMan", m); } } };
})();
