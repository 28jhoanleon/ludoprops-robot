/* Vidrio líquido de verdad: la cancha se dibuja con WebGL y cada tarjeta la refracta en el borde (el Safari del iPhone no deja
   deformar lo que hay detrás con CSS). La cancha viaja con la página, así que solo se redibuja cuando cambia algo o cada media
   pantalla de scroll: quieta no gasta batería. Sin WebGL queda el vidrio anterior. */
(() => {
  const R = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const P = n => R.classList.contains("p" + n);
  const QUIETO = matchMedia("(prefers-reduced-motion:reduce)"), OSC = matchMedia("(prefers-color-scheme:dark)");
  let listo = 0; const tema = () => R.dataset.theme || (OSC.matches ? "dark" : "light"), pone = () => { const t = tema(); if (R.dataset.t !== t || !listo) { listo = 1; R.dataset.t = t; const m = $('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#04110f" : "#c4f1e2"; pedir() } };

  /* ---------- 1 · Cancha y vidrio ---------- */
  const VS = "attribute vec2 a;uniform vec4 uQ;uniform vec2 uC;uniform float uY;varying vec2 p;void main(){p=uQ.xy+a*uQ.zw;vec2 c=(p-vec2(0.,uY))/uC;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.);}";
  const FS = `precision highp float;varying vec2 p;uniform vec4 uR;uniform vec4 uBri;uniform float uRad,uW,uOsc,uModo,uMu,uEst;
  float e(float x){return smoothstep(-1.,1.,x*.62);}
  float banda(float d,float hw,float b){b=max(b,.7);return e((d+hw)/b)-e((d-hw)/b);}
  float caja(vec2 q,vec2 h){vec2 d=abs(q)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
  float ruido(vec2 q){return fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);}
  float h1(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5453);}
  float nube(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
  // Luces fuera de foco, como el fondo de una foto con poca profundidad
  vec3 bokeh(vec2 z,float b,float esc,float dens,vec3 a1,vec3 a2){vec2 g=z/esc,i=floor(g);vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y));float r0=h1(c+3.1);if(r0>dens)continue;vec2 o=c+.5+.38*(vec2(h1(c),h1(c+7.7))-.5)*2.;float r=(.2+.2*h1(c+1.7))*esc,d=length(z-o*esc),bb=2.5+b*.9;float al=1.-smoothstep(r-bb,r+bb,d);s+=mix(a1,a2,h1(c+5.5))*al*(.35+.65*h1(c+9.2))*(.82+.18*smoothstep(r*.5,r,d));}return s;}
  vec3 natural(vec2 z,float b){
    if(uEst<1.5){float n=nube(z/vec2(300.,420.)+4.),m=nube(z/vec2(190.,260.)+19.);vec3 dia=mix(vec3(.902,.914,.898),vec3(.95,.953,.941),n);dia=mix(dia,vec3(.86,.895,.862),m*.45);vec3 no=mix(vec3(.035,.041,.039),vec3(.062,.073,.069),n);no=mix(no,vec3(.05,.085,.07),m*.4);return mix(dia,no,uOsc);}
    float n=nube(z/vec2(210.,300.)+2.),m=nube(z/vec2(95.,130.)+31.),y=mod(z.y,2200.)/2200.;
    vec3 dia=mix(vec3(.60,.70,.62),vec3(.83,.88,.84),n);dia=mix(dia,vec3(.52,.64,.56),m*.3);dia+=bokeh(z,b,150.,.62,vec3(.20,.19,.15),vec3(.14,.19,.17))*.7;
    vec3 no=mix(vec3(.016,.028,.024),vec3(.035,.062,.05),n);float ar=.6+.4*smoothstep(900.,0.,mod(z.y,2400.));no+=bokeh(z,b,128.,.5,vec3(.62,.60,.50),vec3(.26,.44,.38))*.6*ar+bokeh(z+61.,b,74.,.22,vec3(.75,.62,.42),vec3(.55,.62,.62))*.42*ar;
    return mix(dia,no,uOsc);}
  float gLin=1.;vec3 cancha(vec2 z,float b){if(uEst>.5)return natural(z,b);
    float a=-.2;vec2 o=vec2(uW*.5,360.);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(z-o);
    float k=abs(fract(q.y/160.)-.5)*4.-1.,w=max(b,1.)*.025;float m=smoothstep(-w,w,k);
    float per=1720.,yy=mod(q.y+per*.25,per)-per*.25;vec2 c=vec2(q.x,yy);float l=0.,hw=1.7;
    l+=banda(c.y,hw,b);l+=banda(length(c)-132.,hw,b);l+=1.-e((length(c)-4.5)/max(b,.7));
    vec2 g=vec2(q.x,yy-860.);l+=banda(caja(g,vec2(178.,150.)),hw,b);l+=banda(caja(g-vec2(0.,96.),vec2(82.,54.)),hw,b);l+=banda(g.y-150.,hw,b);
    if(g.y<-150.+b)l+=banda(length(g-vec2(0.,-60.))-128.,hw,b);
    l=clamp(l,0.,1.);
    vec3 dia=mix(vec3(.475,.765,.515),vec3(.6,.86,.62),m),noche=mix(vec3(.01,.13,.082),vec3(.022,.235,.145),m);
    vec3 col=mix(dia,noche,uOsc);float gr=(ruido(z*1.6)-.5)*(1.-smoothstep(0.,6.,b));col+=gr*mix(.05,.028,uOsc);
    return mix(col,mix(vec3(1.),vec3(.78,1.,.9),uOsc),l*gLin*mix(.94,.8,uOsc));
  }
  void main(){
    if(uModo<.5){gl_FragColor=vec4(cancha(p,.8),1.);return;}
    vec2 h=uR.zw*.5,c=uR.xy+h,q=p-c;if(uModo>1.5){gLin=.1;float al=smoothstep(16.,-4.,caja(q,h-6.)-6.);gl_FragColor=vec4(cancha(p,.8)*al,al);return;}float r=min(uRad,min(h.x,h.y));vec2 a=abs(q)-h+r;float d=length(max(a,0.))+min(max(a.x,a.y),0.)-r;
    vec2 n=(a.x>0.&&a.y>0.)?normalize(a)*sign(q):(a.x>a.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y)));
    if(uMu>0.){float my=uMu-h.y;vec2 cm=vec2(h.x+1.5,my);vec2 z=vec2(abs(q.x),q.y)-cm;float dm=9.5-length(z);if(dm>d){d=dm;n=-normalize(z)*vec2(sign(q.x),1.);}}
    if(uEst>.5){ // vidrio fino: sin bisel ni reflejos, apenas un filo de luz
      float A=step(uEst,1.5),t=clamp(-d/min(13.,min(h.x,h.y)),0.,1.),k=pow(1.-t,2.);vec2 o=-n*k*26.;vec3 col=cancha(p+o,mix(4.,20.,t));
      vec3 ti=mix(mix(vec3(.985,.985,.975),vec3(1.),A),mix(vec3(.052,.066,.062),vec3(.098,.108,.104),A),uOsc);col=mix(col,ti,mix(mix(.80,.86,A),mix(.60,.90,A),uOsc)-k*.16*(1.-A));
      float f=smoothstep(1.1,0.,abs(d+.6)),lu=.5-.5*n.y;col=mix(col,mix(vec3(1.),vec3(.86,.92,.9),uOsc),f*mix(.75,mix(.07,.24,lu),uOsc));col=mix(col,abs(uBri.rgb),f*min(1.,uBri.a*1.4));
      float al=smoothstep(.6,-.6,d);vec2 a2=abs(q-vec2(0.,5.))-h+r;float ds=length(max(a2,0.))+min(max(a2.x,a2.y),0.)-r;float so=(smoothstep(22.,-10.,ds)*mix(mix(.17,.10,A),.38,uOsc)+smoothstep(1.6,0.,d)*mix(.05,.12,uOsc))*(1.-al);
      gl_FragColor=vec4(col*al+mix(vec3(.10,.12,.09),vec3(0.),uOsc)*so,al+so);return;}
    float E=min(26.,min(h.x,h.y)),t=clamp(-d/E,0.,1.),k=pow(1.-t,2.4);vec2 o=-n*k*58.;float b=mix(1.2,mix(17.,18.,uOsc),smoothstep(0.,.95,t));
    vec3 col=vec3(cancha(p+o*.93,b).r,cancha(p+o,b).g,cancha(p+o*1.08,b).b);
    float ti=mix(mix(.3,.86,smoothstep(0.,.8,t)),mix(.1,.62,smoothstep(0.,1.,t)),uOsc);
    col=mix(col,mix(vec3(.985,1.,.985),vec3(.012,.03,.024),uOsc),ti);
    vec2 L=normalize(vec2(-.5,-.86));float s=dot(n,L),sp=pow(max(s,0.),1.6)+.62*pow(max(-s,0.),2.4);
    float bo=smoothstep(1.5,0.,abs(d+1.));col+=bo*(sp*mix(.6,.75,uOsc)+mix(.16,.07,uOsc))*mix(vec3(1.),vec3(.86,1.,.95),uOsc);
    col+=uBri.rgb*uBri.a*(bo*.9+k*.55);col+=k*max(s,0.)*mix(.12,.09,uOsc);col-=k*max(-s,0.)*mix(.07,.0,uOsc);
    float al=smoothstep(.6,-.6,d);vec2 a2=abs(q-vec2(0.,12.))-h+r;float ds=length(max(a2,0.))+min(max(a2.x,a2.y),0.)-r;
    float so=(smoothstep(34.,-12.,ds)*mix(.2,.62,uOsc)+smoothstep(5.,-1.,d)*mix(.1,.2,uOsc))*(1.-al);
    gl_FragColor=vec4(col*al+mix(vec3(.02,.2,.1),vec3(0.),uOsc)*so,al+so);
  }`;
  let gl, U, cv, caja, cy = -1, ch = 0, sello = "", pedido = 0;
  function arrancarGL() {
    if (!P(1) || R.dataset.est === "c") return; caja = document.createElement("div"); caja.className = "cancha-gl"; caja.setAttribute("aria-hidden", "true"); cv = document.createElement("canvas"); caja.append(cv); document.body.prepend(caja);
    const luz = document.createElement("div"); luz.className = "luz"; luz.setAttribute("aria-hidden", "true"); luz.innerHTML = "<i></i><i></i>"; document.body.prepend(luz);
    gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); if (!gl) { caja.remove(); luz.remove(); return }
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x }, pr = gl.createProgram();
    try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr) } catch (e) { console.error("vidrio:", e.message); caja.remove(); luz.remove(); gl = null; return }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const k of ["uQ", "uC", "uY", "uR", "uRad", "uW", "uOsc", "uModo", "uMu", "uBri", "uEst"]) U[k] = gl.getUniformLocation(pr, k); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); R.classList.remove("gl") }); R.classList.add("gl");
  }
  const SEL = "main .glass,.hero .lente";
  const BRILLO = { dark: { enjuego: [1, .42, .3, .5], ganada: [.2, 1, .62, .6], cashout: [.3, .62, 1, .5] }, light: { enjuego: [.1, -.28, -.34, .55], ganada: [-.35, .06, -.2, .5], cashout: [-.35, -.1, .2, .5] } };
  const EST = { a: 1, b: 2 }[R.dataset.est] || 0, FILO = { enjuego: [.86, .47, .25, .55], ganada: [.2, .66, .45, .6], cashout: [.35, .55, .85, .5] };
  function dibujar() {
    if (!gl || gl.isContextLost()) return; const W = R.clientWidth, H = innerHeight, y = Math.max(0, scrollY), paso = H * .5, y0 = Math.max(0, (Math.floor(y / paso) - 1.2) * paso), alto = Math.ceil(H * 2.7), dpr = Math.min(devicePixelRatio || 1, 2);
    const L = $$(SEL).filter(e => !(e.parentElement && e.parentElement.closest("main .glass"))).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, (c => c ? c.getBoundingClientRect().top - r.top : 0)(P(4) && e.querySelector(".corte")), P(4) ? ["enjuego", "ganada", "cashout"].findIndex(k => e.classList.contains(k) && !e.classList.contains("caida")) : -1] }).filter(r => r[2] > 4 && r[3] > 4 && r[1] + r[3] > y0 - 50 && r[1] < y0 + alto + 50);
    const s = [W, alto, y0, R.dataset.t, ...L.map(r => r.map(v => Math.round(v * 2)).join())].join("|"); if (s === sello) return; sello = s;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(alto * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(alto * dpr); cv.style.width = W + "px"; cv.style.height = alto + "px" }
    cv.style.top = y0 + "px"; gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uC, W, alto); gl.uniform1f(U.uY, y0); gl.uniform1f(U.uW, W); gl.uniform1f(U.uOsc, R.dataset.t === "dark" ? 1 : 0);
    gl.uniform1f(U.uEst, EST); gl.uniform1f(U.uModo, 0); gl.uniform4f(U.uQ, 0, y0, W, alto); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.uniform1f(U.uModo, 2); // donde hay texto suelto, las líneas de cal se borran para que se lea
    for (const e of $$("main .intro,main .barra,main .reg-sec,#est,main>.lnk,.pie")) { const r = e.getBoundingClientRect(), t = r.top + scrollY; if (!r.height || t + r.height < y0 || t > y0 + alto) continue; gl.uniform4f(U.uR, r.left, t, r.width, r.height); gl.uniform4f(U.uQ, r.left - 24, t - 24, r.width + 48, r.height + 48); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.uniform1f(U.uModo, 1);
    for (const [x, t, w, h, r, mu, br] of L) { gl.uniform1f(U.uMu, EST ? 0 : mu); gl.uniform4f(U.uBri, ...(br < 0 ? [0, 0, 0, 0] : (EST ? FILO : BRILLO[R.dataset.t])[["enjuego", "ganada", "cashout"][br]])); gl.uniform4f(U.uR, x, t, w, h); gl.uniform1f(U.uRad, r); gl.uniform4f(U.uQ, x - 40, t - 30, w + 80, h + 90); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  }
  function pedir() { if (pedido) return; pedido = 1; requestAnimationFrame(() => { pedido = 0; dibujar() }) }

  /* ---------- 2 · Barra de abajo y encabezado ---------- */
  let traga = 0, barra, gota, anterior = null;
  const indice = () => $$("#tabs button").findIndex(b => b.classList.contains("on"));
  // La gota mide un quinto de la barra: se mueve en porcentaje, así acompaña sola cuando la barra se achica
  function moverGota(desde) { if (!gota) return; const i = indice(); if (i < 0 || (anterior === i && desde == null)) return; const de = desde != null ? desde : anterior; anterior = i; gota.style.transform = `translateX(${i * 100}%)`; if (de == null || de === i || QUIETO.matches) return;
    const d = i - de, est = 1 + Math.min(.5, Math.abs(d) * .17); // se estira en el viaje y se asienta, como una gota
    gota.getAnimations().forEach(a => a instanceof CSSTransition || a.cancel()); gota.animate([{ transform: `translateX(${de * 100}%) scale(1)` }, { transform: `translateX(${(de + d * .55) * 100}%) scale(${est},1.1)`, offset: .38 }, { transform: `translateX(${(i + d * .03) * 100}%) scale(1.05,1.03)`, offset: .72 }, { transform: `translateX(${i * 100}%) scale(1)` }], { duration: 460, easing: "cubic-bezier(.3,.7,.25,1)" }) }
  function arrancarBarra() {
    if (!P(2)) return; barra = $("#tabs"); gota = document.createElement("span"); gota.className = "gota"; gota.setAttribute("aria-hidden", "true"); barra.prepend(gota);
    const velo = document.createElement("div"); velo.className = "velo"; velo.setAttribute("aria-hidden", "true"); document.body.append(velo);
    // Arrastrar el dedo por la barra: la gota se levanta, sigue al dedo y al soltar entra a esa sección
    let t0 = null, mov = 0, cerca = null, pos = 0; const bs = $$("button", barra);
    barra.addEventListener("pointerdown", e => { if (innerWidth >= 760) return; t0 = e.clientX; mov = 0 });
    addEventListener("pointermove", e => { if (t0 == null) return; if (!mov && Math.abs(e.clientX - t0) < 9) return; mov = 1; barra.classList.add("arrastra"); const r = barra.getBoundingClientRect(), w = gota.offsetWidth; pos = Math.max(0, Math.min(4, (e.clientX - r.left - 6 - w / 2) / w)); gota.getAnimations().forEach(a => a instanceof CSSTransition || a.cancel()); gota.style.transform = `translateX(${pos * 100}%)`;
      const n = bs[Math.round(pos)]; if (n !== cerca) { cerca && cerca.classList.remove("bajo"); n.classList.add("bajo"); cerca = n } });
    const suelta = () => { if (t0 == null) return; t0 = null; barra.classList.remove("arrastra"); if (cerca) cerca.classList.remove("bajo"); const c = cerca; cerca = null; if (mov) { traga = performance.now(); anterior = pos; if (c && !c.classList.contains("on")) c.click(); else moverGota(pos) } mov = 0 };
    addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);
    // Al bajar leyendo, la barra se achica; al subir vuelve
    let ul = 0, ac = 0; addEventListener("scroll", () => { const y = scrollY, d = y - ul; ul = y; R.classList.toggle("bajando", y > 24); if (y < 60 || y + innerHeight > R.scrollHeight - 40) { R.classList.remove("chica"); ac = 0; return } ac = Math.sign(d) === Math.sign(ac) ? ac + d : d; if (ac > 46) R.classList.add("chica"); if (ac < -24) R.classList.remove("chica") }, { passive: true });
  }

  const IC = { refr: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20.5 5.5V11H15"/>', robotBtn: '<path d="M12 3v10.5M7.8 9.6 12 13.8l4.2-4.2"/><path d="M4.5 15.5v2a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-2"/>', claudeBtn: '<rect x="8.5" y="8.5" width="11.5" height="12" rx="3"/><path d="M15.5 5.5A2.5 2.5 0 0 0 13 3.5H6.5A3 3 0 0 0 3.5 6.5V14A2.5 2.5 0 0 0 5.6 16.4"/>', nba: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2v17.6M5.8 5.8c3 3.2 3 9.2 0 12.4M18.2 5.8c-3 3.2-3 9.2 0 12.4"/>', auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>', light: '<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>', dark: '<path d="M20 14.2A8.4 8.4 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2z" fill="currentColor"/>' };
  function iconos() { if (!P(2)) return; const p = (e, k) => { if (e) e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>` }; for (const k of ["refr", "robotBtn", "claudeBtn"]) p($("#" + k), k); p($('.acciones-top a.ibtn'), "nba"); $$("#tema button").forEach(b => p(b, b.dataset.t));
    const r = $("#refr"), ve = () => { const t = r.textContent.trim(); if (!t) return; r.classList.toggle("gira", /…|⏳|\.\.\./.test(t)); p(r, "refr") }; new MutationObserver(ve).observe(r, { childList: true, characterData: true, subtree: true }); }

  /* ---------- 6 · Movimiento: solo contesta a lo que tocás ---------- */
  const TABS = ["picks", "tickets", "partidos", "explorar", "registro"], puede = () => P(6) && !QUIETO.matches; let pasa = 0;
  function transicion(clase, cambio) { if (!document.startViewTransition || !puede()) { cambio(); return } R.dataset.va = clase; const t = document.startViewTransition(() => { cambio(); moverGota(); sello = ""; dibujar() }); t.finished.finally(() => { if (R.dataset.va === clase) delete R.dataset.va }); }
  // Cambiar de sección: lo nuevo entra desde el lado hacia donde fuiste
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#tabs button"); if (b && e.isTrusted && performance.now() - traga < 350) { e.stopPropagation(); e.preventDefault(); return } if (!b || pasa || !puede() || !document.startViewTransition) return; const de = $("#tabs button.on"); if (!de || de === b) return; e.stopPropagation(); e.preventDefault();
    transicion(TABS.indexOf(b.dataset.v) > TABS.indexOf(de.dataset.v) ? "der" : "izq", () => { pasa = 1; b.click(); pasa = 0; scrollTo(0, 0); R.classList.remove("chica", "bajando") }); }, true);
  // Día ↔ noche: el tema nuevo se abre en círculo desde el botón
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#tema button"); if (!b || pasa || !puede() || !document.startViewTransition) return; e.stopPropagation(); e.preventDefault(); const r = b.getBoundingClientRect(); R.style.setProperty("--tx0", r.left + r.width / 2 + "px"); R.style.setProperty("--ty0", r.top + r.height / 2 + "px");
    transicion("luz", () => { pasa = 1; b.click(); pasa = 0; pone() }); }, true);
  // Abrir o cerrar una tarjeta: el vidrio crece con su contenido
  let abre = null; const TARJ = "main article.card,main .bt";
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest('[data-act="tog"]'), c = b && b.closest(TARJ); if (!c || !puede()) return; abre = { i: $$(TARJ).indexOf(c), h: c.offsetHeight, ts: performance.now() } }, true);
  function crecer() { if (!abre || performance.now() - abre.ts > 1200) { abre = null; return } const c = $$(TARJ)[abre.i], h0 = abre.h; abre = null; if (!c) return; const h1 = c.offsetHeight; if (Math.abs(h1 - h0) < 6) return;
    c.style.overflow = "clip"; const an = c.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: h1 > h0 ? 520 : 340, easing: h1 > h0 ? "linear(0,.06 4%,.38 14%,.72 25%,.92 35%,1.005 45%,1.022 52%,1.018 62%,1.004 78%,1)" : "cubic-bezier(.3,.8,.3,1)" });
    if (h1 > h0) for (const d of $$(".bt-d,.blq", c)) d.animate([{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 90, fill: "backwards", easing: "ease-out" });
    let vive = 1; an.finished.catch(() => { }).finally(() => { vive = 0; c.style.overflow = ""; pedir() }); (function sigue() { if (!vive) return; dibujar(); requestAnimationFrame(sigue) })(); }

  /* ---------- arranque ---------- */
  iconos();
  arrancarGL(); arrancarBarra(); pone(); globalThis.VIDRIO = { pedir, medir: () => { sello = ""; dibujar(); gl && gl.finish() }, tema: pone, partes: P, moverGota };
  const main = $("#main"); new MutationObserver(() => { pedir(); moverGota(); crecer() }).observe(main, { childList: true });
  const ro = new ResizeObserver(pedir); ro.observe(main); ro.observe($(".hero")); new MutationObserver(pone).observe(R, { attributes: true, attributeFilter: ["data-theme"] }); OSC.addEventListener("change", pone);
  if (barra) { new MutationObserver(() => moverGota()).observe(barra, { subtree: true, attributes: true, attributeFilter: ["class"] }) }
  addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir); addEventListener("load", pedir); main.addEventListener("transitionend", pedir); main.addEventListener("toggle", pedir, true); pedir();
})();
