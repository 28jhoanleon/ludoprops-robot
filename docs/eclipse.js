/* 🌗 Interruptor día / noche con eclipse, el mismo en las dos apps. Se toca o se arrastra.
   Si no se toca, sigue al celular en vivo. Si se elige a mano, vale hasta que el celular vuelva a cambiar de modo: así nunca queda trabado.
   p va de 0 (día) a 1 (noche): el sol pierde los rayos, queda el anillo dorado con la pantalla a oscuras, y de ahí sale la luna */
(() => {
  const R = document.documentElement, M = matchMedia("(prefers-color-scheme:dark)"), Q = matchMedia("(prefers-reduced-motion:reduce)");
  const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, pone = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.debug("lee", e) } };
  const sis = () => M.matches ? "dark" : "light", elegido = () => { const t = lee("tema"); return t === "dark" || t === "light" ? t : "auto"; };
  const vence = () => { if (elegido() === "auto") return; const s = lee("temaSis"); if (!s) pone("temaSis", sis()); else if (s !== sis()) pone("tema", "auto"); };
  const fija = () => { const t = elegido(); if (t === "auto") delete R.dataset.theme; else R.dataset.theme = t; }, modo = () => R.dataset.theme || sis();
  vence(); fija();
  const css = `#tema.ecl{all:unset;box-sizing:border-box;position:relative;flex:none;width:70px;height:34px;margin:0 1px;border-radius:99px;cursor:pointer;touch-action:pan-y;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-shadow:inset 0 0 0 1px rgba(127,127,127,.3),inset 0 1.5px 4px rgba(0,0,0,.14)}
#tema.ecl:focus-visible{outline:2px solid currentColor;outline-offset:2px}#tema.ecl::after{content:"";position:absolute;inset:-6px -3px}
#tema.ecl svg{position:absolute!important;display:block;width:24px!important;height:24px!important;stroke:none;fill:none;overflow:visible;pointer-events:none}#tema.ecl .fs{left:8px;top:7.5px;color:#f5f1e8}#tema.ecl .fl{right:8px;top:7.5px;color:#1c1c20}
#tema.ecl .bo{position:absolute;left:3px;top:3px;width:34px;height:28px;border-radius:99px;will-change:transform;pointer-events:none}#tema.ecl .bo svg{left:5px;top:2px}#tema.ecl .fs,#tema.ecl .fl{width:19px!important;height:19px!important}
html.ecl-ya *,html.ecl-ya *::before,html.ecl-ya *::after{transition:none!important}
#apagon{position:fixed;inset:0;z-index:2147483000;pointer-events:none;opacity:0;display:none;will-change:opacity}`;
  const ra = (a, b, w) => [0, 45, 90, 135, 180, 225, 270, 315].map(g => { const c = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180); return `M${(c * a).toFixed(2)} ${(s * a).toFixed(2)}L${(c * b).toFixed(2)} ${(s * b).toFixed(2)}`; }).join("");
  const lim = x => Math.max(0, Math.min(1, x)), sua = x => (x = lim(x), x * x * (3 - 2 * x)), REC = 30;
  let b, bo, ap, E = {}, p = 0, cuadro = 0;
  function pinta() {
    const med = Math.exp(-Math.pow((p - .5) / .17, 2)), rayos = 1 - sua(p / .36), corre = sua((p - .52) / .48), noche = sua((p - .18) / .28);
    bo.style.transform = `translate3d(${(p * REC).toFixed(2)}px,0,0) scale(${(1 + .05 * med).toFixed(3)})`;
    bo.style.background = `linear-gradient(160deg,rgba(255,255,255,${(.95 - .73 * noche).toFixed(2)}),rgba(255,255,255,${(.6 - .53 * noche).toFixed(2)}))`;
    bo.style.boxShadow = `inset 0 0 0 1px rgba(255,${Math.round(255 - 43 * med)},${Math.round(255 - 125 * med)},${(.85 - .5 * noche + .35 * med).toFixed(2)}),0 2px 7px rgba(0,0,0,${(.2 + .2 * noche).toFixed(2)}),0 0 ${(14 * med).toFixed(1)}px rgba(255,205,120,${(.5 * med).toFixed(2)})`;
    E.r.setAttribute("opacity", rayos); E.r.setAttribute("transform", `rotate(${(p * 150).toFixed(1)}) scale(${(.55 + .45 * rayos).toFixed(3)})`);
    E.d.setAttribute("r", (4 + 2 * sua(p / .45)).toFixed(2)); E.d.setAttribute("opacity", 1 - sua((p - .5) / .12));
    E.l.setAttribute("opacity", sua((p - .47) / .1)); E.m.setAttribute("cx", (3.7 * corre).toFixed(2)); E.m.setAttribute("cy", (-2.7 * corre).toFixed(2)); E.m.setAttribute("r", (5.85 - .35 * corre).toFixed(2));
    E.a.setAttribute("opacity", (med * noche).toFixed(3)); E.h.setAttribute("opacity", (med * sua((p - .4) / .1)).toFixed(3)); E.f.setAttribute("opacity", Math.pow(med, 4).toFixed(3));
    E.fs.style.opacity = sua((p - .62) / .38) * .75; E.fl.style.opacity = (1 - sua(p / .38)) * .7;
    ap.style.opacity = (med * .93).toFixed(3); ap.style.display = med > .02 && viva ? "block" : "none";
  }
  let viva = false; // el apagón solo mientras se mueve
  const pasa = () => { const t = p > .5 ? "dark" : "light"; if (modo() !== t) R.dataset.theme = t; };
  function luz() { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; ap.style.background = `radial-gradient(circle at ${x}px ${y}px,transparent 40px,rgba(0,0,0,.85) 110px,#000 45vh)`; }
  /* Dos tramos: responde al toque enseguida y llega rápido al eclipse; ahí, quieto y a oscuras, se cambia el tema (es lo pesado: el celular repinta todo)
     y recién cuando terminó de pintar sigue. Así la demora no se ve. El reloj avanza como mucho 34 ms por cuadro: si uno tarda, no salta */
  function tramo(de, a, ms, sigue) { let k = 0, u = 0; const paso = t => { k = Math.min(1, k + (u ? Math.min(34, t - u) : 16) / ms); u = t; p = de + (a - de) * (1 - (1 - k) * (1 - k)); pinta(); k < 1 ? cuadro = requestAnimationFrame(paso) : sigue(); }; cuadro = requestAnimationFrame(paso); }
  function va(a, listo) {
    cancelAnimationFrame(cuadro); const de = p, fin = () => { p = a; viva = false; pasa(); pinta(); b.setAttribute("aria-checked", a ? "true" : "false"); listo && listo(); };
    if (Q.matches || document.hidden || de === a) return fin(); viva = true; luz(); R.dataset.theme = modo();
    if ((de - .5) * (a - .5) >= 0) return tramo(de, a, 90 + 260 * Math.abs(a - de), fin);
    tramo(de, .5, 60 + 300 * Math.abs(.5 - de), () => { R.classList.add("ecl-ya"); R.dataset.theme = a ? "dark" : "light"; cuadro = requestAnimationFrame(() => { cuadro = requestAnimationFrame(() => { R.classList.remove("ecl-ya"); tramo(.5, a, 260, fin); }); }); });
  }
  const elige = a => { const t = a ? "dark" : "light"; if (t === sis()) pone("tema", "auto"); else { pone("tema", t); pone("temaSis", sis()); } va(a, fija); };
  function arma() {
    b = document.getElementById("tema"); if (!b) return; const s = document.createElement("style"); s.textContent = css; document.head.append(s);
    b.className = "ecl"; b.setAttribute("role", "switch"); b.setAttribute("aria-label", "Modo noche"); b.title = "Día / noche";
    const SOL = `<path d="${ra(6.4, 8.8)}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle r="3.6" stroke="currentColor" stroke-width="1.5"/>`, LUNA = `<path d="M6 1.600A6.200 6.200 0 1 1-1.600-6 4.900 4.900 0 0 0 6 1.600Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>`;
    b.innerHTML = `<svg class="fs" viewBox="-12 -12 24 24" aria-hidden="true">${SOL}</svg><svg class="fl" viewBox="-12 -12 24 24" aria-hidden="true">${LUNA}</svg><span class="bo"><svg viewBox="-12 -12 24 24" aria-hidden="true"><defs><mask id="eclM" maskUnits="userSpaceOnUse" x="-12" y="-12" width="24" height="24"><rect x="-12" y="-12" width="24" height="24" fill="#fff"/><circle data-e="m" r="5.85" fill="#000"/></mask><radialGradient id="eclH"><stop offset=".47" stop-color="#ffcf7a" stop-opacity="0"/><stop offset=".5" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient></defs><circle data-e="h" r="12" fill="url(#eclH)" opacity="0"/><path data-e="r" d="${ra(6.6, 9)}" stroke="#1c1c20" stroke-width="1.700" stroke-linecap="round"/><circle data-e="d" r="4" fill="#1c1c20"/><circle data-e="l" r="6.300" fill="#fffaf0" mask="url(#eclM)"/><circle data-e="a" r="6.300" stroke="#ffdc94" stroke-width="1.100"/><g data-e="f"><circle cx="4.500" cy="-4.500" r="2.600" fill="#ffe9b8" opacity=".5"/><circle cx="4.500" cy="-4.500" r="1.200" fill="#fff"/></g></svg></span>`;
    b.querySelectorAll("[data-e]").forEach(x => E[x.dataset.e] = x); E.fs = b.querySelector(".fs"); E.fl = b.querySelector(".fl"); bo = b.querySelector(".bo"); ap = document.createElement("div"); ap.id = "apagon"; ap.setAttribute("aria-hidden", "true"); document.body.append(ap);
    p = modo() === "dark" ? 1 : 0; pinta(); b.setAttribute("aria-checked", p ? "true" : "false");
    let x0 = null, p0 = 0, mov = 0, hecho = -1e9;
    b.addEventListener("pointerdown", e => { x0 = e.clientX; p0 = p; mov = 0; try { b.setPointerCapture(e.pointerId); } catch (x) { console.debug("arma", x) } });
    b.addEventListener("pointermove", e => { if (x0 == null) return; const d = e.clientX - x0; if (!mov && Math.abs(d) < 4) return; if (!mov) { mov = 1; cancelAnimationFrame(cuadro); viva = !Q.matches; luz(); R.dataset.theme = modo(); } p = lim(p0 + d / REC); pasa(); pinta(); });
    const suelta = e => { if (x0 == null) return; x0 = null; if (mov) { hecho = performance.now(); elige(p > .5 ? 1 : 0); } }; b.addEventListener("pointerup", suelta); b.addEventListener("pointercancel", suelta);
    b.addEventListener("click", e => { e.stopPropagation(); if (performance.now() - hecho < 400) return; elige(modo() === "dark" ? 0 : 1); });
  }
  // Al salir y volver, el iPhone cambia de modo ida y vuelta para sacar la foto de la app: si eso agarra al eclipse a mitad de camino,
  // lo corto y dejo el interruptor en el modo que de verdad se ve (antes seguía hasta la luna con la pantalla en claro)
  const pone1 = a => { cancelAnimationFrame(cuadro); R.classList.remove("ecl-ya"); fija(); viva = false; p = a === "dark" ? 1 : 0; pinta(); b.setAttribute("aria-checked", p ? "true" : "false"); };
  const revisa = () => { if (!b || document.hidden) return; vence(); fija(); const a = modo(); if (!viva && p !== (a === "dark" ? 1 : 0)) pone1(a); };
  document.addEventListener("visibilitychange", () => setTimeout(revisa, 60)); addEventListener("pageshow", () => setTimeout(revisa, 60));
  // El celular cambió de modo: se ve el eclipse en vivo
  M.addEventListener("change", () => { const antes = R.dataset.theme || (M.matches ? "light" : "dark"); vence(); const a = elegido() === "auto" ? sis() : elegido(); if (!b) return fija(); if (antes === a) return pone1(a); R.dataset.theme = antes; va(a === "dark" ? 1 : 0, fija); });
  addEventListener("storage", e => { if (e.key !== "tema") return; const a = elegido() === "auto" ? sis() : elegido(); b ? va(a === "dark" ? 1 : 0, fija) : fija(); });
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", arma) : arma();
})();
