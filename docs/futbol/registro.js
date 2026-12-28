// Registro de apuestas: lógica compartida por la app y los robots (un solo lugar para arreglar las cosas).
// - unirTicket: mezcla dos copias del mismo ticket sin perder resultados
// - enlazarCal: ata cada pata a su partido del calendario
// - liquidar: marca patas y tickets con los resultados
// - cifrar/abrir: el registro viaja y se guarda cifrado (el repo y el gist son públicos)
(function (G) {
  const FB = G.FB;
const tkEq = t => FB.normT(t || "").split(/[^a-z0-9]+/).filter(x => x.length > 2);
const eqCoincide = (a, b) => { const A1 = tkEq(a), B1 = tkEq(b); return A1.length && B1.length && A1.some(w => B1.some(v => v === w || (v.length >= 5 && w.length >= 5 && (v.startsWith(w) || w.startsWith(v))))) };
function partidoDelTicket(r, nombres) {
  const segs = String(r.partido || "").split(/\s*\+\s*/).map(x => x.split(/\s+(?:vs?\.?|v)\s+/i)).filter(x => x.length === 2 && x[0] && x[1]);
  if (!segs.length) return true;
  const AL = { "man utd": "manchester united", "man united": "manchester united", "man city": "manchester city", spurs: "tottenham", wolves: "wolverhampton", "nott m forest": "nottingham forest", "nottm forest": "nottingham forest", psg: "paris saint germain", inter: "internazionale", "atl madrid": "atletico madrid", "atleti": "atletico madrid" };
  const al = x => { const k = String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim(); return AL[k] || x; };
  const co = (x, n) => eqCoincide(al(x), n) || eqCoincide(x, n);
  // Si ningún nombre del texto se reconoce en ningún lado, no frena nada (mejor atar que dejar colgada la pata)
  const reconoce = segs.some(([a, b]) => nombres.some(n => co(a, n) || co(b, n)));
  if (!reconoce) return true;
  return segs.some(([a, b]) => nombres.some(n => co(a, n)) && nombres.some(n => co(b, n)));
}
const fArt = h => new Date(new Date(h).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const RUIDO_EQ = new Set(["fc", "cf", "sc", "afc", "ssc", "club", "de", "ac", "as", "sv", "fk", "sk", "bk", "cd", "ud", "rc", "rcd", "sd", "ca", "the", "calcio", "sporting", "united", "city", "town"]);
const tokEq2 = t => FB.normT(t || "").split(/[^a-z0-9]+/).filter(x => x.length > 2 && !RUIDO_EQ.has(x) && !/^\d+$/.test(x));
const eqParecido = (a, b) => { const A = tokEq2(a), B = tokEq2(b); return A.length && B.length && A.some(w => B.some(v => v === w || (v.length >= 5 && w.length >= 5 && (v.startsWith(w) || w.startsWith(v))))) };

function unirTicket(a, b) {
  const [n, v] = (a.mod || 0) >= (b.mod || 0) ? [a, b] : [b, a], r = { ...n, patas: (n.patas || []).map(p => ({ ...p })) };
  const hecha = p => p && (p.res != null || p.nulo);
  r.patas.forEach((p, k) => { const q = (v.patas || [])[k]; if (!q || q.jug !== p.jug) return;
    if ((q.fix && !p.fix) || (hecha(q) && !hecha(p))) { for (const f of ["res", "val", "nulo", "auto", "cap", "fix", "man"]) { if (q[f] !== undefined) p[f] = q[f]; else delete p[f] } }
    if (q.suelta && !p.suelta) { for (const f of ["mid", "cal", "calS", "hora", "eqn", "liga"]) delete p[f]; Object.assign(p, { manual: 1, suelta: 1 }); return } // la soltaron a propósito (estaba en un partido equivocado)
    if (q.mid && !p.mid && !p.suelta) Object.assign(p, { mid: q.mid, hora: q.hora, eqn: q.eqn, liga: q.liga, pid: p.pid || q.pid });
    if (q.cal && !p.cal && !p.mid && !p.suelta) Object.assign(p, { cal: q.cal, calS: q.calS, hora: q.hora, eqn: q.eqn, fj: q.fj, liga: q.liga, eq: p.eq || q.eq }) });
  if (r.estado === "pendiente" && v.estado && v.estado !== "pendiente") { r.estado = v.estado; for (const f of ["cobro", "sinCO", "autoEst", "coTs"]) if (v[f] !== undefined && r[f] === undefined) r[f] = v[f] }
  if (r.link === undefined && v.link) r.link = v.link;
  const oL = {}; for (const x of [...(v.oL || []), ...(n.oL || [])]) oL[x.t] = x; if (Object.keys(oL).length) r.oL = Object.values(oL).sort((a, b) => a.t - b.t).slice(-20); // ofertas de cash out anotadas
  return r;
}

  // Ata patas al calendario de ESPN. Devuelve los ids de los tickets que cambiaron.
  function enlazarCal(CAL, REG, soltar = true) {
    const tocados = new Set(); if (!CAL || !CAL.p) return tocados;
    const cacheEq = new Map();
    const porNombre = eq => [...new Set(CAL.p.flatMap(p => p.e.filter(e => eqParecido(eq, e[1]) || eqParecido(eq, e[2])).map(e => e[0])))];
    const equiposDe = pt => { const k = pt.jug + "|" + (pt.eq || ""); if (cacheEq.has(k)) return cacheEq.get(k);
      let ids = Object.entries(CAL.r || {}).filter(([, ns]) => ns.some(x => FB.mismoJugador(pt.jug, x))).map(([id]) => id);
      if (!ids.length && pt.eq) ids = porNombre(pt.eq);
      cacheEq.set(k, ids); return ids };
    for (const r of REG) {
      if (!(r.estado === "pendiente" || (r.estado === "cashout" && !r.sinCO))) continue;
      if (r.patas.some(p => p.s === "otro")) continue; // goles, córners o resultado: no hay jugador, no se ata a ningún partido
      const desde = (r.ts || Date.now()) - 3 * 3600e3, una = /crear/i.test(r.tipo || "");
      if (soltar) for (const pt of r.patas) { // enlaces viejos imposibles: partido anterior a la apuesta, o donde no juega el equipo de la pata
        if (!pt.cal || pt.mid || pt.res != null || pt.nulo) continue;
        const ev = CAL.p.find(q => q.id === pt.cal), h = ev ? ev.h : pt.hora;
        const malo = (h && Date.parse(h) < desde) || (ev && pt.eq && !ev.e.some(e => eqParecido(pt.eq, e[1]) || eqParecido(pt.eq, e[2])));
        if (malo) { for (const f of ["cal", "calS", "hora", "liga", "eqn"]) delete pt[f]; tocados.add(r.id) }
      }
      const libres = r.patas.filter(pt => !pt.mid && !pt.cal && pt.res == null && !pt.nulo); if (!libres.length) continue;
      const cands = (pt, conTexto = true) => { const ids = equiposDe(pt); return CAL.p.filter(p => p.e.some(e => ids.includes(e[0])) && (pt.fj ? fArt(p.h) === pt.fj : true) && (!conTexto || partidoDelTicket(r, p.e.map(e => e[1]))) && Date.parse(p.h) >= desde
        && (!pt.eq || p.e.some(e => eqParecido(pt.eq, e[1]) || eqParecido(pt.eq, e[2])))) };
      const asignar = (pt, p) => { const k = p.e.findIndex(e => equiposDe(pt).includes(e[0]));
        Object.assign(pt, { cal: p.id, calS: p.s, hora: p.h, eqn: p.e.map(e => e[1]), fj: fArt(p.h), liga: p.l }); if (!pt.eq && k >= 0) pt.eq = p.e[k][1]; tocados.add(r.id) };
      if (una) { // un solo partido para todas las patas: el primero que tiene a los equipos de todas
        const todas = r.patas.filter(pt => !pt.nulo), ya = r.patas.find(pt => pt.cal), con = [];
        let ok = ya ? CAL.p.filter(p => p.id === ya.cal) : null;
        for (const pt of todas) { const c = cands(pt); if (!c.length) continue; con.push([pt, c]); ok = ok ? ok.filter(p => c.includes(p)) : c }
        if (ok && ok.length) { const p = ok.sort((a, b) => a.h.localeCompare(b.h))[0]; libres.forEach(pt => asignar(pt, p)); if (!r.partido) r.partido = p.e[0][1] + " vs " + p.e[1][1] }
        else if (!r.patas.some(p => p.mid || p.cal || p.res != null)) {
          // Ningún partido junta a todos: la captura se leyó como Crear Apuesta pero son partidos distintos. Solo lo separo
          // si CADA pata sabe su equipo y tiene un único partido posible ese día (si queda alguna duda, no toco nada)
          const sep = todas.map(pt => [pt, pt.eq && pt.fj ? cands(pt, false) : []]);
          if (sep.length > 1 && sep.every(([, c]) => c.length === 1)) { sep.forEach(([pt, c]) => asignar(pt, c[0])); r.tipo = "Combinada"; r.partido = [...new Set(sep.map(([, c]) => c[0].e[0][1] + " vs " + c[0].e[1][1]))].join(" + ") }
        }
      } else for (const pt of libres) { const c = cands(pt).sort((a, b) => a.h.localeCompare(b.h)); if (c.length) asignar(pt, c[0]) }
    }
    return tocados;
  }

  const estadoDe = P => P.some(p => p.res === 0) ? "perdida" : P.every(p => p.res === 1 || p.nulo) && P.some(p => p.res === 1) ? "ganada" : P.every(p => p.nulo) ? "anulada" : null;
  // Marca las patas cuyo partido terminó (salvo las marcadas a mano). RES = res.json (.p); vivo(p) = estado de ESPN de ese partido
  function liquidar(REG, RES, vivo, VIVO) {
    const tocados = new Set();
    for (const r of REG) {
      const t = () => tocados.add(r.id);
      for (const p of r.patas || []) {
        if (p.res != null && !p.auto) continue;
        const porEspn = () => { const vx = vivo(p); if (!vx || vx.est !== "post" || vx.sin || !VIVO) return false;
          const v = VIVO.pata(vx, p); if (v.sin && !v.noJuega) return false;
          const nulo = v.noJuega ? 1 : 0, res = nulo ? null : v.ok ? 1 : 0;
          if ((p.res ?? null) !== res || !!p.nulo !== !!nulo || !p.auto) { Object.assign(p, { res, nulo, val: v.val, auto: 1, espn: 1 }); t() }
          return true };
        if (!p.pid) { porEspn(); continue }
        const x = p.mid && RES[p.mid];
        // Sin resultado del robot todavía: uso el final de ESPN. res.json solo guarda los últimos días: lo liquidado no vuelve atrás
        if (!x) { if (p.res == null && !p.nulo) porEspn(); continue }
        if (x.e === "terminado" && Object.keys(x.j || {}).length < 10) { if (porEspn()) continue; if (p.auto) { Object.assign(p, { res: null, nulo: 0, val: null, sin: null, auto: 0 }); t() } continue }
        let res = null, nulo = 0, val = null, sin = null;
        if (x.e === "cancelado") nulo = 1;
        else { const jj = x.j && x.j[p.pid]; // si no fue titular, la pata se anula aunque haya entrado
          if (!jj || jj.t === 0) nulo = 1; else { const v = jj.s && jj.s[p.s]; sin = v ? v[1] : 0; val = p.ss ? sin : v ? v[0] : 0; /* ss = sin Suplente+: cuenta solo lo suyo */ res = val > p.L ? 1 : 0 } }
        if ((p.res ?? null) !== res || !!p.nulo !== !!nulo || (p.val ?? null) !== val || !p.auto) { Object.assign(p, { res, nulo, val, sin, auto: 1 }); t() }
      }
      const est = estadoDe(r.patas || []);
      if (r.estado === "cashout") { if (est !== (r.sinCO || null)) { r.sinCO = est; t() } continue }
      if (r.estado === "pendiente" || r.autoEst) { const e = est || "pendiente"; if (e !== r.estado) { r.estado = e; r.autoEst = e !== "pendiente" ? 1 : 0; t() } }
    }
    return tocados;
  }

  /* ---------- Cifrado ----------
     Mensajes hacia el robot: ECDH P-256 con una clave de un solo uso contra la clave pública del robot (la de los avisos),
     HKDF y AES-GCM. El registro guardado usa una clave AES que el robot deriva de su clave privada (nunca se publica) y que
     le entrega a cada dispositivo cifrada con la clave pública de ese dispositivo. */
  const C = G.crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => { u = new Uint8Array(u); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) };
  const de64 = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
  const EC = { name: "ECDH", namedCurve: "P-256" };
  const aes = raw => C.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  async function hkdf(bits, info) { const k = await C.importKey("raw", bits, "HKDF", false, ["deriveBits"]); return new Uint8Array(await C.deriveBits({ name: "HKDF", hash: "SHA-256", salt: te.encode("ludoprops-registro"), info: te.encode(info) }, k, 256)) }
  async function cerrar(raw, obj) { const iv = G.crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), d: b64(await C.encrypt({ name: "AES-GCM", iv }, await aes(raw), obj instanceof Uint8Array ? obj : te.encode(JSON.stringify(obj)))) } }
  async function abrir(raw, x, bytes) { const r = await C.decrypt({ name: "AES-GCM", iv: de64(x.iv) }, await aes(raw), de64(x.d)); return bytes ? new Uint8Array(r) : JSON.parse(td.decode(r)) }
  async function par() { const k = await C.generateKey(EC, true, ["deriveBits"]); return { pub: b64(await C.exportKey("raw", k.publicKey)), jwk: await C.exportKey("jwk", k.privateKey) } }
  const jwkDe = (pub, priv) => { const P = de64(pub), u = x => b64(x).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); return { kty: "EC", crv: "P-256", x: u(P.slice(1, 33)), y: u(P.slice(33)), d: String(priv).trim(), ext: true } };
  async function cifrarPara(pub, obj) { // solo quien tenga la clave privada de `pub` lo puede abrir
    const e = await C.generateKey(EC, true, ["deriveBits"]), P = await C.importKey("raw", de64(pub), EC, false, []);
    const raw = await hkdf(await C.deriveBits({ name: "ECDH", public: P }, e.privateKey, 256), "mensaje-v1");
    return { e: b64(await C.exportKey("raw", e.publicKey)), ...(await cerrar(raw, obj)) } }
  async function abrirMio(jwk, x, bytes) { const k = await C.importKey("jwk", jwk, EC, false, ["deriveBits"]), P = await C.importKey("raw", de64(x.e), EC, false, []);
    return abrir(await hkdf(await C.deriveBits({ name: "ECDH", public: P }, k, 256), "mensaje-v1"), x, bytes) }

  G.FBR = { unirTicket, enlazarCal, liquidar, estadoDe, eqCoincide, eqParecido, partidoDelTicket, fArt, tkEq, b64, de64, hkdf, cerrar, abrir, par, cifrarPara, abrirMio, jwkDe };
})(globalThis);
