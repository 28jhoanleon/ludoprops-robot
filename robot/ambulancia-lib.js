/* 🚑 Arma el aviso de "no vuelve / puede no volver" con la noticia de RotoWire. Sin red: se prueba en pruebas/nba.mjs */
(function (G) {
  const PARTE = [["ankle", "tobillo"], ["achilles", "tendón de Aquiles"], ["knee", "rodilla"], ["hamstring", "isquiotibial"], ["calf", "pantorrilla"], ["groin", "ingle"], ["quad", "cuádriceps"], ["thigh", "muslo"], ["hip", "cadera"], ["back", "espalda"], ["shoulder", "hombro"], ["elbow", "codo"], ["wrist", "muñeca"], ["hand", "mano"], ["finger", "dedo"], ["thumb", "pulgar"], ["foot", "pie"], ["heel", "talón"], ["toe", "dedo del pie"], ["rib", "costillas"], ["head", "golpe en la cabeza"], ["concussion", "conmoción"], ["nose", "nariz"], ["eye", "ojo"], ["neck", "cuello"], ["abdom", "abdomen"], ["illness", "enfermedad"], ["eject", "expulsado"]];
  const parte = x => (PARTE.find(p => new RegExp("\\b" + p[0], "i").test(x)) || [])[1] || "";
  /* N = [{n,k,x,ts}] · dicho = {jugador: k ya avisado} · eqDe(n) = sigla o null (si no juega hoy no se avisa) · tks = tickets abiertos */
  function avisos(N, dicho, { desde, eqDe, med, tks, r, lin }) {
    const L = G.LP, out = [], ult = {};
    N.slice().sort((a, b) => a.ts - b.ts).forEach(x => { if (x.ts >= desde) ult[L.norm ? L.norm(x.n) : x.n.toLowerCase()] = x; });
    for (const [id, x] of Object.entries(ult)) {
      if (x.k == "si") { delete dicho[id]; continue; } // volvió: si después sale otra vez, se avisa de nuevo
      if (dicho[id] == "no" || dicho[id] == x.k) continue;
      const eq = eqDe(x.n); if (!eq || (r && !L.ofrecido(r, lin && lin(eq), eq, x.n) && !enTk(tks, x.n))) continue; dicho[id] = x.k;
      const mios = (tks || []).filter(t => (t.patas || []).some(p => !p.res && !p.anul && !p.u && L.sameName(p.n, x.n))).length, z = parte(x.x), pr = Math.round(L.chNV(x.k, med) * 100);
      out.push({ id, eq, n: x.n, p: pr / 100, mios, titulo: "🚑 " + x.n + " (" + L.corto(eq) + ") " + (x.k == "no" ? "NO VUELVE" : "puede no volver"),
        cuerpo: (z ? z[0].toUpperCase() + z.slice(1) + ". " : "") + (x.k == "no" ? "Confirmado." : "Vestuario o duda: no vuelve " + pr + " de cada 100.") + (mios ? "\n🎟️ Está en " + mios + (mios > 1 ? " tickets tuyos" : " ticket tuyo") + ": mirá el cash out ya." : "") + "\nBuscá sus «menos» en Betano" + (x.k == "no" ? "." : " si pagan más de " + (Math.ceil(105 / pr * 20) / 20).toFixed(2).replace(".", ",") + ".") });
    }
    return out.map(sinMenos);
  }
  // Versión corta para cuando los «menos» están en pausa: sin invitar a buscarlos
  const sinMenos = a => ({ ...a, corto: a.cuerpo.replace(/ Antes del partido: [^\n]*/, "").replace(/\n(Buscá sus|Fijate si siguen)[^\n]*$/, "") });
  const enTk = (tks, n) => (tks || []).some(t => (t.patas || []).some(p => !p.res && !p.anul && G.LP.sameName(p.n || "", n)));
  /* Sin noticia pero lleva afuera más de 3 minutos por encima de su descanso más largo. Con paliza no: ahí descansan todos y las casas ya cerraron */
  function raros(S, { rot, med, dicho, d, r, tks, lin }) {
    const L = G.LP; if (d >= 20) return []; const V = L.vistos(S), pl = L.jugadasDe(S);
    return L.noVuelve(V, rot, [], med, 0).filter(x => (x.k == "h3" || x.k == "h5") && !dicho[x.id] && (L.ofrecido(r, lin, x.eq, x.n) || enTk(tks, x.n))).map(x => {
      const t = L.totalesDe(pl, x.n, 1e12), pr = Math.round(x.pr * 100), li = antes(r, x.n, t), mios = (tks || []).filter(t => (t.patas || []).some(p => !p.res && !p.anul && !p.u && L.sameName(p.n, x.n))).length;
      return { id: x.id, eq: x.eq, n: x.n, p: x.pr, mios, titulo: "🚑 " + x.n + " (" + L.corto(x.eq) + ") puede no volver", cuerpo: "Afuera hace " + x.af + " min, lo normal es hasta " + x.max + ". En casos así no volvió " + pr + " de cada 100." + (mios ? "\n🎟️ Está en " + mios + (mios > 1 ? " tickets tuyos" : " ticket tuyo") + ": mirá el cash out." : "") + "\nLleva " + t.pts + " pts, " + t.reb + " reb, " + t.ast + " ast." + (li.length ? " Antes del partido: " + li.join(" · ") + "." : "") + "\nFijate si siguen abiertos sus «menos»." }; }).map(sinMenos);
  }
  /* Líneas de antes del partido que todavía no pasó: orientan qué «menos» buscar */
  function antes(r, n, t) { const L = G.LP, T = { pts: "pts", reb: "reb", ast: "ast", fg3m: "triples" }; return Object.keys(T).map(pk => { const p = (r || []).find(p => L.pkOf(p) == pk && L.sameName(p.n, n)); return p && p.l > t[pk] ? String(p.l).replace(".", ",") + " " + T[pk] : ""; }).filter(Boolean); }
  G.AMB = { avisos, parte, raros, antes };
})(typeof globalThis !== "undefined" ? globalThis : window);
