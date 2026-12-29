// La página a la que lleva el aviso 🚑: el iPhone solo abre la app de Betano cuando el enlace lo toca la persona
var q=new URLSearchParams(location.search),u="https://www.betano.bet.ar/live/";
try{var x=new URL(q.get("u"));if(x.protocol==="https:"&&x.hostname==="www.betano.bet.ar")u=x.href}catch(e){console.debug("enlace",e)}
b.href=u;if(q.get("t"))t.textContent=q.get("t");c.textContent=q.get("c")||"";

/* ❄️ ¿La línea estaba abierta? Se contesta acá mismo. Queda guardado en el celular (la app lo reintenta si no salió) y viaja cifrado al registro */
(function () {
  const k = q.get("k") || "", caja = document.getElementById("ab"), txt = document.getElementById("abt"), lee = (n, d) => { try { const v = JSON.parse(localStorage.getItem(n)); return v == null ? d : v; } catch (e) { return d; } };
  if (!/^\d{4}-\d\d-\d\d\|(\d+\|[cr]|[a-z0-9-]{3,50}\|v)$/.test(k)) return;
  const bs = [...caja.querySelectorAll("button")], pinta = v => { bs.forEach(x => { x.classList.toggle("on", +x.dataset.ab === v); x.setAttribute("aria-pressed", +x.dataset.ab === v); }); txt.textContent = v == null ? "La línea estaba" : "Anotado"; };
  const guarda = o => { const R = lee("solR", {}); R[k] = { ...R[k], ...o }; try { localStorage.setItem("solR", JSON.stringify(R)); } catch (e) { console.debug("abrir", e); } };
  const ya = (lee("solR", {})[k] || {}).ab, nube = ((lee("solos", {}) || {}).ab || {})[k]; pinta(ya != null ? ya : nube != null ? nube : null); caja.hidden = false;
  let T = 0; bs.forEach(x => x.addEventListener("click", () => { const v = +x.dataset.ab; pinta(v); guarda({ ab: v, t: 0 }); clearTimeout(T); T = setTimeout(async () => { // un respiro por si se equivocó de botón
    try { const tok = lee("ghTok", ""), C = window.LP_CONFIG || {}; if (!tok) return; const cambios = JSON.stringify(await FBR.cifrarPara(C.vapid, { up: [], del: [], solo: [{ f: k.slice(0, 10), k: k.slice(11), ab: v }] }));
      const r = await fetch("https://api.github.com/repos/" + (C.user || "28jhoanleon") + "/ludoprops-robot/actions/workflows/nba-tickets.yml/dispatches", { method: "POST", keepalive: true, headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main", inputs: { cambios } }) }); if (r.ok) guarda({ t: Date.now() }); } catch (e) { console.debug("abrir", e); } }, 700); }));
})();
