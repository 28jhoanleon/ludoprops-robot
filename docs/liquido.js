/* Vidrio líquido de verdad en las tarjetas: el borde dobla y separa los colores de la cancha que pasa por atrás, como un vidrio grueso.
   iPhone no deja deformar lo que hay detrás de un elemento, pero el fondo es siempre la cancha: la vuelvo a dibujar yo, ya doblada, en un lienzo adentro de cada tarjeta. */
(() => {
  if (typeof document === "undefined" || matchMedia("(prefers-reduced-transparency:reduce)").matches) return;
  const piso = document.querySelector(".cancha .piso"); if (!piso) return; let C, gl, P, tex; const u = {};
  const FS = `precision highp float;uniform vec2 R,O,V;uniform float rad,dpr,dia,B,F;uniform mat3 H;uniform vec4 l1,l2,l3;uniform vec3 c1,c2;uniform sampler2D T;
  float caja(vec2 p){vec2 q=abs(p-R*.5)-R*.5+rad;return length(max(q,0.))+min(max(q.x,q.y),0.)-rad;}
  vec3 bl(vec3 a,vec4 l,vec3 c,float o,vec2 s){float k=max(0.,1.-length((s-l.xy)/l.zw));return mix(a,c,k*o);}
  vec3 fondo(vec2 s){float y=s.y/V.y;vec3 a;
    if(dia>.5){a=y<.34?mix(vec3(.914,.957,1.),vec3(1.,.953,.867),y/.34):y<.7?mix(vec3(1.,.953,.867),vec3(1.,.851,.596),(y-.34)/.36):mix(vec3(1.,.851,.596),vec3(.969,.725,.361),(y-.7)/.3);}
    else{a=y<.55?mix(vec3(0.),vec3(.02,.031,.07),y/.55):mix(vec3(.02,.031,.07),vec3(.04,.067,.133),(y-.55)/.45);}
    a=bl(a,l1,c1,.8,s);a=bl(a,l2,c2,dia>.5?.75:.8,s);
    vec3 h=H*vec3(s,1.);vec2 u=h.xy/h.z;if(h.z>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(T,u);float m=dia>.5?clamp(u.y/.46,0.,1.):clamp((u.y-.04)/.56,0.,1.)*.8;a=mix(a,t.rgb,m*t.a);}
    return dia>.5?bl(a,l3,vec3(1.),1.,s):bl(a,l3,vec3(1.,.416,.102),.34,s);}
  void main(){vec2 p=vec2(gl_FragCoord.x,R.y*dpr-gl_FragCoord.y)/dpr;float d=-caja(p);if(d<0.){gl_FragColor=vec4(0.);return;}
    float k=clamp(1.-d/B,0.,1.);if(k<=0.){gl_FragColor=vec4(0.);return;}
    vec2 e=vec2(.6,0.),n=normalize(vec2(caja(p+e.xy)-caja(p-e.xy),caja(p+e.yx)-caja(p-e.yx))+1e-5);
    float w=F*pow(k,1.7);vec2 s=O+p;
    vec3 a=vec3(fondo(s-n*w*.88).r,fondo(s-n*w).g,fondo(s-n*w*1.14).b);
    float l=dot(n,normalize(vec2(-.55,-.83)));float br=pow(k,5.)*(.22+.5*max(l,0.)+.3*max(-l,0.));
    a=dia>.5?mix(a*1.04,vec3(1.),br*.9):a*1.45+br*.75;
    float al=smoothstep(0.,.62,k)*(dia>.5?.97:.95)*smoothstep(0.,1./dpr,d);gl_FragColor=vec4(min(a,1.)*al,al);}`;
  /* Todo lo que vive en la placa gráfica se arma acá: el iPhone lo descarta cuando la app queda atrás, y al volver hay que hacerlo de nuevo */
  function ini() { C = document.createElement("canvas"); gl = C.getContext("webgl", { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true }); if (!gl) return false; C.addEventListener("webglcontextlost", () => { gl = null; });
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}")); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return false; } gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ["R", "O", "V", "rad", "dpr", "dia", "B", "F", "H", "l1", "l2", "l3", "c1", "c2", "T"].forEach(n => u[n] = gl.getUniformLocation(P, n)); tex = gl.createTexture(); modo = ""; lista = 0; return true; }
  let modo = "", lista = 0, fallas = 0, lento = 0, quieto = 1;
  // Los colores del fondo cambian con los equipos del partido: los leo de la página
  const X1 = document.createElement("canvas"); X1.width = X1.height = 1; const x1 = X1.getContext("2d", { willReadFrequently: true }), son = document.createElement("i"); son.style.cssText = "position:absolute;visibility:hidden"; document.body.append(son); let COL = {};
  const color = c => { if (COL[c]) return COL[c]; son.style.color = "transparent"; son.style.color = c; x1.clearRect(0, 0, 1, 1); x1.fillStyle = "#88a"; x1.fillStyle = getComputedStyle(son).color; x1.fillRect(0, 0, 1, 1); const d = x1.getImageData(0, 0, 1, 1).data; return COL[c] = [d[0] / 255, d[1] / 255, d[2] / 255]; };
  function textura(m) { // el piso, plano: la perspectiva se la da el dibujo
    modo = m; lista = 0; const s = piso.cloneNode(true), d = m === "dia"; s.setAttribute("xmlns", "http://www.w3.org/2000/svg"); s.setAttribute("width", 1024); s.setAttribute("height", 1024); s.setAttribute("preserveAspectRatio", "none"); s.removeAttribute("class");
    s.querySelector(".tabla").setAttribute("fill", d ? "url(#tablasD)" : "url(#tablasN)"); const l = s.querySelector(".lin"), p = s.querySelector(".pint"); l.setAttribute("stroke", d ? "#fff" : "#ffb27a"); l.setAttribute("stroke-width", d ? 3.5 : 4.5); p.setAttribute("fill", d ? "#e85400" : "#ff6a1a"); p.setAttribute("opacity", d ? .5 : .13);
    const i = new Image(); i.onerror = () => { lista = 0; }; i.onload = () => { if (modo !== m || !gl) return; const c = document.createElement("canvas"); c.width = c.height = 1024; c.getContext("2d").drawImage(i, 0, 0, 1024, 1024); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); lista = 1; pinta(); };
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(s)); }
  const inv = m => { const [a, b, c, d, e, f, g, h, i] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(x => x / D); };
  function plano() { const M = new DOMMatrix(getComputedStyle(piso).transform), W = 940, A = 884, ox = innerWidth / 2, oy = innerHeight + 70; // pantalla → piso (0 a 1)
    const h = [M.m11, M.m21, M.m41, M.m12, M.m22, M.m42, M.m14, M.m24, M.m44], k = inv(h), T = [1, 0, -ox, 0, 1, -oy, 0, 0, 1], S = [1 / W, 0, .5, 0, 1 / A, 1, 0, 0, 1], x = (p, q) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => p[r * 3] * q[c] + p[r * 3 + 1] * q[3 + c] + p[r * 3 + 2] * q[6 + c])), r = x(S, x(k, T)); return [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]]; }
  const luz = c => { const r = document.querySelector(".cancha ." + c).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2]; };
  const SEL = ".tkt,.glass.card,.bal,.kpis,.lvc,.hday,.nvc,.caja";
  function pinta() { if (!gl || gl.isContextLost()) { if (fallas > 4 || document.hidden) return; if (!ini()) { fallas++; return; } } const d = document.documentElement.dataset.modo; if (d !== modo) { COL = {}; textura(d); return; } if (!lista) return; const q0 = Math.min(2, devicePixelRatio || 1), q = quieto ? q0 : 1, dia = d === "dia";
    gl.useProgram(P); gl.uniform2f(u.V, innerWidth, innerHeight); gl.uniform1f(u.dpr, q); gl.uniform1f(u.dia, dia ? 1 : 0); gl.uniformMatrix3fv(u.H, false, plano()); ["l1", "l2", "l3"].forEach(l => gl.uniform4fv(u[l], luz(l))); const r0 = getComputedStyle(document.documentElement), k1 = r0.getPropertyValue("--ta"), k2 = r0.getPropertyValue("--tb"); gl.uniform3fv(u.c1, color(`oklch(from ${k1} ${dia ? ".78 .15" : ".47 .15"} h)`)); gl.uniform3fv(u.c2, color(`oklch(from ${k2} ${dia ? ".78 .15" : ".45 .16"} h)`));
    document.querySelectorAll(SEL).forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || r.height < 40) { if (e._lq && e._lq.width > 1) e._lq.width = e._lq.height = 1; return; } /* fuera de la pantalla no ocupa memoria */ const s = getComputedStyle(e); if (s.backgroundImage === "none" || e.parentElement.closest(".tkt")) return;
      let c = e._lq; if (!c || c.parentNode !== e) { c = e._lq = document.createElement("canvas"); c.className = "lq"; c.setAttribute("aria-hidden", "true"); e.append(c); }
      const W = Math.round(r.width * q), A = Math.round(r.height * q); const w0 = Math.round(r.width * q0), a0 = Math.round(r.height * q0); if (c.width !== w0 || c.height !== a0) { c.width = w0; c.height = a0; } if (C.width < W) C.width = W; if (C.height < A) C.height = A;
      gl.viewport(0, 0, W, A); gl.uniform2f(u.R, r.width, r.height); gl.uniform2f(u.O, r.left, r.top); gl.uniform1f(u.rad, Math.min(parseFloat(s.borderRadius) || 20, r.height / 2)); gl.uniform1f(u.B, Math.min(26, r.height * .3)); gl.uniform1f(u.F, 58); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const x = c.getContext("2d"); x.clearRect(0, 0, w0, a0); x.drawImage(C, 0, C.height - A, W, A, 0, 0, w0, a0); }); }
  let pend = 0; const pide = () => { if (!pend) { pend = 1; requestAnimationFrame(() => { pend = 0; pinta(); }); } };
  /* Mientras deslizás dibujo con menos definición. Si el celular viene justo, espero a que pares: el borde se mueve con la tarjeta y no se nota. Nunca se apaga */
  let para = 0, ant = 0, malos = 0, n = 0; addEventListener("scroll", () => { quieto = 0; clearTimeout(para); para = setTimeout(() => { quieto = 1; pide(); }, 110); if (lento) return; pide(); requestAnimationFrame(t => { const d = t - ant; ant = t; if (d > 1 && d < 80) { n++; if (d > 30) malos++; } if (n >= 40) { if (malos > 14) lento = 1; n = malos = 0; } }); }, { passive: true });
  setInterval(() => { if (!document.hidden && quieto) pide(); }, 2000); // las luces del fondo se mueven despacio
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { fallas = 0; pide(); setTimeout(pide, 400); } }); addEventListener("pageshow", pide);
  addEventListener("resize", pide); addEventListener("toggle", pide, true); new MutationObserver(m => { if (m.some(x => x.removedNodes.length || [...x.addedNodes].some(n => n.className !== "lq"))) pide(); }).observe(document.body, { childList: true, subtree: true });
  new MutationObserver(() => { pide(); setTimeout(pide, 360); }).observe(document.body, { attributes: true, attributeFilter: ["data-tab"] }); // de nuevo cuando la pantalla terminó de entrar
  new MutationObserver(pide).observe(document.documentElement, { attributes: true, attributeFilter: ["data-modo"] }); window.LIQ = { pinta, ver: () => ({ gl: !!gl, modo, lista, lento, fallas }) }; pide();
})();
