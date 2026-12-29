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
  let traga = 0, barra, gota, moverGota = () => { };
  function arrancarBarra() {
    if (!P(2)) return; barra = $("#tabs"); gota = document.createElement("span"); gota.className = "gota"; gota.setAttribute("aria-hidden", "true"); barra.prepend(gota);
    const velo = document.createElement("div"); velo.className = "velo"; velo.setAttribute("aria-hidden", "true"); document.body.append(velo);
    const T = barra, bs = $$("button", T), CEL = matchMedia("(max-width:759px)"), calma = () => QUIETO.matches || !P(6);
    /* La lente (la misma de la app de NBA, docs/vidrio.js): copias de los íconos en anillos finitos; cada anillo muestra lo que está un poco más
       adentro, así el borde dobla la imagen como un vidrio curvo. Solo CSS (recorte y escala): Safari no aplica los filtros SVG. Se ve mientras se mueve o la tocás */
    const lz = document.createElement("span"); lz.className = "lupa"; lz.setAttribute("aria-hidden", "true"); T.append(lz);
    let AN = [], LW = 0, LH = 0, TW = 0, TH = 0, x = null, w = 0, v = 0, meta = 0, lift = 0, lv = 0, ar = null, anda = 0, t0 = 0, vis = "", firma = "", quieta = -1;
    const act = () => bs.find(b => b.classList.contains("on"));
    const pill = (x0, y0, a, h) => { const r = h / 2; return `M${x0 + r} ${y0}H${x0 + a - r}A${r} ${r} 0 0 1 ${x0 + a - r} ${y0 + h}H${x0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z` };
    const copia = () => bs.map(b => `<span class="bt-l" style="left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px">${b.innerHTML}</span>`).join("");
    function armaLente() { const f = T.offsetWidth + "|" + T.offsetHeight + "|" + bs.map(b => b.innerHTML).join(""); if (!T.offsetWidth || f === firma) return; firma = f; TW = T.offsetWidth; TH = T.offsetHeight; w = bs[0].offsetWidth; LW = Math.round(w * 1.36); LH = TH + 12; lz.style.width = LW + "px"; lz.style.height = LH + "px"; lz.style.fontFamily = getComputedStyle(bs[0]).fontFamily; lz.innerHTML = "<b></b>"; AN = []; const N = 24, PA = .75, B = N * PA, h = copia();
      for (let i = 0; i <= N; i++) { const d = i * PA, q = d + PA + .35, a = document.createElement("span"), c = document.createElement("span"), r = LH / 2 - d, k = i === N ? 1 : r / (r - 9 * (1 - (d + PA / 2) / B) ** 2); a.className = "an"; c.className = "co"; c.style.width = TW + "px"; c.style.height = TH + "px"; c.innerHTML = h; a.style.clipPath = `path(evenodd,"${pill(d, d, LW - 2 * d, LH - 2 * d)}${i === N ? "" : pill(q, q, LW - 2 * q, LH - 2 * q)}")`; a.append(c); lz.append(a); AN.push([c, 1.12 * k]) }
      lz.append(Object.assign(document.createElement("i"), { className: "bri" })); vis = "" }
    // La gota se ubica en porcentaje: quieta, acompaña sola cuando la barra se achica
    const ponGota = () => { gota.style.transform = `translateX(${((x - bs[0].offsetLeft) / w * 100).toFixed(2)}%)` };
    function pinta() { const c = x + w / 2, L = Math.max(0, Math.min(1.15, lift)), e = Math.min(.2, Math.abs(v) / 5200), sx = (.84 + .16 * L) * (1 + e), sy = (.84 + .16 * L) * (1 - e * .7), on = L > .02; ponGota(); gota.style.opacity = 1 - Math.min(1, L * 7); T.classList.toggle("lev", on); lz.style.visibility = on ? "visible" : "hidden";
      if (on) { lz.style.transform = `translate3d(${c - LW / 2}px,-6px,0) scale(${sx},${sy})`; lz.style.opacity = Math.min(1, L * 7); const vs = bs.map(b => Math.abs(b.offsetLeft + w / 2 - c) < LW / 2 + w / 2 ? 1 : 0).join(""); if (vs !== vis) { vis = vs; AN.forEach(([k]) => [...k.children].forEach((q, i) => q.style.display = vs[i] === "1" ? "" : "none")) }
        AN.forEach(([k, s]) => { k.style.transform = `translate(${LW / 2 - c * s}px,${LH / 2 - TH / 2 * s}px) scale(${s})` }) }
      // los íconos de abajo se recortan justo donde está la lente, así no se ven dobles
      const W = LW * sx, H = LH * sy; bs.forEach(b => { const o = c - b.offsetLeft - W / 2; b.style.clipPath = L > .07 && o < b.offsetWidth && o + W > 0 ? `path(evenodd,"M-50 -50H600V200H-50Z${pill(o, TH / 2 - b.offsetTop - H / 2, W, H)}")` : "" }) }
    function lisa() { anda = 0; v = lift = lv = 0; x = meta; pinta() }
    function paso(t) { if (!anda) return; if (!CEL.matches) return lisa(); const dt = Math.min(.032, (t - t0) / 1000 || .016), h = dt / 4, sube = ar || Math.abs(meta - x) > 3 || Math.abs(v) > 60 ? 1 : 0; t0 = t; for (let i = 0; i < 4; i++) { v += ((meta - x) * (ar ? 900 : 260) - v * (ar ? 52 : 23)) * h; x += v * h; lv += ((sube - lift) * 420 - lv * 30) * h; lift += lv * h }
      if (sube || Math.abs(lift) > .004 || Math.abs(lv) > .01) { pinta(); requestAnimationFrame(paso) } else lisa() }
    // Achicada se abre de golpe por dentro y crece por fuera, para que la lente trabaje siempre con la barra entera
    function abreBarra() { if (!R.classList.contains("chica")) return; const a = T.getBoundingClientRect().width; T.classList.add("fija"); R.classList.remove("chica"); const n = T.offsetWidth; T.animate([{ transform: `translateX(-50%) scale(${a / n})` }, { transform: "translateX(-50%)" }], { duration: 340, easing: "cubic-bezier(.2,1.2,.4,1)" }); requestAnimationFrame(() => requestAnimationFrame(() => T.classList.remove("fija"))) }
    const corre = () => { if (anda) return; abreBarra(); armaLente(); w = bs[0].offsetWidth; if (quieta >= 0) x = bs[quieta].offsetLeft; anda = 1; t0 = performance.now(); requestAnimationFrame(paso) };
    // La sección cambió (por un toque o desde un botón de la app): la gota viaja hasta ahí. Con el dedo apoyado manda el dedo
    moverGota = rapido => { const b = act(); if (!b || ar) return; const i = bs.indexOf(b); if (rapido === true || x == null || calma() || !CEL.matches) { if (!b.offsetWidth) return; w = b.offsetWidth; quieta = i; meta = b.offsetLeft; return lisa() } if (i === quieta && !anda) return; corre(); quieta = i; meta = b.offsetLeft };
    const dedo = e => { const r = T.getBoundingClientRect(), s = r.width / T.offsetWidth; meta = Math.max(1, Math.min(T.offsetWidth - w - 1, (e.clientX - r.left) / s - w / 2)) };
    const cerca = c => bs.reduce((p, q) => Math.abs(q.offsetLeft + w / 2 - c) < Math.abs(p.offsetLeft + w / 2 - c) ? q : p);
    T.addEventListener("dragstart", e => e.preventDefault()); T.addEventListener("contextmenu", e => CEL.matches && e.preventDefault());
    T.addEventListener("pointerdown", e => { if (!CEL.matches || x == null || ar || e.button) return; const r = T.getBoundingClientRect(), b = bs[Math.max(0, Math.min(bs.length - 1, Math.floor((e.clientX - r.left) / r.width * bs.length)))];
      if (!calma()) corre(); ar = { id: e.pointerId, x: e.clientX, m: 0 }; quieta = bs.indexOf(b); meta = b.offsetLeft; seccion(b) }); // la pantalla cambia al tocar, sin esperar a que sueltes; la gota sigue al dedo recién si lo movés
    addEventListener("pointermove", e => { if (!ar || e.pointerId !== ar.id) return; if (Math.abs(e.clientX - ar.x) > 8) ar.m = 1; if (!ar.m) return; dedo(e); if (calma()) { x = meta; pinta() } });
    const suelta = e => { if (!ar || e.pointerId !== ar.id) return; const m = ar.m; ar = null; traga = performance.now(); if (e.type === "pointercancel" || !m) { const b = act(); quieta = bs.indexOf(b); meta = b.offsetLeft; if (calma()) lisa(); return }
      const b = cerca(meta + w / 2); quieta = bs.indexOf(b); meta = b.offsetLeft; if (!b.classList.contains("on")) seccion(b); if (calma()) lisa() }; // al arrastrar se resuelve acá: el recorte de la lente deja al botón sin click
    addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);
    new ResizeObserver(() => { if (!anda) { if (x != null && quieta >= 0 && bs[quieta].offsetWidth) { w = bs[quieta].offsetWidth; x = meta = bs[quieta].offsetLeft; ponGota() } } }).observe(T);
    setTimeout(() => { if (CEL.matches && !anda && !R.classList.contains("chica")) armaLente() }, 600); // armada de antemano: el primer toque no espera
    // Al bajar leyendo, la barra se achica; al subir vuelve
    let ul = 0, ac = 0; addEventListener("scroll", () => { const y = scrollY, d = y - ul; ul = y; R.classList.toggle("bajando", y > 24); if (anda) return; if (y < 60 || y + innerHeight > R.scrollHeight - 40) { R.classList.remove("chica"); ac = 0; return } ac = Math.sign(d) === Math.sign(ac) ? ac + d : d; if (ac > 46) R.classList.add("chica"); if (ac < -24) R.classList.remove("chica") }, { passive: true });
  }

  const IC = { refr: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20.5 5.5V11H15"/>', robotBtn: '<path d="M12 3v10.5M7.8 9.6 12 13.8l4.2-4.2"/><path d="M4.5 15.5v2a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-2"/>', claudeBtn: '<rect x="8.5" y="8.5" width="11.5" height="12" rx="3"/><path d="M15.5 5.5A2.5 2.5 0 0 0 13 3.5H6.5A3 3 0 0 0 3.5 6.5V14A2.5 2.5 0 0 0 5.6 16.4"/>', nba: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2v17.6M5.8 5.8c3 3.2 3 9.2 0 12.4M18.2 5.8c-3 3.2-3 9.2 0 12.4"/>', auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>', light: '<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>', dark: '<path d="M20 14.2A8.4 8.4 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2z" fill="currentColor"/>' };
  function iconos() { if (!P(2)) return; const p = (e, k) => { if (e) e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>` }; for (const k of ["refr", "robotBtn", "claudeBtn"]) p($("#" + k), k); p($('.acciones-top a.ibtn'), "nba"); $$("#tema button").forEach(b => p(b, b.dataset.t));
    const r = $("#refr"), ve = () => { const t = r.textContent.trim(); if (!t) return; r.classList.toggle("gira", /…|⏳|\.\.\./.test(t)); p(r, "refr") }; new MutationObserver(ve).observe(r, { childList: true, characterData: true, subtree: true }); }

  /* ---------- 6 · Movimiento: solo contesta a lo que tocás ---------- */
  const puede = () => P(6) && !QUIETO.matches; let pasa = 0;
  function transicion(clase, cambio) { if (!document.startViewTransition || !puede()) { cambio(); return } R.dataset.va = clase; const t = document.startViewTransition(() => { cambio(); sello = ""; dibujar() }); t.finished.finally(() => { if (R.dataset.va === clase) delete R.dataset.va }); }
  // Cambiar de sección: lo nuevo entra desde el lado hacia donde fuiste. Se anima solo lo que está en pantalla, así la barra nunca se congela
  const ENTRA = "linear(0,.12 5%,.55 17%,.86 30%,.99 42%,1.018 52%,1.01 66%,1)";
  function seccion(b) { const bs = $$("#tabs button"), de = bs.findIndex(q => q.classList.contains("on")), i = bs.indexOf(b); pasa = 1; b.dispatchEvent(new MouseEvent("click", { bubbles: true })); pasa = 0; scrollTo({ top: 0, behavior: "instant" }); R.classList.remove("bajando"); if (de === i || !puede()) return; const lado = i > de ? 44 : -44;
    for (const e of $("#main").children) { const r = e.getBoundingClientRect(); if (r.top > innerHeight) break; if (r.height) e.animate([{ opacity: 0, transform: `translateX(${lado}px)` }, { opacity: 1, offset: .4 }, { opacity: 1, transform: "none" }], { duration: 440, easing: ENTRA }) } }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#tabs button"); if (!b || pasa || !barra) return; e.stopPropagation(); e.preventDefault(); if (e.detail && performance.now() - traga < 350) return; seccion(b) }, true); // teclado, lector de pantalla o PC; el click que sigue a un toque ya se atendió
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

  /* ---------- 7 · Cifras que giran y tickets que se corren (las mismas dos de la app de NBA, docs/vidrio.js) ----------
     Acá la pantalla se rehace entera en cada actualización, así que comparo contra el dibujo anterior: la app avisa justo antes
     (antes) y el observador de #main lo resuelve después, en el mismo cuadro. Quieta no queda nada andando. */
  const nro = t => parseFloat(t.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")) || 0, seVe = r => r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  // Solo se mueve el dígito que cambió. Va en una copia encima; el número de verdad no se toca. "desde" = ms ya andados, si la pantalla se rehízo a mitad del giro
  function rueda(e, de, a, desde = 0) {
    if (e.children.length || !/\d/.test(a) || !/\d/.test(de) || /[a-z]{3}/i.test(a + de) || a.length > 14) return 0; const P = e.parentElement, cs = getComputedStyle(e), h = e.offsetHeight; if (!P || !h || cs.display === "inline") return 0;
    const sube = nro(a) >= nro(de), v = document.createElement("span"), O = de.padStart(a.length, " ").slice(-a.length), T = [];
    v.className = "rda"; v.setAttribute("aria-hidden", "true"); v.style.cssText = `height:${h}px;font:${cs.font};letter-spacing:${cs.letterSpacing};color:${cs.color};font-variant-numeric:${cs.fontVariantNumeric}`; v.style.lineHeight = h + "px";
    [...a].forEach((c, i) => { const s = document.createElement("span"), o = O[i]; s.textContent = c; v.append(s); if (o === c || !/\d/.test(c)) return; const x = /\d/.test(o) ? +o : 0, y = +c, L = []; for (let q = x, k = 0; k < 10; k++) { L.push(q); if (q === y) break; q = (q + (sube ? 1 : 9)) % 10 } if (L.length > 5) L.splice(2, L.length - 4); if (L.length < 2) return;
      s.className = "gi"; s.innerHTML = `<span style="visibility:hidden">${c}</span>`; const t = document.createElement("span"); t.className = "tira"; t.innerHTML = (sube ? L : L.slice().reverse()).map(q => `<span style="height:${h}px">${q}</span>`).join(""); s.append(t); const z = (L.length - 1) * h; T.push([t, sube ? 0 : -z, sube ? -z : 0]) });
    if (!T.length) return 0; const D = 620 + T.length * 45; if (desde >= D) return 0; P.append(v); { const p = e.getBoundingClientRect(), q = v.getBoundingClientRect(); v.style.left = v.offsetLeft + p.left - q.left + "px"; v.style.top = v.offsetTop + p.top - q.top + "px" }
    const an = [e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: D }), v.animate([{ color: "var(--acc)" }, { color: "var(--acc)", offset: .6 }, { color: cs.color }], { duration: D }), ...T.map(([t, i, f], k) => t.animate([{ transform: `translateY(${i}px)` }, { transform: `translateY(${f}px)` }], { duration: 620, delay: (T.length - 1 - k) * 45, easing: "cubic-bezier(.22,1.18,.36,1)", fill: "both" }))];
    if (desde) an.forEach(x => { x.currentTime = desde }); setTimeout(() => v.remove(), D - desde); return D;
  }
  let NUM = new Map(), GIRA = new Map();
  function numeros() {
    const C = {}, N = new Map(), G = new Map(), ya = performance.now();
    for (const e of $$("[data-nk]", main)) { const q = e.dataset.nk, k = q + "#" + (C[q] = (C[q] || 0) + 1), v = e.textContent, x = NUM.get(k), g = GIRA.get(k); N.set(k, v); if (x == null || !puede()) continue;
      if (x !== v) { if (seVe(e.getBoundingClientRect())) { const D = rueda(e, x, v); if (D) G.set(k, { de: x, t: ya, D }) } } else if (g && ya - g.t < g.D - 60 && rueda(e, g.de, v, ya - g.t)) G.set(k, g) }
    NUM = N; GIRA = G; // solo contra el dibujo anterior: lo que recién aparece no gira
  }
  // Cuando un ticket entra, sale o cambia de lugar, los de al lado se corren suave en vez de saltar
  const FILAS = "main .bt[id],main .reg-sec,main .dia-r", claveF = e => e.id || e.dataset.act + e.dataset.v; let FOTO = null, mueve = 0;
  function antes() { if (FOTO || !puede()) return; const L = $$(FILAS); if (!L.length) return; const M = new Map(); M.y = scrollY; for (const e of L) { const r = e.getBoundingClientRect(); M.set(claveF(e), { e, r, ok: r.height > 12 && r.bottom > -200 && r.top < innerHeight + 200 }) } FOTO = M }
  // Los que cambiaron de orden (los demás conservan el suyo): esos pasan por encima
  function saltan(ks, orden) { const n = ks.length, L = Array(n).fill(1), de = Array(n).fill(-1); let m = 0; for (let i = 0; i < n; i++) { for (let j = 0; j < i; j++) if (orden.get(ks[j]) < orden.get(ks[i]) && L[j] + 1 > L[i]) { L[i] = L[j] + 1; de[i] = j } if (L[i] > L[m]) m = i } const S = new Set(ks); for (let i = n ? m : -1; i >= 0; i = de[i]) S.delete(ks[i]); return S }
  function acomoda(toco) {
    const A = FOTO; FOTO = null; if (!A || toco || !puede()) return; const B = new Map($$(FILAS).map(e => [claveF(e), e])), igual = [...B.keys()].filter(k => A.has(k)); if (!igual.some(k => A.get(k).ok)) return;
    const S = saltan(igual, new Map([...A.keys()].map((k, i) => [k, i]))), R2 = igual.concat([...B.keys()].filter(k => !A.has(k))).map(k => [k, B.get(k), B.get(k).getBoundingClientRect()]); Y = scrollY; let hubo = 0; // primero mido todo, después muevo
    // Si la página quedó más corta y el teléfono la subió, se corre todo junto (si no, los tickets se deslizan y lo de arriba salta)
    const corre = Y < A.y - 2 && A.y - Y < innerHeight && Y + innerHeight >= R.scrollHeight - 2 ? A.y - Y : 0; if (corre) { main.animate([{ transform: `translateY(${-corre}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.9,.25,1)" }); hubo = 1 }
    for (const [k, e, r] of R2) { if (!r.height) continue; const o = A.get(k), va = r.top < innerHeight + 200 && r.bottom > -200;
      if (!o) { if (va) { e.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.9,.25,1)" }); hubo = 1 } continue }
      if (!va && !o.ok) continue; const d = o.r.top - r.top + corre; if (Math.abs(d) <= 2) continue; const q = Math.max(-innerHeight, Math.min(innerHeight, d)), sal = S.has(k);
      if (sal) e.classList.add("encima"); const an = e.animate([{ transform: `translateY(${q}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.9,.25,1)" }); if (sal) an.finished.catch(() => { }).finally(() => e.classList.remove("encima")); hubo = 1 }
    const fuera = [...A].filter(([k, o]) => !B.has(k) && o.ok && o.e.classList.contains("bt") && seVe(o.r)); // el dibujo viejo ya salió de la página: lo uso para que se despida
    if (fuera.length <= 2) for (const [, { e, r }] of fuera) { e.removeAttribute("id"); $$("[id]", e).forEach(x => x.removeAttribute("id")); $$(".rda", e).forEach(x => x.remove()); e.classList.add("seva"); e.setAttribute("aria-hidden", "true"); e.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(e); e.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.92)" }], { duration: 240, easing: "ease-out", fill: "forwards" }); if (corre) e.animate([{ translate: "0 0" }, { translate: `0 ${corre}px` }], { duration: 460, easing: "cubic-bezier(.2,.9,.25,1)" }); setTimeout(() => e.remove(), 250); hubo = 1 }
    if (hubo && gl) sigueVidrio(480);
  }
  // Con el vidrio dibujado en el canvas (estilos viejos), lo redibujo en cada cuadro mientras los tickets se mueven, y ahí se frena
  function sigueVidrio(ms) { const f = performance.now() + ms, ya = mueve > 0; mueve = Math.max(mueve, f); if (ya) return; (function cuadro() { dibujar(); if (performance.now() < mueve) requestAnimationFrame(cuadro); else { mueve = 0; pedir() } })() }

  /* ---------- arranque ---------- */
  const main = $("#main");
  iconos();
  arrancarGL(); arrancarBarra(); pone(); globalThis.VIDRIO = { pedir, medir: () => { sello = ""; dibujar(); gl && gl.finish() }, tema: pone, partes: P, moverGota: () => moverGota(), antes };
  // Las cifras que giran no cuentan como un cambio: si no, se llamaría a sí misma sin parar (en NBA eso colgó la app)
  const deRda = n => n.nodeType === 1 && (n.classList.contains("rda") || !!n.closest(".rda"));
  new MutationObserver(m => { if (m.every(x => deRda(x.target) || [...x.addedNodes, ...x.removedNodes].every(deRda))) return; const toco = abre && performance.now() - abre.ts < 1200; pedir(); moverGota(); crecer(); acomoda(toco); numeros() }).observe(main, { childList: true });
  const ro = new ResizeObserver(pedir); ro.observe(main); ro.observe($(".hero")); new MutationObserver(pone).observe(R, { attributes: true, attributeFilter: ["data-theme"] }); OSC.addEventListener("change", pone);
  if (barra) { moverGota(true); if (document.fonts) document.fonts.ready.then(() => moverGota(true)) }
  addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir); addEventListener("load", pedir); main.addEventListener("transitionend", pedir); main.addEventListener("toggle", pedir, true); pedir();
})();
