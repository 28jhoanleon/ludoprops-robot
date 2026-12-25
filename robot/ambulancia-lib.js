/* 🚑 Arma el aviso de "no vuelve / puede no volver" con la noticia de RotoWire. Sin red: se prueba en pruebas/nba.mjs */
(function (G) {
  const PARTE = [["ankle", "tobillo"], ["achilles", "tendón de Aquiles"], ["knee", "rodilla"], ["hamstring", "isquiotibial"], ["calf", "pantorrilla"], ["groin", "ingle"], ["quad", "cuádriceps"], ["thigh", "muslo"], ["hip", "cadera"], ["back", "espalda"], ["shoulder", "hombro"], ["elbow", "codo"], ["wrist", "muñeca"], ["hand", "mano"], ["finger", "dedo"], ["thumb", "pulgar"], ["foot", "pie"], ["heel", "talón"], ["toe", "dedo del pie"], ["rib", "costillas"], ["head", "golpe en la cabeza"], ["concussion", "conmoción"], ["nose", "nariz"], ["eye", "ojo"], ["neck", "cuello"], ["abdom", "abdomen"], ["illness", "enfermedad"], ["eject", "expulsado"]];
  const parte = x => (PARTE.find(p => new RegExp("\\b" + p[0], "i").test(x)) || [])[1] || "";
  /* N = [{n,k,x,ts}] · dicho = {jugador: k ya avisado} · eqDe(n) = sigla o null (si no juega hoy no se avisa) · tks = tickets abiertos */
  function avisos(N, dicho, { desde, eqDe, med, tks }) {
    const L = G.LP, out = [], ult = {};
    N.slice().sort((a, b) => a.ts - b.ts).forEach(x => { if (x.ts >= desde) ult[L.norm ? L.norm(x.n) : x.n.toLowerCase()] = x; });
    for (const [id, x] of Object.entries(ult)) {
      if (x.k == "si") { delete dicho[id]; continue; } // volvió: si después sale otra vez, se avisa de nuevo
      if (dicho[id] == "no" || dicho[id] == x.k) continue;
      const eq = eqDe(x.n); if (!eq) continue; dicho[id] = x.k;
      const mios = (tks || []).filter(t => (t.patas || []).some(p => !p.res && !p.anul && !p.u && L.sameName(p.n, x.n))).length, z = parte(x.x), pr = Math.round(L.chNV(x.k, med) * 100);
      out.push({ id, eq, titulo: "🚑 " + x.n + " (" + L.corto(eq) + ") " + (x.k == "no" ? "NO VUELVE" : "puede no volver"),
        cuerpo: (z ? z[0].toUpperCase() + z.slice(1) + ". " : "") + (x.k == "no" ? "Confirmado." : "Vestuario o duda: no vuelve " + pr + " de cada 100.") + (mios ? "\n🎟️ Está en " + mios + (mios > 1 ? " tickets tuyos" : " ticket tuyo") + ": mirá el cash out ya." : "") + "\nBuscá sus «menos» en Betano" + (x.k == "no" ? "." : " si pagan más de " + (Math.ceil(105 / pr * 20) / 20).toFixed(2).replace(".", ",") + ".") });
    }
    return out;
  }
  G.AMB = { avisos, parte };
})(typeof globalThis !== "undefined" ? globalThis : window);
