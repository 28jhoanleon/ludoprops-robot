/* Efectos de Props Fútbol: íconos dibujados, isla de aviso y deslizar para confirmar.
   Nada acá mira la página con observadores ni toca #main por su cuenta: solo actúa cuando la app lo llama o cuando tocás. */
(() => {
  const CALMA = matchMedia("(prefers-reduced-motion:reduce)");
  /* ---------- Íconos: los compartidos con NBA (../iconos.js) y los que solo usa fútbol, con el mismo trazo ---------- */
  const D = { tick: "M5 12.500l4.500 4.500L19 7.500", cruz: "M6.500 6.500l11 11M17.500 6.500l-11 11", robot: "M7.500 8.500h9a3 3 0 0 1 3 3V16a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-4.500a3 3 0 0 1 3-3zM12 8.500V5M9.300 12.800v1.600M14.700 12.800v1.600M2 12.500v2.500M22 12.500v2.500",
    cam: "M4 8h3.300l1.700-2.500h6L16.700 8H20a1.500 1.500 0 0 1 1.500 1.500V18a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V9.500A1.500 1.500 0 0 1 4 8zM12 16.700a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600", calc: "M7 3.500h10a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500H7A1.500 1.500 0 0 1 5.500 19V5A1.500 1.500 0 0 1 7 3.500zM8.800 7.500h6.400M9 12v.1M12 12v.1M15 12v.1M9 16v.1M12 16v.1M15 16v.1",
    camp: "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4M12 5V3.500", copia: "M9 8.500h9.500a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9.500a1 1 0 0 1 1-1zM15.500 8.500V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h3", plata: "M3 6.500h18v11H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6 9.500v5M18 9.500v5",
    guante: "M7.500 21v-4L4 12.500a1.500 1.500 0 0 1 2.400-1.800L8 12.500V5.500a1.400 1.400 0 0 1 2.800 0V4.400a1.400 1.400 0 0 1 2.800 0v1.100a1.400 1.400 0 0 1 2.800 0v2a1.400 1.400 0 0 1 2.800 0V14l-1.700 3.500V21zM7.500 18h10", pieza: "M4 8.500h4.500a2 2 0 1 1 3.500 0h4V13a2 2 0 1 1 0 3.500V21H4z", sube: "M3 17l6-6 4 4 8-8.500M15.500 6.500H21V12", baja: "M3 7l6 6 4-4 8 8.500M15.500 17.500H21V12",
    celu: "M8 2.500h8A1.500 1.500 0 0 1 17.500 4v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500zM11 18.500h2", cambio: "M4 9h12l-3-3M20 15H8l3 3", agenda: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8.500 3v4M15.500 3v4", lupa: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.300 15.300 20.500 20.500", link: "M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1",
    lapiz: "M4 20l1-4.500L16 4.500a1.800 1.800 0 0 1 2.500 0l1 1a1.800 1.800 0 0 1 0 2.500L8.500 19zM14 6.500l3.500 3.500", graf: "M4 20h16M7 16.500V11M12 16.500V6M17 16.500v-3.500", iman: "M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4", cohete: "M12 3c3 2 4.500 5 4.500 8.500L15 16H9l-1.500-4.500C7.500 8 9 5 12 3zM7.700 12 5 14.500V18l4-2M16.300 12l2.700 2.500V18l-4-2M12 19v2.500M12 8.500v2", cancha: "M4.500 5.500h15a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17V7a1.500 1.500 0 0 1 1.500-1.500zM12 5.500v13M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5", luz: "M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9" };
  const svg = (k, d) => `<svg class="ico i-${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { ...(window.IC || {}), ...Object.fromEntries(Object.entries(D).map(([k, d]) => [k, svg(k, d)])) };
  I.vivo = I.luz.replace("i-luz", "i-luz i-vivo"); I.justo = I.luz.replace("i-luz", "i-luz i-justo");
  const MAPA = { "✅": "tick", "❌": "cruz", "🤖": "robot", "⚠": "ojo", "⏳": "hora", "🕒": "hora", "🕐": "hora", "⏱": "hora", "🔔": "camp", "💸": "plata", "💵": "plata", "🎯": "meta", "🧤": "guante", "📋": "copia", "🧩": "pieza", "🧮": "calc", "📈": "sube", "📉": "baja", "📱": "celu", "🔁": "cambio", "📷": "cam",
    "📅": "agenda", "🔎": "lupa", "🔭": "lupa", "🔗": "link", "📝": "lapiz", "✏": "lapiz", "📊": "graf", "🧲": "iman", "🚀": "cohete", "🧪": "lab", "🎟": "tk", "🔒": "cand", "⚡": "rayo", "🔴": "vivo", "🟡": "justo", "❔": "info", "🏟": "cancha", "🧭": "brujula", "💰": "plata", "➕": "mas" };
  // Cambia los emojis por íconos en el texto ya armado, antes de ponerlo en la página (no toca etiquetas, listas desplegables ni cuadros de texto)
  const RE = new RegExp("<(textarea|option)\\b[\\s\\S]*?</\\1>|<[^>]*>|(" + Object.keys(MAPA).join("|") + ")\\uFE0F?", "gu");
  const iconos = h => String(h).replace(RE, (m, _t, e) => (e && I[MAPA[e]]) || m);

  /* ---------- Isla: baja desde arriba cuando un jugador cumple, y se guarda sola ---------- */
  const COLA = []; let on = 0;
  function isla(tit, eq, sub, va, tot, alTocar) { if (document.hidden || COLA.length > 2) return; COLA.push([tit, eq, sub, va, tot, alTocar]); if (!on) sigue() }
  function sigue() {
    const q = COLA.shift(); if (!q) { on = 0; return } on = 1;
    const calma = CALMA.matches, d = document.createElement("button"); d.type = "button"; d.className = "isla";
    d.innerHTML = `<span class="is-ok">${I.tick}</span><span class="is-tx"><b><span></span> <i></i></b><small></small></span><span class="is-pt">${q[4] > 1 && q[4] <= 10 ? Array.from({ length: q[4] }, (_, i) => `<i class="${i < q[3] ? "on" : ""}"></i>`).join("") : ""}</span>`;
    d.querySelector("b span").textContent = q[0]; d.querySelector("b i").textContent = q[1] || ""; d.querySelector("small").textContent = q[2];
    document.body.append(d); // va en <body>, afuera de #main: no dispara ningún redibujado
    let ido = 0; const cerrada = "inset(0 41% 0 41% round 40px)", abierta = "inset(0 0% 0 0% round 40px)";
    const chau = () => { if (ido) return; ido = 1; clearTimeout(tm);
      d.animate(calma ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: "none", clipPath: abierta, opacity: 1 }, { transform: "translateY(-6px)", clipPath: cerrada, opacity: 1, offset: .6 }, { transform: "translateY(-90px)", clipPath: cerrada, opacity: 0 }], { duration: calma ? 200 : 420, easing: "ease-in", fill: "forwards" });
      setTimeout(() => { d.remove(); sigue() }, calma ? 210 : 430) }; // por reloj y no por "terminó la animación": si el iPhone la corta, igual se va
    const tm = setTimeout(chau, 4600); d.onclick = () => { if (q[5]) q[5](); chau() };
    if (calma) { d.animate([{ opacity: 0 }, { opacity: 1 }], 200); return }
    d.animate([{ transform: "translateY(-90px)", clipPath: cerrada }, { transform: "translateY(4px)", clipPath: cerrada, offset: .42 }, { transform: "none", clipPath: abierta }], { duration: 640, easing: "cubic-bezier(.2,.9,.25,1)" });
    d.querySelector(".is-tx").animate([{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 400, fill: "backwards" });
    d.querySelector(".is-ok path").animate([{ strokeDashoffset: 24 }, { strokeDashoffset: 0 }], { duration: 380, delay: 460, fill: "backwards", easing: "ease-out" });
    const u = d.querySelectorAll(".is-pt .on"); if (u.length) u[u.length - 1].animate([{ transform: "scale(0)" }, { transform: "scale(2)", offset: .6 }, { transform: "none" }], { duration: 420, delay: 900, fill: "backwards" });
  }

  /* ---------- Deslizar para confirmar: hay que llevarlo hasta el final, un toque suelto no hace nada ----------
     Escucha una sola vez en el documento (sirve aunque la pantalla se vuelva a dibujar). Mientras lo estás arrastrando,
     ocupado() le dice a la app que espere para redibujar, con un tope de 10 s por las dudas. */
  let S = null, hasta = 0;
  const pon = (v, suelto) => { S.x = v; S.c.classList.toggle("suelto", !!suelto); S.c.style.setProperty("--x", v + "px"); S.c.style.setProperty("--a", S.W ? v / S.W : 0) };
  const mide = b => { const c = b.parentElement; S = { b, c, x: 0, x0: null, W: c.clientWidth - b.offsetWidth - 8 }; hasta = Date.now() + 10000 };
  const puede = c => { const e = new CustomEvent("desliza-puede", { bubbles: true, cancelable: true }); return c.dispatchEvent(e) };
  const listo = () => { const s = S; pon(S.W, 1); s.c.classList.add("ya"); s.c.querySelector("span").textContent = "Anotado"; s.b.innerHTML = I.tick; hasta = Date.now() + 1500;
    setTimeout(() => { S = null; hasta = 0; s.c.dispatchEvent(new CustomEvent("desliza-listo", { bubbles: true })) }, 560) };
  const suelta = si => { if (!S || S.x0 == null) return; S.x0 = null; if (si && S.x > S.W * .86 && puede(S.c)) return listo(); pon(0, 1); S = null; hasta = 0 };
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest(".desl>button"); if (!b || S) return; mide(b); S.x0 = e.clientX; S.id = e.pointerId; try { b.setPointerCapture(e.pointerId) } catch (_) { window.COMUN && window.COMUN.anota("suelta", _) } });
  document.addEventListener("pointermove", e => { if (S && S.x0 != null && e.pointerId === S.id) pon(Math.max(0, Math.min(S.W, e.clientX - S.x0))) }, { passive: true });
  document.addEventListener("pointerup", e => { if (S && e.pointerId === S.id) suelta(1) });
  document.addEventListener("pointercancel", e => { if (S && e.pointerId === S.id) suelta(0) });
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".desl>button"); if (!b || e.detail !== 0 || S) return; mide(b); if (puede(S.c)) listo(); else { S = null; hasta = 0 } }); // teclado y lector de pantalla
  /* ---------- Mantener apretado (borrar): se llena en 0,9 s; si soltás antes, no pasa nada y te explica cómo ---------- */
  let H = null; const txt = (b, t) => { b.querySelector("span").textContent = t };
  const pide = b => { b.classList.add("pide"); txt(b, "Mantené apretado"); setTimeout(() => { if (b.isConnected && (!H || H.b !== b)) { b.classList.remove("pide"); txt(b, "Borrar") } }, 1800) };
  const cumple = b => { H = null; hasta = 0; b.dispatchEvent(new CustomEvent("mantuvo", { bubbles: true })) };
  const afloja = () => { if (!H) return; const { b, tm } = H; clearTimeout(tm); H = null; b.classList.remove("va"); pide(b) };
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest(".mant"); if (!b || H || e.button) return; H = { b, id: e.pointerId, x: e.clientX, y: e.clientY, tm: setTimeout(() => cumple(b), 920) }; hasta = Date.now() + 3000; b.classList.remove("pide"); b.classList.add("va"); txt(b, "Borrando…") });
  document.addEventListener("pointermove", e => { if (H && e.pointerId === H.id && Math.hypot(e.clientX - H.x, e.clientY - H.y) > 28) afloja() }, { passive: true });
  document.addEventListener("pointerup", afloja); document.addEventListener("pointercancel", afloja);
  document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest(".mant,.desl")) e.preventDefault() });
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".mant"); if (!b || e.detail !== 0) return; if (b._seguro > Date.now()) return cumple(b); b._seguro = Date.now() + 4000; b.classList.add("pide"); txt(b, "Tocá otra vez para borrar"); setTimeout(() => { if (b.isConnected) { b.classList.remove("pide"); txt(b, "Borrar") } }, 4000) }); // teclado y lector de pantalla

  /* ---------- Copiado: el mismo botón lo dice, con el tilde que se dibuja, y vuelve a como estaba ---------- */
  function copiado(b, ok) { if (b._antes == null) b._antes = b.innerHTML; clearTimeout(b._tm); b.style.minWidth = b.offsetWidth + "px"; b.classList.toggle("hecho", !!ok); b.innerHTML = ok ? I.tick + " Copiado" : "No pude copiar"; b._tm = setTimeout(() => { b.innerHTML = b._antes; b._antes = null; b.style.minWidth = ""; b.classList.remove("hecho") }, 1800) }
  const ocupado = () => { if (H) { if (Date.now() < hasta) return true; H = null } if (S && Date.now() > hasta) S = null; return !!S };
  const desl = (id, txt) => `<div class="desl" data-r="${id}"><i></i><span>${txt}</span><button type="button" aria-label="${txt}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.500l5.500 5.500-5.500 5.500"/></svg></button></div>`;
  window.EFE = { I, iconos, isla, desl, ocupado, copiado };
})();
