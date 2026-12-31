/* 🏟️ Portada en vivo, compartida por NBA y fútbol: el ticket que está más cerca de salir. Cada app elige el ticket y pasa los textos ya listos; acá está el armado (el estilo, en portada.css) */
(G => {
  // 💡 De noche se prenden cuatro luces en proporción a las patas adentro; completo, se enciende el aro o el arco
  const niveles = (g, tot) => { const L = tot ? g / tot * 4 : 0; return [0, 1, 2, 3].map(i => { const x = Math.max(0, Math.min(1, L - i)); return x ? +(.35 + .65 * x).toFixed(2) : 0; }); };
  /* antes: niveles del dibujo anterior, solo si la app rehace la pantalla entera (fútbol): la que recién sube titila. Sin eso (NBA) la transición la hace el estilo */
  const luces = (g, tot, antes) => '<div class="lucesp' + (tot && g >= tot ? " lleno" : "") + '" style="--l:' + (tot ? g / tot : 0).toFixed(2) + '" aria-hidden="true"><i class="os"></i><i class="pi"></i>' + niveles(g, tot).map((o, i) => '<i class="hz h' + (i + 1) + (antes && o > antes[i] ? " pr" : "") + '" style="opacity:' + o + '"></i>').join("") + '<i class="ni"></i><i class="fi"></i><i class="fl"></i><i class="fl f2"></i></div>';
  /* o = { attrs, nueva, g, tot, antes, lleno, pie, pata, titulo, casa, cuando, puso, chance, cuota }. Todo lo que es texto llega ya escapado */
  function html(o) {
    const f = o.tot - o.g, dato = (t, v) => "<div><span>" + t + "</span><b>" + v + "</b></div>";
    return '<section class="port' + (o.nueva ? " nv" : "") + '" ' + o.attrs + ' role="button" tabindex="0" aria-label="Ver el ticket que está más cerca">' + luces(o.g, o.tot, o.antes) +
      '<div class="po-t"><small>' + (o.lleno ? "Salió completo" : f == 1 ? "Te falta" : "Te faltan") + '</small><b><span class="po-n">' + (o.lleno ? o.g + "/" + o.tot : f) + "</span><em>" + (o.lleno ? "" : f == 1 ? "pata" : "patas") + "</em></b><small>" + o.pie + "</small></div>" +
      '<div class="po-p"><i></i><span>' + o.pata + "</span></div>" +
      '<div class="po-g"><div class="po-a"><span>' + o.titulo + "</span>" + o.casa + '</div><div class="po-b"><i style="width:' + Math.round(o.g / o.tot * 100) + '%"></i></div><div class="po-l"><span>' + o.g + " de " + o.tot + " adentro</span><span>" + o.cuando + "</span></div>" +
      '<div class="po-c">' + dato("Pusiste", o.puso) + dato("Chance", o.chance) + dato("Cuota", o.cuota) + "</div></div></section>";
  }
  G.PORTADA = { html, luces, niveles };
})(globalThis);
